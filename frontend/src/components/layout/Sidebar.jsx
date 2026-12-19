import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bot,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSearch,
  FileText,
  GitBranch,
  History,
  LayoutDashboard,
  Lock,
  MessageSquare,
  Network,
  Search,
  Settings,
  ShieldAlert,
  TrendingUp,
  X,
} from 'lucide-react';
import { useNexora } from '../../context/NexoraContext';
import { cn } from '../../utils/cn';

const NAV_GROUPS = [
  {
    title: 'Monitor',
    items: [
      { label: 'Dashboard', path: '/', icon: LayoutDashboard },
      { label: 'Live Monitoring', path: '/monitoring', icon: Activity },
      { label: 'Incident Management', path: '/incidents', icon: AlertTriangle, badgeKey: 'incidents' },
    ],
  },
  {
    title: 'Investigate',
    items: [
      { label: 'AI Agent Center', path: '/agents', icon: Bot, badgeKey: 'agents' },
      { label: 'Root Cause Analysis', path: '/rca', icon: ShieldAlert },
      { label: 'Evidence Explorer', path: '/evidence', icon: FileSearch },
      { label: 'Causal Graph', path: '/causal-graph', icon: Network },
      { label: 'What Changed', path: '/changes', icon: GitBranch },
    ],
  },
  {
    title: 'Intelligence',
    items: [
      { label: 'Incident Memory', path: '/memory', icon: History },
      { label: 'Predictive Alerts', path: '/predictions', icon: TrendingUp },
      { label: 'Investigation Replay', path: '/replay', icon: Clock },
      { label: 'Reports', path: '/reports', icon: FileText },
      { label: 'Ask NEXORA', path: '/ask', icon: MessageSquare, tag: 'AI' },
    ],
  },
  {
    title: 'System',
    items: [
      { label: 'Failure Audit Trail', path: '/audit', icon: ShieldAlert },
      { label: 'Settings', path: '/settings', icon: Settings },
    ],
  },
];

export function NexoraLogo({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div className="h-9 w-9 rounded-xl bg-nexora-hero border border-nexora-cyan/40 flex items-center justify-center shadow-glow-cyan shrink-0">
        <svg viewBox="0 0 32 32" className="h-5 w-5">
          <defs>
            <linearGradient id="logoG" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#22D3EE" />
              <stop offset="55%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>
          <path
            d="M7 22V10l9 12V10l9 12"
            stroke="url(#logoG)"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <circle cx="16" cy="9" r="2.2" fill="#22D3EE" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="font-display font-bold text-sm tracking-[0.14em] text-nexora-text truncate">
            NEXORA <span className="text-nexora-cyan">AI</span>
          </div>
          <div className="text-[9.5px] uppercase tracking-[0.16em] text-nexora-muted truncate">
            Command Center
          </div>
        </div>
      )}
    </div>
  );
}

