import React from 'react';
import { Sparkles } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { AskNexoraDrawer } from './AskNexoraDrawer';
import { CommandPalette } from '../ui/CommandPalette';
import { EvidenceDrawer } from '../ui/EvidenceDrawer';
import { OfflineBanner } from '../ui/Primitives';
import { useNexora } from '../../context/NexoraContext';

export function AppShell({ children }) {
  const { offline, refreshOverview, askOpen, setAskOpen } = useNexora();

  return (
    <div className="min-h-screen flex nexora-backdrop relative">
      {/* Subtle fixed grid texture & low-opacity aurora blobs */}
      <div className="pointer-events-none fixed inset-0 nexora-grid-overlay z-0" />
      <div className="pointer-events-none fixed -top-32 left-1/4 h-[420px] w-[420px] rounded-full bg-nexora-indigo/15 blur-[120px] animate-aurora-1 z-0" />
      <div className="pointer-events-none fixed bottom-0 right-1/6 h-[380px] w-[380px] rounded-full bg-nexora-cyan/10 blur-[130px] animate-aurora-2 z-0" />

      <Sidebar />

      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        <TopBar />
        <OfflineBanner visible={offline} onRetry={refreshOverview} />
        <main className="flex-1 p-4 md:p-6 max-w-[1680px] w-full mx-auto">{children}</main>
      </div>

      {/* R1 Floating Round Chatbot Button */}
      {!askOpen && (
        <button
          onClick={() => setAskOpen(true)}
          className="fixed bottom-5 right-5 z-30 h-12 w-12 rounded-full bg-nexora-accent-magenta text-white shadow-glow-violet flex items-center justify-center border border-white/25 hover:scale-105 active:scale-95 transition"
          title="Ask NEXORA AI"
          aria-label="Open Ask NEXORA AI assistant"
        >
          <Sparkles className="h-5 w-5" />
        </button>
      )}

      <CommandPalette />
      <AskNexoraDrawer />
      <EvidenceDrawer />
    </div>
  );
}
