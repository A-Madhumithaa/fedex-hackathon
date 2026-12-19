import React, { useEffect } from 'react';
import { Command } from 'cmdk';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bot,
  Clock,
  FileSearch,
  FileText,
  GitBranch,
  History,
  LayoutDashboard,
  MessageSquare,
  Network,
  Play,
  Search,
  Settings,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { useNexora } from '../../context/NexoraContext';

const NAV_COMMANDS = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard },
  { label: 'Live Monitoring', path: '/monitoring', icon: Activity },
  { label: 'Incident Management', path: '/incidents', icon: AlertTriangle },
  { label: 'AI Agent Center', path: '/agents', icon: Bot },
  { label: 'Root Cause Analysis', path: '/rca', icon: ShieldAlert },
  { label: 'Evidence Explorer', path: '/evidence', icon: FileSearch },
  { label: 'Causal Graph', path: '/causal-graph', icon: Network },
  { label: 'What Changed', path: '/changes', icon: GitBranch },
  { label: 'Incident Memory', path: '/memory', icon: History },
  { label: 'Predictive Alerts', path: '/predictions', icon: TrendingUp },
  { label: 'Investigation Replay', path: '/replay', icon: Clock },
  { label: 'Reports', path: '/reports', icon: FileText },
  { label: 'Ask NEXORA', path: '/ask', icon: MessageSquare },
  { label: 'Failure Audit Trail', path: '/audit', icon: ShieldAlert },
  { label: 'Settings', path: '/settings', icon: Settings },
];

export function CommandPalette() {
  const { commandOpen, setCommandOpen, overview, triggerSimulation, setSelectedIncidentId } = useNexora();
  const navigate = useNavigate();

  useEffect(() => {
    const down = (e) => {
      if (e.key === 'Escape') setCommandOpen(false);
    };
    if (commandOpen) window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [commandOpen, setCommandOpen]);

  if (!commandOpen) return null;

  const go = (path) => {
    navigate(path);
    setCommandOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center pt-[14vh] px-4 bg-black/65 backdrop-blur-sm"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-nexora-border-strong bg-[#0A1024]/95 shadow-glow-indigo overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="Command Menu" className="w-full">
          <div className="flex items-center gap-2.5 px-4 py-3 border-b border-nexora-border">
            <Search className="h-4 w-4 text-nexora-cyan" />
            <Command.Input
              autoFocus
              placeholder="Jump to pages, incidents, agents, or actions..."
              className="w-full bg-transparent text-sm text-nexora-text placeholder:text-nexora-muted focus:outline-none"
            />
            <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-mono text-nexora-muted">ESC</kbd>
          </div>
          <Command.List className="max-h-[360px] overflow-y-auto p-2 space-y-1">
            <Command.Empty className="py-8 text-center text-xs text-nexora-muted">
              No matching command found.
            </Command.Empty>

            <Command.Group heading="Quick Actions" className="text-[10px] uppercase tracking-widest text-nexora-muted px-2 py-1">
              <Command.Item
                onSelect={() => {
                  triggerSimulation('memory_leak_cascade');
                  setCommandOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-nexora-text cursor-pointer aria-selected:bg-nexora-indigo/25 aria-selected:text-nexora-cyan"
              >
                <Play className="h-4 w-4 text-nexora-critical" />
                <span>Simulate Incident (Memory Leak Cascade — Demo)</span>
              </Command.Item>
            </Command.Group>

            <Command.Group heading="Navigation" className="text-[10px] uppercase tracking-widest text-nexora-muted px-2 py-1">
              {NAV_COMMANDS.map((item) => (
                <Command.Item
                  key={item.path}
                  onSelect={() => go(item.path)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-nexora-secondary cursor-pointer aria-selected:bg-nexora-indigo/25 aria-selected:text-nexora-text"
                >
                  <item.icon className="h-4 w-4 text-nexora-cyan/80" />
                  <span>{item.label}</span>
                </Command.Item>
              ))}
            </Command.Group>

            {(overview?.recent_incidents || []).length > 0 && (
              <Command.Group heading="Incidents" className="text-[10px] uppercase tracking-widest text-nexora-muted px-2 py-1">
                {overview.recent_incidents.map((inc) => (
                  <Command.Item
                    key={inc.id}
                    onSelect={() => {
                      setSelectedIncidentId(inc.id);
                      go('/rca');
                    }}
                    className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs text-nexora-secondary cursor-pointer aria-selected:bg-nexora-indigo/25 aria-selected:text-nexora-text"
                  >
                    <span className="truncate">
                      <span className="font-mono text-nexora-cyan mr-2">{inc.id}</span>
                      {inc.title}
                    </span>
                    <span className="text-[10px] font-mono opacity-80">{inc.severity}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
