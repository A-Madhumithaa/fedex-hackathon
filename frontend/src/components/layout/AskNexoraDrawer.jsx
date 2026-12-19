import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileSearch, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { NexoraAPI } from '../../api/client';
import { useNexora } from '../../context/NexoraContext';

const SUGGESTED = [
  'What caused INC-1042?',
  'Which agent detected the problem?',
  'What evidence supports this diagnosis?',
  'Are there similar previous incidents?',
  'What should I investigate next?',
];

export function AskNexoraDrawer() {
  const { askOpen, setAskOpen, selectedIncidentId, openEvidenceById } = useNexora();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [convId, setConvId] = useState('conv-welcome');
  const endRef = useRef(null);

  useEffect(() => {
    if (!askOpen) return;
    NexoraAPI.conversation(convId)
      .then((res) => setMessages(res.messages || []))
      .catch(() => {});
  }, [askOpen, convId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking]);

  const send = async (text) => {
    const msg = (text ?? input).trim();
    if (!msg || thinking) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: msg, citations: [] }]);
    setThinking(true);
    try {
      const res = await NexoraAPI.sendMessage({
        conversation_id: convId,
        message: msg,
        incident_id: selectedIncidentId,
      });
      setConvId(res.conversation_id);
      setMessages((prev) => [...prev, res.reply]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Backend unavailable right now. Start FastAPI on port 8000 for grounded Ask NEXORA responses.',
          citations: [],
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  const reset = () => {
    setConvId(`conv-${Math.random().toString(36).slice(2, 8)}`);
    setMessages([]);
  };

  return (
    <AnimatePresence>
      {askOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAskOpen(false)}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 290, damping: 30 }}
            className="relative z-10 h-full w-full max-w-md bg-[#080e21]/95 border-l border-nexora-border-strong backdrop-blur-xl flex flex-col shadow-2xl"
          >
            {/* Header (R3) */}
            <div className="px-4 py-3.5 border-b border-nexora-border flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-full bg-nexora-accent-magenta flex items-center justify-center shadow-glow-violet">
                  <Sparkles className="h-4 w-4 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-sm text-nexora-text">Ask NEXORA</span>
                    <span className="rounded-full bg-nexora-cyan/15 border border-nexora-cyan/35 px-1.5 py-0.5 text-[9px] font-bold text-nexora-cyan uppercase">
                      Beta
                    </span>
                  </div>
                  <div className="text-[10px] text-nexora-muted">Evidence-grounded · Read-only</div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={reset}
                  className="h-8 w-8 rounded-lg border border-nexora-border flex items-center justify-center text-nexora-secondary hover:text-nexora-text hover:bg-white/5"
                  title="Reset conversation"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setAskOpen(false)}
                  className="h-8 w-8 rounded-lg border border-nexora-border flex items-center justify-center text-nexora-secondary hover:text-nexora-text hover:bg-white/5"
                  title="Close panel"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 && (
                <div className="text-center py-6 space-y-3">
                  <div className="h-12 w-12 mx-auto rounded-full bg-nexora-accent-magenta/25 border border-nexora-violet/40 flex items-center justify-center">
                    <Sparkles className="h-5 w-5 text-nexora-cyan" />
                  </div>
                  <p className="text-xs text-nexora-secondary max-w-xs mx-auto">
                    Ask anything about active incidents, agent findings, root causes, or historical memory.
                  </p>
                  <div className="flex flex-wrap justify-center gap-1.5 pt-2">
                    {SUGGESTED.map((s) => (
                      <button
                        key={s}
                        onClick={() => send(s)}
                        className="rounded-full border border-nexora-border bg-white/[0.03] hover:border-nexora-cyan/45 hover:text-nexora-cyan px-3 py-1 text-[11px] text-nexora-secondary transition"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m, idx) => (
                <div key={idx} className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {m.role === 'assistant' && (
                    <div className="h-7 w-7 rounded-full bg-nexora-accent-magenta shrink-0 flex items-center justify-center shadow-glow-violet mt-0.5">
                      <Sparkles className="h-3.5 w-3.5 text-white" />
                    </div>
                  )}
                  <div
                    className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-gradient-to-r from-nexora-indigo to-nexora-blue text-white rounded-br-sm'
                        : 'glass-card border-nexora-border text-nexora-text/95 rounded-bl-sm'
                    }`}
                  >
                    {m.content.replace(/\*\*/g, '')}
                    {(m.citations || []).length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                        {m.citations.map((c) => (
                          <button
                            key={c.id}
                            onClick={() => openEvidenceById(c.id)}
                            className="inline-flex items-center gap-1 rounded-full bg-nexora-cyan/15 border border-nexora-cyan/35 px-2 py-0.5 text-[10px] font-mono text-nexora-cyan hover:bg-nexora-cyan/25 transition"
                          >
                            <FileSearch className="h-2.5 w-2.5" />
                            {c.id}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {thinking && (
                <div className="flex items-center gap-2.5">
                  <div className="h-7 w-7 rounded-full bg-nexora-accent-magenta shrink-0 flex items-center justify-center animate-pulse">
                    <Sparkles className="h-3.5 w-3.5 text-white" />
                  </div>
                  <div className="glass-card rounded-2xl px-3.5 py-2 text-xs text-nexora-cyan flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-nexora-cyan animate-bounce" />
                    Thinking over evidence ledger...
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* R3 Gradient-Border Prompt Input */}
            <div className="p-3.5 border-t border-nexora-border bg-[#060b1b]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="gradient-border-input"
              >
                <div className="flex items-center gap-2 rounded-[12.5px] bg-[#080e22] px-3 py-2">
                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask NEXORA about an incident..."
                    className="flex-1 bg-transparent text-xs text-nexora-text placeholder:text-nexora-muted focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || thinking}
                    className="h-7 w-7 rounded-full bg-nexora-accent flex items-center justify-center text-white disabled:opacity-40 transition hover:shadow-glow-cyan shrink-0"
                    aria-label="Send message"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
              <div className="mt-1.5 text-[9.5px] text-nexora-muted text-center">
                Transparent grounded engine · Demo data clearly labelled
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
