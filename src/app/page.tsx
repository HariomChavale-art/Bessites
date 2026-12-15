'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUp, Loader2, Plus, Sparkles } from 'lucide-react';
import { useUser } from '@/firebase';
import { askOuneo } from '@/ai/flows/ouneo-flow';
import { Logo } from '@/components/logo';

type Message = {
  role: 'user' | 'assistant';
  content: string;
  matches?: Awaited<ReturnType<typeof askOuneo>>['matches'];
};

const suggestions = [
  'Help me find a tool for my project',
  'Show me websites to learn design',
  'Find useful AI tools',
];

export default function Home() {
  const { user, loading } = useUser();
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [user, loading, router]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const startNewChat = () => {
    setMessages([]);
    setInput('');
    setError(null);
    textareaRef.current?.focus();
  };

  const sendMessage = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    const message = input.trim();
    if (!message || sending) return;

    const history = messages.slice(-12).map(({ role, content }) => ({ role, content }));
    setMessages((current) => [...current, { role: 'user', content: message }]);
    setInput('');
    setError(null);
    setSending(true);

    try {
      const reply = await askOuneo({ message, history });
      setMessages((current) => [
        ...current,
        { role: 'assistant', content: reply.response, matches: reply.matches },
      ]);
    } catch (sendError) {
      console.error('Bessites AI request failed:', sendError);
      setError('Your message could not be sent. Please try again.');
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  };

  if (loading || !user) {
    return (
      <main className="fixed inset-0 flex items-center justify-center bg-[#212121]">
        <Loader2 className="h-6 w-6 animate-spin text-white/50" />
      </main>
    );
  }

  return (
    <main className="fixed inset-0 flex min-h-0 flex-col bg-[#212121] text-[#ececec]">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/[0.08] px-4 sm:px-6">
        <Link href="/" aria-label="Bessites home" className="flex items-center">
          <Logo className="text-xl not-italic" />
        </Link>
        <button
          type="button"
          onClick={startNewChat}
          disabled={sending}
          className="flex h-9 items-center gap-2 rounded-lg px-3 text-sm text-white/65 transition-colors hover:bg-white/[0.07] hover:text-white"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">New chat</span>
        </button>
      </header>

      <section
        aria-label="Conversation"
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {messages.length === 0 ? (
          <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center px-5 py-10">
            <Sparkles aria-hidden="true" className="mb-5 h-7 w-7 text-white/70" />
            <h1 className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">
              What can I help you find?
            </h1>
            <div className="mt-8 flex max-w-2xl flex-wrap justify-center gap-2">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => {
                    setInput(suggestion);
                    textareaRef.current?.focus();
                  }}
                  className="rounded-full border border-white/[0.12] px-3.5 py-2 text-sm text-white/65 transition-colors hover:border-white/25 hover:bg-white/[0.05] hover:text-white"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-3xl px-5 pb-8 pt-8 sm:px-8">
            {messages.map((message, index) => (
              <article
                key={`${index}-${message.role}`}
                className={`mb-8 flex gap-4 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {message.role === 'assistant' && (
                  <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#212121]">
                    <Sparkles className="h-4 w-4" />
                  </div>
                )}
                <div className={message.role === 'user' ? 'max-w-[85%] rounded-3xl bg-[#303030] px-5 py-3.5 sm:max-w-[75%]' : 'min-w-0 flex-1 pt-1'}>
                  <p className="whitespace-pre-wrap text-[15px] leading-7">{message.content}</p>
                  {message.matches && message.matches.length > 0 && (
                    <div className="mt-5 space-y-3">
                      {message.matches.map((site) => (
                        <a
                          key={site.id}
                          href={site.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block rounded-xl border border-white/[0.12] px-4 py-3 transition-colors hover:bg-white/[0.05]"
                        >
                          <span className="font-medium text-white">{site.name}</span>
                          <span className="ml-2 text-xs text-white/45">{site.category}</span>
                          <p className="mt-1 text-sm leading-5 text-white/60">{site.reason}</p>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            ))}
            {sending && (
              <div className="mb-8 flex items-center gap-3 text-sm text-white/50" role="status">
                <Loader2 className="h-4 w-4 animate-spin" />
                Thinking
              </div>
            )}
            {error && <p role="alert" className="mb-4 text-sm text-red-300">{error}</p>}
            <div ref={endRef} />
          </div>
        )}
      </section>

      <div className="shrink-0 px-4 pb-4 pt-3 sm:px-6">
        <form
          onSubmit={sendMessage}
          className="mx-auto flex w-full max-w-3xl items-end gap-3 rounded-3xl border border-white/[0.12] bg-[#2f2f2f] px-4 py-3 shadow-sm focus-within:border-white/25"
        >
          <textarea
            ref={textareaRef}
            aria-label="Message Bessites AI"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message Bessites"
            rows={1}
            maxLength={1000}
            className="max-h-40 min-h-8 flex-1 resize-none bg-transparent py-1.5 text-[15px] leading-6 text-white outline-none placeholder:text-white/40"
          />
          <button
            type="submit"
            aria-label="Send message"
            disabled={sending || !input.trim()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#212121] transition-colors hover:bg-white/85 disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-white/40"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-5 w-5" />}
          </button>
        </form>
        <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-white/35">
          Bessites AI can make mistakes. Check important information.
        </p>
      </div>
    </main>
  );
}
