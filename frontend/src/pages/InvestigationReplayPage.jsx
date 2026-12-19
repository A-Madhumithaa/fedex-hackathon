import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { NexoraAPI } from '../api/client';
import { useNexora } from '../context/NexoraContext';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard, SeverityBadge, Skeleton } from '../components/ui/Primitives';
import { formatTime, severityColor } from '../utils/cn';

const LANE_COLORS = {
  Incident: '#EF4444',
  Agents: '#8B5CF6',
  Evidence: '#22D3EE',
  Hypotheses: '#F59E0B',
  Verification: '#10B981',
  Diagnosis: '#3B82F6',
};

/** R5 Chronicle Investigation Timeline with Glowing Playhead + Transport Controls + R4 Selected Event Inspector */
export default function InvestigationReplayPage() {
  const { selectedIncidentId, setSelectedIncidentId } = useNexora();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    setLoading(true);
    NexoraAPI.replay(selectedIncidentId || 'INC-1042')
      .then((res) => {
        setData(res);
        setCursor((res.events || []).length > 0 ? (res.events || []).length - 1 : 0);
      })
      .finally(() => setLoading(false));
  }, [selectedIncidentId]);

  const events = data?.events || [];
  const lanes = data?.lanes || ['Incident', 'Agents', 'Evidence', 'Hypotheses', 'Verification', 'Diagnosis'];

  useEffect(() => {
    if (!playing || events.length === 0) return;
    const id = setInterval(() => {
      setCursor((prev) => {
        if (prev >= events.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1100 / speed);
    return () => clearInterval(id);
  }, [playing, speed, events.length]);

  const currentEvent = events[cursor];
  const progressPct = events.length > 1 ? (cursor / (events.length - 1)) * 100 : 100;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <PageHeader
        eyebrow="Chronicle Timeline Engine"
        title="Investigation Replay"
        subtitle="Step-by-step swim-lane replay of detection, agent hand-offs, evidence collection, hypotheses, and final diagnosis"
        breadcrumb="Investigation Replay"
        actions={
          <select
            value={selectedIncidentId || 'INC-1042'}
            onChange={(e) => setSelectedIncidentId(e.target.value)}
            className="rounded-full border border-nexora-border-strong bg-[#0A1024] px-3.5 py-1.5 text-xs font-mono text-nexora-cyan"
          >
            <option value="INC-1042" className="bg-[#0A1024]">INC-1042</option>
            <option value="INC-1041" className="bg-[#0A1024]">INC-1041</option>
          </select>
        }
      />

      {loading ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Swim-Lane Timeline Canvas */}
          <GlassCard className="xl:col-span-8 p-4 flex flex-col gap-3">
            {/* Time ruler */}
            <div className="flex items-center justify-between text-[10px] font-mono text-nexora-muted border-b border-nexora-border pb-2 pl-28">
              <span>T+00m</span>
              <span>T+08m</span>
              <span>T+16m</span>
              <span>T+24m</span>
              <span>NOW</span>
            </div>

            <div className="relative space-y-2.5 py-2">
              {/* Glowing Vertical REPLAY Playhead */}
              <div
                className="pointer-events-none absolute top-0 bottom-0 z-10 transition-all duration-300"
                style={{ left: `calc(7rem + (100% - 7.5rem) * ${progressPct / 100})` }}
              >
                <div className="absolute -top-5 -translate-x-1/2 rounded bg-nexora-cyan px-1.5 py-0.5 text-[8.5px] font-mono font-bold text-[#050816] shadow-glow-cyan">
                  REPLAY
                </div>
                <div className="h-full w-[2px] bg-nexora-cyan shadow-glow-cyan" />
              </div>

              {lanes.map((lane) => {
                const laneCol = LANE_COLORS[lane] || '#22D3EE';
                const laneEvents = events
                  .map((ev, idx) => ({ ev, idx }))
                  .filter(({ ev }) => ev.lane === lane);
                return (
                  <div key={lane} className="flex items-center gap-3 min-h-[40px]">
                    <div className="w-24 shrink-0 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: laneCol }} />
                      <span className="text-[11px] font-semibold text-nexora-secondary truncate">{lane}</span>
                    </div>
                    <div className="flex-1 h-9 rounded-lg border border-white/[0.06] bg-[#060b1b] relative overflow-hidden">
                      {laneEvents.map(({ ev, idx }) => {
                        const leftPct = events.length > 1 ? (idx / (events.length - 1)) * 88 + 2 : 45;
                        const active = idx <= cursor;
                        const isCurrent = idx === cursor;
                        return (
                          <button
                            key={ev.id}
                            onClick={() => setCursor(idx)}
                            title={`${ev.title} (${ev.lane})`}
                            className={`absolute top-1.5 bottom-1.5 rounded-md px-2 text-[9.5px] font-mono font-bold truncate max-w-[130px] transition-all border ${
                              isCurrent ? 'scale-105 z-20 text-white' : active ? 'text-white/90' : 'opacity-35 text-nexora-muted'
                            }`}
                            style={{
                              left: `${leftPct}%`,
                              backgroundColor: `${laneCol}${isCurrent ? '55' : '2A'}`,
                              borderColor: `${laneCol}${isCurrent ? 'FF' : '70'}`,
                              boxShadow: isCurrent ? `0 0 14px ${laneCol}80` : undefined,
                            }}
                          >
                            {ev.step_index}. {ev.event_type}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* R5 Bottom Replay Transport Controls */}
            <div className="mt-2 pt-3 border-t border-nexora-border flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => { setPlaying(false); setCursor(0); }}
                  className="h-8 w-8 rounded-lg border border-nexora-border bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-center text-nexora-secondary"
                  title="Jump to start"
                >
                  <SkipBack className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setCursor((c) => Math.max(0, c - 1))}
                  className="h-8 w-8 rounded-lg border border-nexora-border bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-center text-nexora-secondary"
                  title="Previous step"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => {
                    if (cursor >= events.length - 1) setCursor(0);
                    setPlaying((p) => !p);
                  }}
                  className="h-9 w-9 rounded-full bg-nexora-accent flex items-center justify-center text-[#050816] shadow-glow-cyan"
                  title={playing ? 'Pause' : 'Play'}
                >
                  {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current ml-0.5" />}
                </button>
                <button
                  onClick={() => setCursor((c) => Math.min(events.length - 1, c + 1))}
                  className="h-8 w-8 rounded-lg border border-nexora-border bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-center text-nexora-secondary"
                  title="Next step"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => { setPlaying(false); setCursor(Math.max(0, events.length - 1)); }}
                  className="h-8 w-8 rounded-lg border border-nexora-border bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-center text-nexora-secondary"
                  title="Jump to end"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex-1 min-w-[160px] flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, events.length - 1)}
                  value={cursor}
                  onChange={(e) => setCursor(Number(e.target.value))}
                  className="w-full accent-[#22D3EE]"
                />
                <span className="font-mono text-[11px] text-nexora-cyan shrink-0">
                  {events.length > 0 ? `${cursor + 1} / ${events.length}` : '0 / 0'}
                </span>
              </div>

              <select
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="rounded-lg border border-nexora-border bg-[#060b1b] px-2.5 py-1 text-[11px] font-mono text-nexora-secondary"
              >
                <option value={0.5}>0.5x</option>
                <option value={1}>1x</option>
                <option value={2}>2x</option>
                <option value={4}>4x</option>
              </select>
            </div>
          </GlassCard>

          {/* R5 Right Panel: Selected Event Inspector */}
          <GlassCard className="xl:col-span-4 p-4 space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-nexora-cyan">Selected Event</div>
            {currentEvent ? (
              <>
                <div className="rounded-xl border border-nexora-border bg-[#060b1b] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-mono font-bold uppercase"
                      style={{ color: severityColor(currentEvent.severity), backgroundColor: `${severityColor(currentEvent.severity)}1F` }}
                    >
                      {currentEvent.lane}
                    </span>
                    <SeverityBadge severity={currentEvent.severity} compact />
                  </div>
                  <h3 className="font-display text-sm font-bold text-nexora-text">{currentEvent.title}</h3>
                  <p className="text-xs text-nexora-secondary leading-relaxed">{currentEvent.description}</p>
                </div>

                <dl className="glass-card rounded-xl p-3 text-xs space-y-1.5">
                  <div className="flex justify-between"><dt className="text-nexora-muted">Step</dt><dd className="font-mono text-nexora-cyan">#{currentEvent.step_index}</dd></div>
                  <div className="flex justify-between"><dt className="text-nexora-muted">Timestamp</dt><dd className="font-mono text-nexora-text">{formatTime(currentEvent.timestamp)}</dd></div>
                  <div className="flex justify-between"><dt className="text-nexora-muted">Agent</dt><dd className="font-mono text-nexora-cyan">{currentEvent.agent_id || 'supervisor'}</dd></div>
                  <div className="flex justify-between"><dt className="text-nexora-muted">Duration</dt><dd className="font-mono text-nexora-text">{currentEvent.duration_ms}ms</dd></div>
                </dl>

                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  <div className="text-[10px] uppercase tracking-wider text-nexora-muted font-semibold">State Up To Frame {cursor + 1}</div>
                  {events.slice(0, cursor + 1).reverse().slice(0, 5).map((ev) => (
                    <div key={ev.id} className="rounded-lg border border-nexora-border bg-white/[0.02] px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2">
                      <span className="text-nexora-text truncate">{ev.title}</span>
                      <span className="font-mono text-[9.5px] text-nexora-muted shrink-0">{ev.lane}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-xs text-nexora-muted py-12 text-center">No replay events recorded for this incident.</div>
            )}
          </GlassCard>
        </div>
      )}
    </motion.div>
  );
}
