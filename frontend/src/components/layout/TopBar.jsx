import React, { useEffect, useState } from 'react';
import { Bell, Lock, Menu, Play, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { useNexora } from '../../context/NexoraContext';
import { cn, formatTime } from '../../utils/cn';
import { SeverityBadge } from '../ui/Primitives';

export function TopBar() {
  const {
    overview,
    wsStatus,
    simulation,
    setCommandOpen,
    setAskOpen,
    setMobileMenuOpen,
    environment,
    setEnvironment,
    triggerSimulation,
  } = useNexora();

  const [clock, setClock] = useState(new Date());
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const health = Math.round(overview?.kpis?.health_score ?? 92);
  const anomalies = overview?.anomalies || [];
  const healthColor = health >= 80 ? '#22C55E' : health >= 65 ? '#F59E0B' : '#EF4444';

  return (
    <header className="sticky top-0 z-20 h-16 border-b border-nexora-border bg-[#060b1c]/80 backdrop-blur-xl px-4 md:px-6 flex items-center justify-between gap-3">
      {/* Left: Mobile toggle + Search + Status Chips */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="md:hidden h-9 w-9 rounded-lg border border-nexora-border flex items-center justify-center text-nexora-secondary"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        <button
          onClick={() => setCommandOpen(true)}
          className="hidden sm:flex items-center gap-2.5 rounded-full border border-nexora-border bg-white/[0.03] hover:bg-white/[0.06] px-3.5 py-1.5 text-xs text-nexora-muted transition min-w-[200px] lg:min-w-[280px] justify-between"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 text-nexora-cyan" />
            Search incidents, agents, evidence...
          </span>
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-mono text-nexora-secondary">⌘K</kbd>
        </button>

        {/* R2 Pill Status Chips */}
        <div className="hidden xl:flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-nexora-healthy/30 bg-nexora-healthy/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-nexora-healthy">
            <span className="h-1.5 w-1.5 rounded-full bg-nexora-healthy animate-pulse" />
            {anomalies.length === 0 ? 'Nodes Nominal' : `${anomalies.length} Anomaly`}
          </div>
          <select
            value={environment}
            onChange={(e) => setEnvironment(e.target.value)}
            className="rounded-full border border-nexora-border bg-white/[0.04] px-3 py-1 text-[10.5px] font-mono text-nexora-secondary focus:outline-none focus:border-nexora-cyan/50"
          >
            <option value="prod-us-east-1" className="bg-[#0A1024]">prod-us-east-1</option>
            <option value="prod-eu-west-1" className="bg-[#0A1024]">prod-eu-west-1</option>
            <option value="staging-cluster" className="bg-[#0A1024]">staging-cluster</option>
          </select>
        </div>
      </div>

      {/* Right: Health ring, Demo Simulate, Live Pill, Bell, Ask AI, Clock */}
      <div className="flex items-center gap-2 md:gap-2.5 shrink-0">
        {/* System health mini ring */}
        <div className="hidden lg:flex items-center gap-2 rounded-full border border-nexora-border bg-white/[0.03] px-3 py-1">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: healthColor, boxShadow: `0 0 8px ${healthColor}` }}
          />
          <span className="text-[10.5px] font-mono font-bold text-nexora-text tabular-nums">{health}%</span>
          <span className="text-[9.5px] uppercase tracking-wider text-nexora-muted">Health</span>
        </div>

        {/* Live Telemetry Pill (R1) */}
        <div className="inline-flex items-center gap-1.5 rounded-full border border-nexora-cyan/30 bg-nexora-cyan/10 px-2.5 py-1 text-[10px] font-mono font-semibold text-nexora-cyan">
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              wsStatus === 'connected' ? 'bg-nexora-healthy animate-pulse' : 'bg-nexora-warning'
            )}
          />
          <span className="hidden sm:inline">{wsStatus === 'connected' ? 'LIVE' : 'SYNC'}</span>
          <span className="tabular-nums hidden md:inline">{clock.toLocaleTimeString([], { hour12: false })}</span>
        </div>

        {/* Simulate Incident Demo Button */}
        <button
          onClick={() => triggerSimulation('memory_leak_cascade')}
          disabled={simulation.running}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition border',
            simulation.running
              ? 'bg-nexora-warning/20 border-nexora-warning/50 text-nexora-warning cursor-wait'
              : 'bg-gradient-to-r from-nexora-critical/85 to-orange-500/85 border-nexora-critical/60 text-white hover:shadow-glow-critical'
          )}
          title="Trigger a scripted real-pipeline incident investigation demo"
        >
          <Play className="h-3 w-3 fill-current" />
          <span className="hidden sm:inline">{simulation.running ? `${simulation.stage}...` : 'Simulate Incident'}</span>
        </button>

        {/* Ask NEXORA Slide-over Button */}
        <button
          onClick={() => setAskOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-nexora-violet/45 bg-gradient-to-r from-nexora-indigo/25 to-nexora-violet/25 hover:from-nexora-indigo/40 hover:to-nexora-violet/40 px-3 py-1.5 text-[11px] font-semibold text-nexora-text transition"
        >
          <Sparkles className="h-3.5 w-3.5 text-nexora-cyan" />
          <span className="hidden lg:inline">Ask NEXORA</span>
        </button>

        {/* Read-Only Chip */}
        <span className="hidden xl:inline-flex items-center gap-1 rounded-full border border-nexora-healthy/30 bg-nexora-healthy/10 px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-wider text-nexora-healthy">
          <Lock className="h-3 w-3" /> Read-Only
        </span>

        {/* Demo Data Chip */}
        <span className="hidden 2xl:inline-flex items-center gap-1 rounded-full border border-nexora-warning/30 bg-nexora-warning/10 px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-wider text-nexora-warning">
          <ShieldCheck className="h-3 w-3" /> Demo Data
        </span>

        {/* Notifications Bell */}
        <div className="relative">
          <button
            onClick={() => setNotifOpen((v) => !v)}
            className="relative h-9 w-9 rounded-full border border-nexora-border bg-white/[0.03] hover:bg-white/[0.08] flex items-center justify-center text-nexora-secondary transition"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {(anomalies.length > 0 || (overview?.kpis?.active_incidents ?? 0) > 0) && (
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-nexora-critical shadow-glow-critical" />
            )}
          </button>
          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-nexora-border-strong bg-[#0A1024]/95 shadow-2xl backdrop-blur-xl p-3 z-50">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-nexora-border">
                <span className="text-[11px] font-bold uppercase tracking-wider text-nexora-text">Active Alerts</span>
                <button onClick={() => setNotifOpen(false)} className="text-[10px] text-nexora-cyan">Close</button>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {(overview?.recent_incidents || []).slice(0, 4).map((inc) => (
                  <div key={inc.id} className="rounded-lg bg-white/[0.03] border border-nexora-border p-2.5">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono text-[10px] text-nexora-cyan">{inc.id}</span>
                      <SeverityBadge severity={inc.severity} compact />
                    </div>
                    <p className="text-[11px] text-nexora-text leading-snug">{inc.title}</p>
                    <div className="text-[10px] text-nexora-muted mt-1">{formatTime(inc.detected_at)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Avatar */}
        <div
          className="h-8 w-8 rounded-full bg-nexora-accent-magenta flex items-center justify-center text-[11px] font-bold text-white border border-white/20 shrink-0"
          title="Incident Commander (Read-Only Session)"
        >
          NX
        </div>
      </div>
    </header>
  );
}
