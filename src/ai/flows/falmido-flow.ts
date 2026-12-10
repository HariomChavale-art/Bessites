'use server';
/**
 * Falmido is Bessites' conversational website-discovery assistant.
 * It interprets the user's goal, searches the full bundled and approved website
 * directories, asks follow-up questions when needed, and optionally supplements
 * directory results with Tavily live search.
 */

import Fuse from 'fuse.js';
import { ai, z } from '@/ai/genkit';
import { initializeFirebase } from '@/firebase/init';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { MOCK_WEBSITES } from '@/lib/mock-data';
import { FalmidoOutputSchema, type FalmidoOutput } from '@/ai/schemas';

const InputSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(2000) })).max(20).optional(),
});

const IntentSchema = z.object({
  intent: z.enum(['search', 'clarify', 'chat']),
  searchQuery: z.string().describe('Concise search phrase with useful synonyms and service categories; empty unless searching.'),
  response: z.string().describe('A friendly short reply or one clear follow-up question. Do not invent websites.'),
});

type HistoryItem = { role: 'user' | 'assistant'; content: string };
type DirectorySite = { id?: string; name: string; description: string; url: string; category: string; searchText: string };

const GREETING = /^(hi|hello|hey|hiya|howdy|good morning|good afternoon|good evening)(\s+there)?[!.?,\s]*$/i;
const SMALL_TALK = /^(thanks|thank you|thx|who are you|what can you do|how can you help)(\s+me)?[!.?,\s]*$/i;
const VAGUE = /^(show|find|give|suggest|recommend)?\s*(me\s*)?(some\s*)?(websites?|sites?|tools?|apps?)[!.?,\s]*$/i;

function isSmallTalk(message: string) {
  return GREETING.test(message.trim()) || SMALL_TALK.test(message.trim());
}

function makeDirectorySite(record: Record<string, unknown>, id?: string): DirectorySite | null {
  const name = String(record.websiteName || record.name || record.title || '').trim();
  const url = String(record.url || '').trim();
  if (!name || !/^https?:\/\//i.test(url)) return null;

  const categories = Array.isArray(record.categories)
    ? record.categories.map(String)
    : [String(record.category || '')].filter(Boolean);
  const description = String(record.description || record.longDescription || '').trim();
  const searchText = [
    name, description, String(record.longDescription || ''), String(record.bestFor || ''),
    ...categories,
    ...(Array.isArray(record.tags) ? record.tags.map(String) : []),
    ...(Array.isArray(record.interests) ? record.interests.map(String) : []),
    ...(Array.isArray(record.keywords) ? record.keywords.map(String) : []),
  ].join(' ');

  return { id: id || (typeof record.id === 'string' ? record.id : undefined), name, description, url, category: categories[0] || 'Website', searchText };
}

async function getAllDirectorySites(): Promise<DirectorySite[]> {
  const byUrl = new Map<string, DirectorySite>();

  // MOCK_WEBSITES is generated from allSites.json, so this searches every bundled entry.
  for (const site of MOCK_WEBSITES) {
    const item = makeDirectorySite(site as unknown as Record<string, unknown>, site.id);
    if (item) byUrl.set(item.url.toLowerCase(), item);
  }

  // Load all approved submissions, not an arbitrary first-page sample.
  try {
    const { firestore } = initializeFirebase();
    if (firestore) {
      const snapshot = await getDocs(query(collection(firestore, 'submissions'), where('status', '==', 'approved')));
      snapshot.forEach((docSnap) => {
        const item = makeDirectorySite(docSnap.data(), docSnap.id);
        if (item) byUrl.set(item.url.toLowerCase(), item);
      });
    }
  } catch (error) {
    console.error('[Falmido] Could not load approved submissions; continuing with bundled directory.', error);
  }

  return [...byUrl.values()];
}

function findRelevantSites(searchText: string, sites: DirectorySite[]): FalmidoOutput['matches'] {
  const terms = [...new Set(searchText.split(/[;,|]/).map((part) => part.trim()).filter(Boolean))];
  if (terms.length === 0) return [];

  const fuse = new Fuse(sites, {
    keys: [{ name: 'name', weight: 2.5 }, { name: 'category', weight: 2 }, { name: 'searchText', weight: 1 }],
    includeScore: true,
    threshold: 0.52,
    ignoreLocation: true,
    minMatchCharLength: 2,
  });
  const ranked = new Map<string, { item: DirectorySite; relevance: number }>();

  for (const term of terms) {
    for (const result of fuse.search(term, { limit: 50 })) {
      const key = result.item.url.toLowerCase();
      const relevance = 1 - (result.score ?? 1);
      const current = ranked.get(key);
      if (!current || relevance > current.relevance) ranked.set(key, { item: result.item, relevance });
    }
  }

  return [...ranked.values()]
    .filter(({ relevance }) => relevance >= 0.32)
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, 8)
    .map(({ item }) => ({
      ...(item.id ? { id: item.id } : {}),
      name: item.name,
      reason: item.description || `Listed in the ${item.category} category.`,
      url: item.url,
      category: item.category,
    }));
}

