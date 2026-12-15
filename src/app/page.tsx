'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { History, Loader2, X } from 'lucide-react';
import { useUser } from '@/firebase';
import { Logo } from '@/components/logo';

export default function Home() {
  const { user, loading } = useUser();
  const router = useRouter();
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <main className="fixed inset-0 flex items-center justify-center bg-[#111411]">
        <Loader2 className="h-6 w-6 animate-spin text-white/50" />
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#111411] text-[#eee]">
      <Script
        id="bessites-jotform-agent"
        src="https://cdn.jotfor.ms/agent/embedjs/01a268ca254070008ac545c466fd4b354aff/embed.js"
        strategy="afterInteractive"
      />

      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-72 left-1/2 h-[38rem] w-[56rem] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(101,132,94,0.16),transparent_68%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.018),transparent_35%)]" />
      </div>

      <header className="relative z-10 flex h-16 items-center gap-7 border-b border-white/[0.07] px-5 sm:px-8">
        <Link href="/" aria-label="Bessites home" className="shrink-0">
          <Logo className="text-xl not-italic" />
        </Link>
        <button
          type="button"
          onClick={() => setShowHistory(true)}
          className="flex h-9 items-center gap-2 rounded-lg px-3 text-sm text-white/65 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <History className="h-4 w-4" />
          Past chats
        </button>
      </header>

      <section className="relative mx-auto flex min-h-[calc(100svh-4rem)] max-w-4xl flex-col items-center justify-center px-6 pb-24 text-center">
        <p className="mb-5 text-xs font-medium uppercase tracking-[0.2em] text-[#a9b89f]">
          Bessites AI
        </p>
        <h1 className="max-w-2xl text-4xl font-medium leading-tight tracking-[-0.04em] sm:text-6xl">
          Find your next useful thing.
        </h1>
        <p className="mt-5 max-w-lg text-base leading-7 text-white/55 sm:text-lg">
          Ask for a website, a tool, or a fresh idea. Your Bessites assistant is ready when you are.
        </p>
        <p className="mt-10 text-sm text-white/40">
          Start a conversation with the chat button in the corner.
        </p>
      </section>

      {showHistory && (
        <div className="fixed inset-0 z-[60]">
          <button
            type="button"
            aria-label="Close past chats"
            onClick={() => setShowHistory(false)}
            className="absolute inset-0 bg-black/55"
          />
          <aside
            aria-labelledby="past-chats-title"
            aria-modal="true"
            role="dialog"
            className="absolute inset-y-0 left-0 w-full max-w-sm border-r border-white/10 bg-[#171b17] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="past-chats-title" className="text-base font-medium">Past chats</h2>
              <button
                type="button"
                aria-label="Close past chats"
                onClick={() => setShowHistory(false)}
                className="rounded-lg p-2 text-white/55 hover:bg-white/[0.07] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-6 text-sm leading-6 text-white/55">
              Conversation history is handled by the Jotform assistant. If history is enabled for this agent, open it from the chat widget.
            </p>
            <p className="mt-3 text-xs leading-5 text-white/35">
              The embed does not provide Bessites with chat transcripts to list here.
            </p>
          </aside>
        </div>
      )}
    </main>
  );
}
