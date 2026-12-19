import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  FileSearch,
  GitBranch,
  HardDrive,
  HeartPulse,
  Info,
  Network,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  WifiOff,
  Workflow,
  X,
  Zap,
  MemoryStick,
  ScrollText,
} from 'lucide-react';
import { cn, severityColor, statusColor } from '../../utils/cn';

export function GlassCard({ children, className = '', hover = false, dashedColor = null, onClick }) {
  const dashedStyle = dashedColor
    ? { borderStyle: 'dashed', borderColor: `${dashedColor}55`, borderWidth: '1.5px' }
    : undefined;
  return (
    <div
      onClick={onClick}
      style={dashedStyle}
      className={cn(
        'glass-card rounded-card p-4 relative overflow-hidden',
        hover && 'glass-card-hover cursor-pointer',
        className
      )}
    >
      {children}
    </div>
  );
}

export function Eyebrow({ children, className = '' }) {
  return (
    <div
      className={cn(
        'text-[10.5px] font-semibold uppercase tracking-[0.18em] text-nexora-cyan/90 flex items-center gap-2',
        className
      )}
    >
      <span className="h-[2px] w-4 rounded-full bg-gradient-to-r from-nexora-cyan to-nexora-indigo" />
      <span>{children}</span>
    </div>
  );
}

export function SeverityBadge({ severity, compact = false }) {
  const color = severityColor(severity);
  const s = (severity || 'Info').toLowerCase();
  const Icon =
    s === 'critical' || s === 'error'
      ? AlertCircle
      : s === 'high' || s === 'medium' || s === 'warning'
      ? AlertTriangle
      : s === 'clear' || s === 'healthy' || s === 'success' || s === 'verified'
      ? CheckCircle2
      : Info;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border font-semibold tracking-wide whitespace-nowrap',
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
      )}
      style={{
        color,
        borderColor: `${color}48`,
        backgroundColor: `${color}1A`,
      }}
    >
      <Icon className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      {severity}
    </span>
  );
}

export function StatusPill({ status, pulse = false, className = '' }) {
  const color = statusColor(status);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider whitespace-nowrap',
        className
      )}
      style={{ color, borderColor: `${color}45`, backgroundColor: `${color}16` }}
    >
      <span
        className={cn('h-1.5 w-1.5 rounded-full', pulse && 'animate-pulse')}
        style={{ backgroundColor: color, boxShadow: pulse ? `0 0 8px ${color}` : undefined }}
      />
      {status}
    </span>
  );
}

export function ProgressBar({ value = 0, color = '#22D3EE', height = 4, className = '' }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div
      className={cn('w-full rounded-full bg-white/[0.06] overflow-hidden', className)}
      style={{ height }}
    >
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="h-full rounded-full"
        style={{
          background: `linear-gradient(90deg, ${color}B8, ${color})`,
          boxShadow: `0 0 10px ${color}55`,
        }}
      />
    </div>
  );
}

export function ProgressRing({
  value = 0,
  size = 112,
  stroke = 9,
  label = '',
  sublabel = '',
  color,
  showThreshold = true,
}) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const resolvedColor =
    color || (showThreshold ? (pct >= 88 ? '#EF4444' : pct >= 72 ? '#F59E0B' : '#22C55E') : '#22D3EE');
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(148,163,184,0.13)"
            strokeWidth={stroke}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={resolvedColor}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.85, ease: 'easeOut' }}
            style={{ filter: `drop-shadow(0 0 8px ${resolvedColor}70)` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-display font-bold tabular-nums leading-none"
            style={{ fontSize: Math.max(16, size * 0.22), color: resolvedColor }}
          >
            {Math.round(pct)}%
          </span>
          {sublabel && (
            <span className="text-[9.5px] uppercase tracking-wider text-nexora-muted mt-1">{sublabel}</span>
          )}
        </div>
      </div>
      {label && (
        <span className="mt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-nexora-secondary">
          {label}
        </span>
      )}
    </div>
  );
}

export function ConfidenceMeter({ score = 0, size = 128, label = 'Confidence' }) {
  const color = score >= 80 ? '#22C55E' : score >= 60 ? '#22D3EE' : '#F59E0B';
  return (
    <ProgressRing value={score} size={size} stroke={10} color={color} showThreshold={false} sublabel={label} />
  );
}

export function getAgentIcon(agentId) {
  switch (agentId) {
    case 'supervisor':
      return Sparkles;
    case 'cpu_agent':
      return Cpu;
    case 'memory_agent':
      return MemoryStick;
    case 'disk_agent':
      return HardDrive;
    case 'network_agent':
      return Network;
    case 'process_log_agent':
      return ScrollText;
    case 'api_agent':
      return Zap;
    case 'pipeline_agent':
      return Workflow;
    case 'database_agent':
      return Database;
    case 'service_health_agent':
      return HeartPulse;
    case 'dependency_change_agent':
      return GitBranch;
    case 'verifier_agent':
      return ShieldCheck;
    default:
      return FileSearch;
  }
}

