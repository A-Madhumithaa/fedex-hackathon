import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, Eye, Sparkles, Zap } from 'lucide-react';
import { NexoraAPI } from '../api/client';
import { useNexora } from '../context/NexoraContext';
import { PageHeader } from '../components/layout/PageHeader';
import {
  AgentAvatar,
  GlassCard,
  ProgressBar,
  ProgressRing,
  StatusPill,
} from '../components/ui/Primitives';
import { LogTerminal } from '../components/ui/LogTerminal';
import { timeAgo } from '../utils/cn';

/** R7 Multi-Agent Hand-Off Topology Graph (Supervisor center + 11 specialists) + Live Log Terminal + R2 Load List */
export default function AgentCenterPage() {
  const { overview, liveLogs } = useNexora();
  const [data, setData] = useState(null);
  const [focusMode, setFocusMode] = useState(false);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const load = () => {
      NexoraAPI.agents()
        .then((res) => setData(res))
        .catch(() => {});
    };
    load();
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, []);

  const agents = overview?.agents || data?.all_agents || [];
  const supervisor = agents.find((a) => a.is_supervisor) || data?.supervisor;
  const specialists = agents.filter((a) => !a.is_supervisor);

  const summary = {
    active: specialists.filter((a) => a.status === 'Active' || a.status === 'Investigating').length,
    completed: specialists.filter((a) => a.status === 'Completed').length,
    idle: specialists.filter((a) => a.status === 'Idle').length,
    avgMs: data?.summary?.avg_response_ms || 128,
  };

  // Compute circular coordinates around Supervisor center (280, 220)
  const cx = 290;
  const cy = 225;
  const radius = 165;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <PageHeader
        eyebrow="Multi-Agent Coordination Mesh"
        title="AI Agent Center"
        subtitle="1 Supervisor orchestrator + 11 read-only specialist diagnostic agents with adaptive routing & bounded retries"
        breadcrumb="AI Agent Center"
        actions={
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-nexora-healthy/35 bg-nexora-healthy/10 px-3 py-1 text-[10.5px] font-mono text-nexora-healthy">
              ● LIVE · {summary.active} Active · {summary.completed} Done · {summary.idle} Idle
            </span>
            <button
              onClick={() => setFocusMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                focusMode
                  ? 'border-nexora-cyan bg-nexora-cyan/20 text-nexora-cyan'
                  : 'border-nexora-border text-nexora-secondary hover:text-nexora-text'
              }`}
            >
              <Eye className="h-3.5 w-3.5" /> Focus Mode
            </button>
          </div>
        }
      />

      {/* Supervisor Hero Card */}
      {supervisor && (
        <GlassCard className="p-5 bg-nexora-hero border border-nexora-indigo/45 shadow-glow-indigo">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <AgentAvatar agentId="supervisor" color="#6366F1" status={supervisor.status} size={62} />
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-nexora-cyan/15 border border-nexora-cyan/40 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-widest text-nexora-cyan">
                    Central Orchestrator
                  </span>
                  <StatusPill status={supervisor.status} pulse />
                </div>
                <h2 className="font-display text-xl font-bold text-nexora-text mt-1">{supervisor.name}</h2>
                <p className="text-xs text-nexora-secondary mt-0.5 max-w-2xl">{supervisor.current_task}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4 text-center shrink-0">
              <div>
                <div className="font-mono text-lg font-bold text-nexora-cyan">{supervisor.total_runs}</div>
                <div className="text-[9.5px] uppercase tracking-wider text-nexora-muted">Total Runs</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-nexora-healthy">{supervisor.availability_pct}%</div>
                <div className="text-[9.5px] uppercase tracking-wider text-nexora-muted">Uptime</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-nexora-violet">{supervisor.avg_response_ms}ms</div>
                <div className="text-[9.5px] uppercase tracking-wider text-nexora-muted">Avg Latency</div>
              </div>
            </div>
          </div>
        </GlassCard>
      )}

      {/* R7: Left Gauge + Center Coordination Map + Right Live Stream Terminal */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {!focusMode && (
          <GlassCard className="xl:col-span-3 p-4 flex flex-col gap-4">
            <div className="flex flex-col items-center pt-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-nexora-cyan mb-2">
                Mesh Throughput
              </div>
              <ProgressRing value={Math.min(98, 42 + summary.active * 14)} size={126} color="#22D3EE" showThreshold={false} sublabel="Load" />
              <div className="text-[11px] font-mono text-nexora-muted mt-2">Avg Response: {summary.avgMs}ms</div>
            </div>
            <div className="border-t border-nexora-border pt-3 space-y-2 overflow-y-auto max-h-[260px]">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-nexora-muted">Agent % Load</div>
              {specialists.map((a) => (
                <div
                  key={a.id}
                  onClick={() => setSelected(a)}
                  className="cursor-pointer rounded-lg p-1.5 hover:bg-white/[0.04] transition"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-nexora-text truncate">{a.name}</span>
                    <span className="font-mono text-nexora-muted">{Math.round(a.load_pct)}%</span>
                  </div>
                  <ProgressBar value={a.load_pct} color={a.color} height={3.5} className="mt-1" />
                </div>
              ))}
            </div>
          </GlassCard>
        )}

        {/* Center Glowing Multi-Agent Hand-off Graph */}
        <GlassCard className={`${focusMode ? 'xl:col-span-8' : 'xl:col-span-5'} p-4 flex flex-col items-center justify-center relative`}>
          <div className="absolute top-3 left-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-nexora-cyan">
            <Sparkles className="h-3.5 w-3.5" /> Live Hand-Off Topology
          </div>
          <svg viewBox="0 0 580 450" className="w-full h-auto max-h-[420px]">
            {/* Concentric orbit rings */}
            <circle cx={cx} cy={cy} r={radius} fill="none" stroke="rgba(148,163,184,0.12)" strokeDasharray="4 6" />
            <circle cx={cx} cy={cy} r={radius * 0.56} fill="none" stroke="rgba(99,102,241,0.14)" />

            {/* Animated edges from Supervisor to specialists */}
            {specialists.map((a, idx) => {
              const angle = (idx / Math.max(1, specialists.length)) * Math.PI * 2 - Math.PI / 2;
              const x = cx + Math.cos(angle) * radius;
              const y = cy + Math.sin(angle) * radius;
              const isActive = a.status === 'Active' || a.status === 'Investigating';
              return (
                <g key={a.id}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={x}
                    y2={y}
                    stroke={isActive ? a.color : 'rgba(148,163,184,0.18)'}
                    strokeWidth={isActive ? 2 : 1}
                    strokeDasharray={isActive ? '6 5' : 'none'}
                    className={isActive ? 'edge-critical-animated' : ''}
                    opacity={isActive ? 0.9 : 0.45}
                  />
                  {isActive && (
                    <circle r="3.5" fill={a.color}>
                      <animateMotion dur="1.8s" repeatCount="indefinite" path={`M${cx},${cy} L${x},${y}`} />
                    </circle>
                  )}
                </g>
              );
            })}

            {/* Center Supervisor Node */}
            <g className="cursor-pointer" onClick={() => setSelected(supervisor)}>
              <circle cx={cx} cy={cy} r="40" fill="rgba(99,102,241,0.22)" stroke="#6366F1" strokeWidth="2.2" />
              <circle cx={cx} cy={cy} r="48" fill="none" stroke="#22D3EE" strokeWidth="1" strokeDasharray="5 5" opacity="0.65" />
              <text x={cx} y={cy - 4} textAnchor="middle" fill="#E6EAF5" fontSize="10" fontWeight="700">
                SUPERVISOR
              </text>
              <text x={cx} y={cy + 12} textAnchor="middle" fill="#22D3EE" fontSize="8.5" fontFamily="JetBrains Mono">
                ORCHESTRATOR
              </text>
            </g>

            {/* 11 Specialist Circular Nodes */}
            {specialists.map((a, idx) => {
              const angle = (idx / Math.max(1, specialists.length)) * Math.PI * 2 - Math.PI / 2;
              const x = cx + Math.cos(angle) * radius;
              const y = cy + Math.sin(angle) * radius;
              const shortName = a.name.replace(' Agent', '').replace(' & ', '/').slice(0, 12);
              const active = a.status === 'Active' || a.status === 'Investigating';
              return (
                <g key={a.id} className="cursor-pointer" onClick={() => setSelected(a)}>
                  <circle
                    cx={x}
                    cy={y}
                    r={active ? 26 : 22}
                    fill="#0A1024"
                    stroke={a.color}
                    strokeWidth={active ? 2.5 : 1.5}
                    style={{ filter: active ? `drop-shadow(0 0 10px ${a.color})` : undefined }}
                  />
                  <circle cx={x + 17} cy={y - 16} r="4.5" fill={active ? '#22C55E' : a.status === 'Completed' ? '#22D3EE' : '#64748B'} stroke="#050816" strokeWidth="1.5" />
                  <text x={x} y={y + 3} textAnchor="middle" fill="#E6EAF5" fontSize="8.5" fontWeight="700">
                    {shortName.slice(0, 7).toUpperCase()}
                  </text>
                  <text x={x} y={y + 38} textAnchor="middle" fill="#9AA6C7" fontSize="8.5" fontFamily="JetBrains Mono">
                    {shortName}
                  </text>
                </g>
              );
            })}
          </svg>
          {selected && (
            <div className="mt-2 w-full rounded-xl border border-nexora-border-strong bg-white/[0.04] p-3 flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <div className="font-bold text-nexora-text flex items-center gap-2">
                  {selected.name} <StatusPill status={selected.status} />
                </div>
                <div className="text-nexora-secondary truncate mt-0.5">{selected.latest_finding}</div>
              </div>
              <span className="font-mono text-nexora-cyan shrink-0">{selected.avg_response_ms}ms</span>
            </div>
          )}
        </GlassCard>

        {/* Right Live Stream Terminal (R7) */}
        <div className="xl:col-span-4">
          <LogTerminal logs={liveLogs} maxHeight={420} title="Agent Stream Terminal" />
        </div>
      </div>

      {/* Responsive Grid of All 11 Specialist Agent Cards */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Bot className="h-4 w-4 text-nexora-cyan" />
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-nexora-text">
            Specialist Agent Fleet ({specialists.length})
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {specialists.map((a) => (
            <GlassCard key={a.id} hover onClick={() => setSelected(a)} className="p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <AgentAvatar agentId={a.id} color={a.color} status={a.status} size={42} />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-nexora-text truncate">{a.name}</div>
                      <div className="text-[10.5px] text-nexora-muted truncate">{a.role}</div>
                    </div>
                  </div>
                  <StatusPill status={a.status} pulse={a.status === 'Investigating'} />
                </div>
                <p className="text-[11.5px] text-nexora-secondary mt-3 leading-relaxed">
                  <span className="text-nexora-muted font-semibold">Task:</span> {a.current_task}
                </p>
                <p className="text-[11.5px] text-nexora-text/90 mt-1.5 leading-relaxed line-clamp-2">
                  <span className="text-nexora-cyan font-semibold">Finding:</span> {a.latest_finding}
                </p>
              </div>
              <div className="space-y-1.5 pt-2 border-t border-nexora-border">
                <div className="flex items-center justify-between text-[10px] font-mono text-nexora-muted">
                  <span>Progress {a.progress}%</span>
                  <span className="flex items-center gap-1"><Zap className="h-3 w-3 text-nexora-cyan" /> {a.avg_response_ms}ms · {timeAgo(a.last_activity)}</span>
                </div>
                <ProgressBar value={a.progress} color={a.color} height={4} />
              </div>
            </GlassCard>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