async function findLiveSites(searchText: string): Promise<FalmidoOutput['matches']> {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) return [];

  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: apiKey, query: searchText, search_depth: 'basic', max_results: 8, include_answer: false, include_raw_content: false }),
    signal: AbortSignal.timeout(10000),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Tavily search failed with status ${response.status}`);

  const data = await response.json() as { results?: Array<{ title?: string; url?: string; content?: string }> };
  return (data.results ?? []).flatMap((result) => {
    try {
      const url = new URL(result.url || '');
      if (!['https:', 'http:'].includes(url.protocol)) return [];
      return [{ name: result.title?.trim() || url.hostname, reason: result.content?.trim().slice(0, 240) || 'Relevant live web-search result.', url: url.toString(), category: 'Web Search' }];
    } catch {
      return [];
    }
  });
}

async function classifyIntent(message: string, history: HistoryItem[]) {
  const cleanMessage = message.trim();
  if (GREETING.test(cleanMessage)) {
    return { intent: 'chat' as const, searchQuery: '', response: 'Hi! I’m Falmido, the AI assistant inside Bessites. Tell me what you’re trying to do or what kind of website you need, and we’ll figure it out together.' };
  }
  if (SMALL_TALK.test(cleanMessage)) {
    return { intent: 'chat' as const, searchQuery: '', response: 'I’m Falmido, Bessites’ website-discovery assistant. I can talk through what you need, then find websites that actually fit.' };
  }
  if (VAGUE.test(cleanMessage) || cleanMessage.length < 4) {
    return { intent: 'clarify' as const, searchQuery: '', response: 'Sure—what are you hoping to do with the website or tool? For example, are you looking to learn, create something, solve a problem, or find a local service?' };
  }

  if (process.env.GOOGLE_GENAI_API_KEY || process.env.GEMINI_API_KEY) {
    try {
      const result = await ai.generate({
        system: `You are Falmido, a friendly conversational website-finder inside Bessites. Use the recent conversation, including your own last question, to understand short follow-up replies such as "free", "for beginners", or "near me". Do not rush straight to links if the user's goal is unclear: ask one concise question that helps discover what kind of website they actually want. If they describe a clear goal, return intent=search and create a compact searchQuery containing the underlying need, synonyms, relevant professions/services, and categories. Interpret natural language, misspellings, and paraphrases: "my dog constantly gets sick" means veterinary care, vets, animal hospitals, pet health, and pet-care resources. Do not diagnose or give treatment advice. Greetings and general conversation must not return search results. Never fabricate sites or URLs.`,
        prompt: `Conversation:\n${history.slice(-12).map((item) => `${item.role}: ${item.content}`).join('\n')}\nuser: ${cleanMessage}`,
        output: { schema: IntentSchema },
      });
      if (result.output) return result.output;
    } catch (error) {
      console.error('[Falmido] Gemini intent classification failed; using safe search fallback.', error);
    }
  }

  // Safe no-AI fallback; deliberately never presents generic/broad queries as results.
  return { intent: 'search' as const, searchQuery: cleanMessage, response: '' };
}

export async function askFalmido(input: { message: string; history?: HistoryItem[] }): Promise<FalmidoOutput> {
  const parsed = InputSchema.parse(input);
  const history = parsed.history ?? [];
  const intent = await classifyIntent(parsed.message, history);
  if (intent.intent !== 'search') return { response: intent.response, matches: [] };

  const directory = await getAllDirectorySites();
  let matches = findRelevantSites(intent.searchQuery, directory);

  // Supplement weak or sparse directory coverage from live web search when configured.
  if (matches.length < 3 && process.env.TAVILY_API_KEY) {
    try {
      const live = await findLiveSites(intent.searchQuery);
      const known = new Set(matches.map((item) => item.url.toLowerCase()));
      matches = [...matches, ...live.filter((item) => !known.has(item.url.toLowerCase()))].slice(0, 8);
    } catch (error) {
      console.error('[Falmido] Live website search failed.', error);
    }
  }

  if (matches.length === 0) {
    return { response: intent.response || 'I’m not finding a close match yet. What matters most to you: a particular service, your location, price, or ease of use?', matches: [] };
  }

  let response = intent.response;
  if (process.env.GOOGLE_GENAI_API_KEY || process.env.GEMINI_API_KEY) {
    try {
      const answer = await ai.generate({
        system: 'You are Falmido, a warm and curious website-finding assistant in Bessites. Briefly discuss how the supplied results relate to the user’s goal. You may ask one helpful next question about priorities such as budget, location, or experience level. Never invent or add website recommendations; cards are shown separately. If the user describes health symptoms, state that results are not diagnosis or treatment advice and recommend contacting a qualified professional.',
        prompt: `User goal: ${parsed.message}\nInterpreted search: ${intent.searchQuery}\nRelevant websites found: ${JSON.stringify(matches)}`,
        history: history.slice(-12).map((item) => ({ role: item.role, content: [{ text: item.content }] })),
      });
      response = answer.text?.trim() || response;
    } catch (error) {
      console.error('[Falmido] Gemini reply failed; preserving directory search results.', error);
    }
  }

  return FalmidoOutputSchema.parse({
    response: response || `I found ${matches.length} potentially relevant websites. What matters most to you, so I can narrow down the options?`,
    matches,
  });
}