export function Sidebar() {
  const {
    overview,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    setCommandOpen,
    wsStatus,
  } = useNexora();

  const activeIncidents = overview?.kpis?.active_incidents ?? 0;
  const activeAgents = overview?.kpis?.active_agents ?? 0;
  const healthScore = overview?.kpis?.health_score ?? 92;
  const isOptimal = healthScore >= 75 && (overview?.kpis?.critical_incidents ?? 0) === 0;

  const renderContent = (isMobile = false) => {
    const collapsed = !isMobile && sidebarCollapsed;
    return (
      <div className="flex flex-col h-full bg-[#060b1c]/95 backdrop-blur-xl border-r border-nexora-border select-none">
        {/* Brand Header */}
        <div className={cn('flex items-center justify-between px-3.5 h-16 border-b border-nexora-border shrink-0', collapsed && 'justify-center px-2')}>
          <NexoraLogo compact={collapsed} />
          {isMobile && (
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="h-8 w-8 rounded-lg border border-nexora-border flex items-center justify-center text-nexora-secondary"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Cmd+K Search Hint (R3) */}
        {!collapsed && (
          <div className="px-3 pt-3 pb-1">
            <button
              onClick={() => setCommandOpen(true)}
              className="w-full flex items-center justify-between rounded-lg bg-white/[0.04] hover:bg-white/[0.07] border border-nexora-border px-2.5 py-1.5 text-[11px] text-nexora-muted transition"
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                Quick search...
              </span>
              <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[9.5px] font-mono text-nexora-secondary">⌘K</kbd>
            </button>
          </div>
        )}

        {/* Nav Groups */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              {!collapsed && (
                <div className="px-2.5 mb-1.5 text-[9.5px] font-bold uppercase tracking-[0.18em] text-nexora-muted">
                  {group.title}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const badge =
                    item.badgeKey === 'incidents' && activeIncidents > 0
                      ? activeIncidents
                      : item.badgeKey === 'agents' && activeAgents > 0
                      ? activeAgents
                      : null;

                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.path === '/'}
                      title={collapsed ? item.label : undefined}
                      onClick={() => isMobile && setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'group relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[12px] font-medium transition-all',
                          collapsed && 'justify-center px-0',
                          isActive
                            ? 'text-nexora-text bg-gradient-to-r from-nexora-indigo/28 via-nexora-blue/15 to-transparent border border-nexora-indigo/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                            : 'text-nexora-secondary hover:text-nexora-text hover:bg-white/[0.04] border border-transparent'
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-nexora-cyan shadow-glow-cyan" />
                          )}
                          <Icon
                            className={cn(
                              'h-4 w-4 shrink-0 transition-colors',
                              isActive ? 'text-nexora-cyan' : 'text-nexora-muted group-hover:text-nexora-secondary'
                            )}
                          />
                          {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                          {!collapsed && badge !== null && (
                            <span
                              className={cn(
                                'rounded-full px-1.5 py-0.5 text-[9.5px] font-mono font-bold',
                                item.badgeKey === 'incidents'
                                  ? 'bg-nexora-critical/20 text-nexora-critical border border-nexora-critical/35'
                                  : 'bg-nexora-cyan/15 text-nexora-cyan border border-nexora-cyan/30'
                              )}
                            >
                              {badge}
                            </span>
                          )}
                          {!collapsed && item.tag && (
                            <span className="rounded-full bg-nexora-violet/25 border border-nexora-violet/40 px-1.5 py-0.5 text-[9px] font-bold text-nexora-violet">
                              {item.tag}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Pinned Status & Sync Card (R1 + R2) */}
        <div className="p-2.5 border-t border-nexora-border space-y-2 shrink-0">
          {!collapsed && (
            <div className="rounded-xl border border-nexora-border bg-white/[0.03] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-nexora-healthy">
                  <span
                    className={cn(
                      'h-2 w-2 rounded-full',
                      wsStatus === 'connected' ? 'bg-nexora-healthy animate-pulse' : 'bg-nexora-warning'
                    )}
                  />
                  {wsStatus === 'connected' ? (isOptimal ? 'System Optimal' : 'Monitoring Alert') : 'Reconnecting'}
                </span>
                <span className="text-[9.5px] font-mono text-nexora-muted">v3.0</span>
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-nexora-muted">
                <span>Uptime 99.94%</span>
                <span className="text-nexora-cyan">42ms sync</span>
              </div>
            </div>
          )}

          <div
            className={cn(
              'flex items-center gap-2 rounded-lg border border-nexora-healthy/30 bg-nexora-healthy/10 px-2.5 py-1.5 text-[10px] font-semibold text-nexora-healthy',
              collapsed && 'justify-center px-0'
            )}
            title="Read-Only Monitoring Mode — No destructive actions permitted"
          >
            <Lock className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span className="truncate uppercase tracking-wider">Read-Only Mode</span>}
          </div>

          {!isMobile && (
            <button
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-nexora-border bg-white/[0.02] hover:bg-white/[0.06] py-1.5 text-[11px] text-nexora-secondary transition"
              aria-label="Toggle sidebar"
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <><ChevronLeft className="h-3.5 w-3.5" /> Collapse</>}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop / Tablet Sidebar */}
      <aside
        className={cn(
          'hidden md:block shrink-0 h-screen sticky top-0 transition-all duration-200 z-30',
          sidebarCollapsed ? 'w-[68px]' : 'w-[248px]'
        )}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 w-[264px] max-w-[85vw] h-full">{renderContent(true)}</aside>
        </div>
      )}
    </>
  );
}
