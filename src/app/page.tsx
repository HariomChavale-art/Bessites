'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Loader2, Sparkles } from 'lucide-react';
import { useUser } from '@/firebase';
import { AgentEmbed } from '@/components/agent-embed';

const examples = [
  'Help me find the right tool for my next project',
  'What are some great websites for learning design?',
  'I need an AI tool to help me work smarter',
];

export default function Home() {
  const { user, loading } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <main className="fixed inset-0 flex items-center justify-center bg-[#212121]">
        <Loader2 className="h-7 w-7 animate-spin text-white/50" />
      </main>
    );
  }

  return (
    <main className="fixed inset-0 flex min-h-0 flex-col overflow-hidden bg-[#212121] text-[#ececec]">
      <AgentEmbed />

      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/[0.08] px-4 sm:px-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#212121]">
            <Bot className="h-5 w-5" />
          </div>
          <span className="text-sm font-semibold tracking-tight">Bessites</span>
          <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] font-medium text-white/50">
            AI
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-white/45">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Your AI guide
        </div>
      </header>

      <section className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-5 py-12">
        <div className="w-full max-w-2xl">
          <div className="mb-8 flex justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
              <Sparkles className="h-7 w-7 text-white/80" />
            </div>
          </div>
          <h1 className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">
            What can I help you find?
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-center text-sm leading-6 text-white/55 sm:text-base">
            Tell Bessites what you&apos;re looking for. Your AI guide can help you discover websites, tools, and ideas.
          </p>

          <p className="mt-10 mb-3 text-xs font-medium uppercase tracking-wider text-white/40">
            Try asking
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {examples.map((example) => (
              <div
                key={example}
                className="min-h-24 rounded-2xl border border-white/[0.09] bg-white/[0.035] p-4 text-sm leading-5 text-white/70"
              >
                {example}
              </div>
            ))}
          </div>

          <div className="mx-auto mt-8 max-w-xl rounded-2xl border border-white/[0.08] bg-[#2f2f2f] p-4 shadow-xl">
            <p className="text-sm text-white/70">
              Start a conversation with your AI agent using the Bessites chat launcher.
            </p>
            <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3">
              <span className="text-xs text-white/40">Bessites AI assistant</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10">
                <Bot className="h-4 w-4 text-white/65" />
              </span>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-white/35">
            AI can make mistakes. Check important information.
          </p>
        </div>
      </section>
    </main>
  );
}
