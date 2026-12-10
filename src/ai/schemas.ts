import { z } from 'zod';

/** Client-safe schema shared by Falmido's server flow and chat interface. */
export const FalmidoOutputSchema = z.object({
  response: z.string().describe('A natural, conversational response from Falmido.'),
  matches: z.array(z.object({
    id: z.string().optional(),
    name: z.string(),
    reason: z.string().describe('A short explanation of why this result fits the user’s goal.'),
    url: z.string(),
    category: z.string(),
  })).max(8).describe('Only relevant websites. Keep empty for greetings, small talk, or when asking a follow-up question.'),
});

export type FalmidoOutput = z.infer<typeof FalmidoOutputSchema>;
