import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { FileSearch, MessageSquare, Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { NexoraAPI } from '../api/client';
import { useNexora } from '../context/NexoraContext';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard } from '../components/ui/Primitives';

const PROMPTS = [
  'Why is my system slow?',
  'What caused INC-1042?',
  'Which agent detected the problem?',
  'What evidence supports this diagnosis?',
  'Which service is affected?',
  'Are there similar previous incidents?',
  'What should I investigate next?',
];

/** R3 AI Assistant Full Chat Page with History Sidebar, Gradient Orb Avatar, Animated Border Input & Evidence Citations */
export default function AskNexoraPage() {
  const { selectedIncidentId, openEvidenceById } = useNexora();
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState('conv-welcome');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const endRef = useRef(null);

  const loadConversations = () => {
    NexoraAPI.conversations()
      .then((res) => setConversations(res.conversations || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (!activeConv) return;
    NexoraAPI.conversation(activeConv)
      .then((res) => setMessages(res.messages || []))
      .catch(() => setMessages([]));
  }, [activeConv]);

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
        conversation_id: activeConv,
        message: msg,
        incident_id: selectedIncidentId,
      });
      setActiveConv(res.conversation_id);
      setMessages((prev) => [...prev, res.reply]);
      loadConversations();
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Data unavailable: backend connection failed.', citations: [] },
      ]);
    } finally {
      setThinking(false);
    }
  };

  const newChat = () => {
    const id = `conv-${Math.random().toString(36).slice(2, 8)}`;
    setActiveConv(id);
    setMessages([]);
  };

  const removeConv = async (id, e) => {
    e.stopPropagation();
    await NexoraAPI.deleteConversation(id);
    loadConversations();
    if (activeConv === id) newChat();
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <PageHeader
        eyebrow="Evidence-Grounded AI Assistant"
        title="Ask NEXORA"
        subtitle="Provider-independent natural language investigation grounded in SQLite evidence ledger (demo-mode rule engine active)"
        breadcrumb="Ask NEXORA"
        actions={
          <button
            onClick={newChat}
            className="inline-flex items-center gap-1.5 rounded-full bg-nexora-accent px-4 py-1.5 text-xs font-bold text-[#050816]"
          >
            <Plus className="h-3.5 w-3.5" /> New Thread
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[calc(100vh-220px)] min-h-[520px]">
        {/* Conversation History Sidebar */}
        <GlassCard className="lg:col-span-3 p-3 flex flex-col overflow-hidden">
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-nexora-muted px-2 mb-2">
            Conversation History
          </div>
          <div className="flex-1 overflow-y-auto space-y-1.5">
            {conversations.map((c) => (
              <div
                key={c.id}
                onClick={() => setActiveConv(c.id)}
                className={`group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs cursor-pointer transition ${
                  activeConv === c.id
                    ? 'bg-nexora-indigo/25 border border-nexora-indigo/40 text-nexora-text'
                    : 'text-nexora-secondary hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0 truncate">
                  <MessageSquare className="h-3.5 w-3.5 text-nexora-cyan shrink-0" />
                  <span className="truncate">{c.title}</span>
                </span>
                <button
                  onClick={(e) => removeConv(c.id, e)}
                  className="opacity-0 group-hover:opacity-100 text-nexora-muted hover:text-nexora-critical transition"
                  title="Delete thread"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* Main Chat Area (R3) */}
        <GlassCard className="lg:col-span-9 p-0 flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-nexora-border flex items-center justify-between bg-[#070d1f]/70">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-full bg-nexora-accent-magenta flex items-center justify-center shadow-glow-violet">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <div>
                <div className="text-sm font-bold text-nexora-text flex items-center gap-2">
                  NEXORA Assistant
                  <span className="rounded-full bg-nexora-cyan/15 border border-nexora-cyan/35 px-2 py-0.5 text-[9px] font-bold text-nexora-cyan uppercase">Beta</span>
                </div>
                <div className="text-[10px] font-mono text-nexora-muted">Mode: Local Grounded · Citations linked to Evidence Explorer</div>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 && (
              <div className="py-10 text-center space-y-4">
                <div className="h-14 w-14 mx-auto rounded-full bg-nexora-accent-magenta/25 border border-nexora-violet/45 flex items-center justify-center shadow-glow-violet">
                  <Sparkles className="h-6 w-6 text-nexora-cyan" />
                </div>
                <h3 className="font-display text-lg font-bold text-nexora-text">How can I help investigate?</h3>
                <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto">
                  {PROMPTS.map((p) => (
                    <button
                      key={p}
                      onClick={() => send(p)}
                      className="rounded-full border border-nexora-border bg-white/[0.03] hover:border-nexora-cyan/50 hover:text-nexora-cyan px-3.5 py-1.5 text-xs text-nexora-secondary transition"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, idx) => (
              <div key={idx} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {m.role === 'assistant' && (
                  <div className="h-8 w-8 rounded-full bg-nexora-accent-magenta flex items-center justify-center shrink-0 shadow-glow-violet mt-0.5">
                    <Sparkles className="h-4 w-4 text-white" />
                  </div>
                )}
                <div
                  className={`max-w-[78%] rounded-2xl px-4 py-3 text-xs md:text-[13px] leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-gradient-to-r from-nexora-indigo to-nexora-blue text-white rounded-br-sm'
                      : 'bg-white/[0.04] border border-nexora-border text-nexora-text/95 rounded-bl-sm'
                  }`}
                >
                  {m.content.replace(/\*\*/g, '')}
                  {(m.citations || []).length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap gap-1.5">
                      {m.citations.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => openEvidenceById(c.id)}
                          className="inline-flex items-center gap-1 rounded-full bg-nexora-cyan/15 border border-nexora-cyan/40 px-2.5 py-0.5 text-[10.5px] font-mono text-nexora-cyan hover:bg-nexora-cyan/25 transition"
                        >
                          <FileSearch className="h-3 w-3" /> {c.id}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {thinking && (
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-full bg-nexora-accent-magenta flex items-center justify-center animate-pulse">
                  <Sparkles className="h-4 w-4 text-white" />
                </div>
                <div className="rounded-2xl border border-nexora-border bg-white/[0.04] px-4 py-2.5 text-xs text-nexora-cyan">
                  Thinking & verifying citations...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="p-4 border-t border-nexora-border bg-[#060b1b]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              className="gradient-border-input"
            >
              <div className="flex items-center gap-2 rounded-[12.5px] bg-[#080e22] px-4 py-2.5">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask why your system is slow, what caused an incident, or supporting evidence..."
                  className="flex-1 bg-transparent text-xs md:text-sm text-nexora-text placeholder:text-nexora-muted focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || thinking}
                  className="h-8 w-8 rounded-full bg-nexora-accent flex items-center justify-center text-white disabled:opacity-40 hover:shadow-glow-cyan transition shrink-0"
                  aria-label="Send"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        </GlassCard>
      </div>
    </motion.div>
  );
}