export function AgentAvatar({ agentId, color = '#22D3EE', status = 'Idle', size = 40 }) {
  const Icon = getAgentIcon(agentId);
  const active = status === 'Active' || status === 'Investigating';
  return (
    <div
      className="relative flex items-center justify-center rounded-full shrink-0"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 30% 30%, ${color}35, ${color}12)`,
        border: `1.5px solid ${color}85`,
        boxShadow: active ? `0 0 18px ${color}50` : 'none',
      }}
    >
      {active && (
        <span
          className="absolute inset-[-3px] rounded-full border border-dashed animate-orbit-slow opacity-70"
          style={{ borderColor: color }}
        />
      )}
      <Icon style={{ color, width: size * 0.46, height: size * 0.46 }} />
      <span
        className={cn(
          'absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-nexora-base',
          active && 'animate-pulse'
        )}
        style={{ backgroundColor: statusColor(status) }}
      />
    </div>
  );
}

/** R1 + R2 hybrid KPI StatCard with icon chip, trend pill, big tabular number, unit/suffix, and bottom progress bar */
export function StatCard({
  label,
  value,
  suffix = '',
  unit = '',
  trend,
  icon: Icon,
  accent = '#22D3EE',
  progress,
  statusHint,
  onClick,
}) {
  const isUpGood = statusHint === 'good-up';
  const trendPositive = trend && String(trend).startsWith('+');
  const trendColor = !trend
    ? '#64709A'
    : (trendPositive && isUpGood) || (!trendPositive && !isUpGood)
    ? '#22C55E'
    : '#EF4444';

  return (
    <GlassCard hover={!!onClick} onClick={onClick} className="p-3.5 flex flex-col justify-between gap-2.5">
      <div className="flex items-start justify-between gap-2">
        <div
          className="h-8 w-8 rounded-lg flex items-center justify-center border"
          style={{ backgroundColor: `${accent}18`, borderColor: `${accent}38`, color: accent }}
        >
          {Icon && <Icon className="h-4 w-4" />}
        </div>
        {trend && (
          <span
            className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-mono font-semibold"
            style={{ color: trendColor, backgroundColor: `${trendColor}18` }}
          >
            {trendPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {trend}
          </span>
        )}
      </div>
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-nexora-muted truncate">
          {label}
        </div>
        <div className="mt-1 flex items-baseline gap-1">
          <span
            className="font-display text-2xl font-bold tabular-nums leading-none"
            style={{ color: accent }}
          >
            {value}
          </span>
          {unit && <span className="text-xs font-mono text-nexora-secondary">{unit}</span>}
          {suffix && <span className="text-xs font-mono text-nexora-muted">{suffix}</span>}
        </div>
      </div>
      <ProgressBar value={progress !== undefined ? progress : typeof value === 'number' ? value : 65} color={accent} height={3} />
    </GlassCard>
  );
}

export function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-lg border border-nexora-border-strong bg-[#0A1024]/95 px-3 py-2 text-xs shadow-glow-indigo backdrop-blur-md">
      {label && <div className="font-mono text-[10px] uppercase tracking-wider text-nexora-muted mb-1.5">{label}</div>}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-nexora-secondary">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color || entry.stroke }} />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-nexora-text tabular-nums">
              {entry.value !== null && entry.value !== undefined ? Number(entry.value).toFixed(1) : '—'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChartCard({ title, subtitle, icon: Icon, right, legend = [], children, className = '' }) {
  return (
    <GlassCard className={cn('p-4 flex flex-col', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {Icon && (
            <div className="h-8 w-8 rounded-lg bg-nexora-indigo/15 border border-nexora-indigo/30 flex items-center justify-center text-nexora-cyan shrink-0">
              <Icon className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-[12px] font-bold uppercase tracking-[0.12em] text-nexora-text truncate">{title}</h3>
            {subtitle && <p className="text-[11px] text-nexora-muted truncate">{subtitle}</p>}
          </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {legend.map((l) => (
            <span key={l.label} className="flex items-center gap-1.5 text-[10.5px] font-medium text-nexora-secondary">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: l.color }} />
              {l.label}
            </span>
          ))}
          {right}
        </div>
      </div>
      <div className="flex-1 min-h-0">{children}</div>
    </GlassCard>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={cn('skeleton-shimmer rounded-lg', className)} />;
}

export function EmptyState({ icon: Icon = FileSearch, title = 'No data available', description = '', action }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="h-12 w-12 rounded-2xl bg-nexora-indigo/15 border border-nexora-indigo/30 flex items-center justify-center text-nexora-cyan mb-3">
        <Icon className="h-6 w-6" />
      </div>
      <h4 className="text-sm font-semibold text-nexora-text">{title}</h4>
      {description && <p className="text-xs text-nexora-muted max-w-sm mt-1">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message = 'Something went wrong', onRetry }) {
  return (
    <div className="glass-card rounded-card p-6 border border-nexora-critical/40 flex flex-col items-center text-center">
      <AlertCircle className="h-8 w-8 text-nexora-critical mb-2" />
      <h4 className="text-sm font-semibold text-nexora-text">Unable to Load Data</h4>
      <p className="text-xs text-nexora-secondary mt-1 max-w-md">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-nexora-critical/15 border border-nexora-critical/40 px-4 py-1.5 text-xs font-semibold text-nexora-critical hover:bg-nexora-critical/25 transition"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      )}
    </div>
  );
}

export function OfflineBanner({ visible, onRetry }) {
  if (!visible) return null;
  return (
    <div className="mx-4 mt-3 md:mx-6 rounded-xl border border-nexora-warning/40 bg-nexora-warning/10 px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2 text-nexora-warning font-medium">
        <WifiOff className="h-4 w-4 shrink-0" />
        <span>Backend connection interrupted — displaying last known telemetry. Start FastAPI on port 8000 for live updates.</span>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="rounded-full bg-nexora-warning/20 px-3 py-1 font-semibold text-nexora-warning hover:bg-nexora-warning/30 shrink-0"
        >
          Reconnect
        </button>
      )}
    </div>
  );
}

export function Tabs({ tabs, active, onChange, className = '' }) {
  return (
    <div className={cn('inline-flex items-center gap-1 rounded-xl bg-white/[0.04] p-1 border border-nexora-border', className)}>
      {tabs.map((tab) => {
        const isActive = active === tab.key;
        return (
          <button
            key={tab.key}
            onClick={() => onChange(tab.key)}
            className={cn(
              'relative px-3 py-1.5 text-xs font-semibold rounded-lg transition whitespace-nowrap flex items-center gap-1.5',
              isActive ? 'text-nexora-text' : 'text-nexora-secondary hover:text-nexora-text'
            )}
          >
            {isActive && (
              <motion.span
                layoutId="nexora-tab-pill"
                className="absolute inset-0 rounded-lg bg-gradient-to-r from-nexora-indigo/35 to-nexora-cyan/25 border border-nexora-cyan/35"
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {tab.icon && <tab.icon className="h-3.5 w-3.5" />}
              {tab.label}
              {tab.count !== undefined && (
                <span className="rounded-full bg-white/10 px-1.5 py-0.2 text-[10px] font-mono">{tab.count}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Drawer({ open, onClose, title, subtitle, widthClass = 'max-w-xl', children }) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className={cn(
              'relative z-10 h-full w-full bg-[#080e21]/95 border-l border-nexora-border-strong shadow-2xl flex flex-col backdrop-blur-xl',
              widthClass
            )}
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-nexora-border">
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-nexora-text truncate">{title}</h3>
                {subtitle && <p className="text-xs text-nexora-muted mt-0.5 truncate">{subtitle}</p>}
              </div>
              <button
                onClick={onClose}
                className="h-8 w-8 rounded-lg border border-nexora-border flex items-center justify-center text-nexora-secondary hover:text-nexora-text hover:bg-white/5 shrink-0"
                aria-label="Close panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** R3 GitHub-style incident activity heatmap (red intensity scale by weekday x week) */
export function Heatmap({ data = [] }) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const weeks = 12;
  const colorFor = (c) => {
    if (!c || c === 0) return 'rgba(148,163,184,0.08)';
    if (c === 1) return 'rgba(239,68,68,0.28)';
    if (c === 2) return 'rgba(239,68,68,0.48)';
    if (c === 3) return 'rgba(239,68,68,0.72)';
    return 'rgba(239,68,68,0.95)';
  };
  return (
    <div className="flex gap-2 items-start overflow-x-auto pb-1">
      <div className="flex flex-col gap-1.5 text-[9px] font-mono text-nexora-muted pt-0.5 shrink-0">
        {days.map((d) => (
          <span key={d} className="h-3.5 leading-3.5">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-flow-col gap-1.5" style={{ gridTemplateRows: 'repeat(7, minmax(0, 1fr))' }}>
        {Array.from({ length: weeks * 7 }).map((_, idx) => {
          const w = Math.floor(idx / 7);
          const d = idx % 7;
          const cell = data.find((c) => c.week === w && c.day === d);
          const count = cell ? cell.count : 0;
          return (
            <div
              key={idx}
              title={`Week ${w + 1}, ${days[d]}: ${count} event(s)`}
              className="h-3.5 w-3.5 rounded-[3px] transition-transform hover:scale-125"
              style={{
                backgroundColor: colorFor(count),
                boxShadow: count >= 3 ? '0 0 8px rgba(239,68,68,0.35)' : undefined,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
