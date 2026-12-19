import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  Cpu,
  HardDrive,
  HeartPulse,
  MemoryStick,
  Play,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useNexora } from '../context/NexoraContext';
import { PageHeader } from '../components/layout/PageHeader';
import {
  AgentAvatar,
  ChartCard,
  ChartTooltip,
  ConfidenceMeter,
  ErrorState,
  GlassCard,
  Heatmap,
  ProgressBar,
  ProgressRing,
  SeverityBadge,
  Skeleton,
  StatCard,
  StatusPill,
} from '../components/ui/Primitives';
import { formatTime, timeAgo } from '../utils/cn';

const DONUT_COLORS = ['#6366F1', '#22D3EE', '#EF4444', '#F59E0B', '#22C55E', '#D946EF'];

export default function DashboardPage() {
  const { overview, loading, error, refreshOverview, triggerSimulation, setSelectedIncidentId } = useNexora();
  const navigate = useNavigate();
  const [range, setRange] = useState('1H');

  const chartData = useMemo(() => {
    const raw = overview?.metrics_history || [];
    const sliced = range === '15M' ? raw.slice(-10) : range === '1H' ? raw.slice(-24) : raw;
    return sliced.map((m) => ({
      time: formatTime(m.timestamp).slice(0, 5),
      CPU: m.cpu,
      Memory: m.memory,
      Disk: m.disk,
      Latency: Math.round(m.api_latency_ms / 10),
    }));
  }, [overview, range]);

  if (loading && !overview) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-2/3" />
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (error && !overview) {
    return <ErrorState message={error} onRetry={refreshOverview} />;
  }

  const kpis = overview?.kpis || {};
  const latest = overview?.latest || {};
  const agents = overview?.agents || [];
  const services = overview?.services || [];
  const incidents = overview?.recent_incidents || [];
  const latestRca = overview?.latest_rca;
  const distribution = overview?.distribution || [];
  const totalInc = distribution.reduce((s, d) => s + d.value, 0);
  const netHealth = Math.round(Math.max(55, 100 - (latest.error_rate || 0.5) * 4.5));

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {/* R1 Header */}
      <PageHeader
        eyebrow="Operational Intelligence Engine"
        title="NOC Command Overview"
        italic
        subtitle={`${kpis.active_incidents || 0} active incident(s), ${kpis.active_agents || 0} AI agents investigating · Read-Only Monitoring Mode`}
        actions={
          <>
            <button
              onClick={() => triggerSimulation('memory_leak_cascade')}
              className="inline-flex items-center gap-1.5 rounded-full bg-nexora-accent px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-[#050816] hover:shadow-glow-cyan transition"
            >
              <Play className="h-3.5 w-3.5 fill-current" /> Run Demo Cascade
            </button>
            <button
              onClick={() => navigate('/rca')}
              className="inline-flex items-center gap-1.5 rounded-full border border-nexora-border-strong bg-nexora-indigo/15 px-4 py-2 text-[11px] font-semibold text-nexora-text hover:bg-nexora-indigo/25 transition"
            >
              Open RCA Workspace <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </>
        }
      />

      {/* Row 1: 6 Compact KPI Tiles (R1 + R2 hybrid) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <StatCard
          label="System Health"
          value={Math.round(kpis.health_score || 0)}
          unit="%"
          trend="+1.8%"
          statusHint="good-up"
          icon={HeartPulse}
          accent={kpis.health_score >= 80 ? '#22C55E' : kpis.health_score >= 65 ? '#F59E0B' : '#EF4444'}
          progress={kpis.health_score}
          onClick={() => navigate('/monitoring')}
        />
        <StatCard
          label="Active Incidents"
          value={kpis.active_incidents || 0}
          suffix={`/${kpis.total_incidents || 6}`}
          trend={kpis.critical_incidents > 0 ? `+${kpis.critical_incidents}` : '-1'}
          icon={AlertTriangle}
          accent={kpis.critical_incidents > 0 ? '#EF4444' : '#F59E0B'}
          progress={Math.min(100, (kpis.active_incidents || 0) * 28)}
          onClick={() => navigate('/incidents')}
        />
        <StatCard
          label="CPU Usage"
          value={Number(kpis.cpu || 0).toFixed(1)}
          unit="%"
          trend="+2.4%"
          icon={Cpu}
          accent={kpis.cpu >= 85 ? '#EF4444' : '#22D3EE'}
          progress={kpis.cpu}
          onClick={() => navigate('/monitoring')}
        />
        <StatCard
          label="Memory Usage"
          value={Number(kpis.memory || 0).toFixed(1)}
          unit="%"
          trend="+6.2%"
          icon={MemoryStick}
          accent={kpis.memory >= 85 ? '#EF4444' : '#8B5CF6'}
          progress={kpis.memory}
          onClick={() => navigate('/monitoring')}
        />
        <StatCard
          label="Disk Usage"
          value={Number(kpis.disk || 0).toFixed(1)}
          unit="%"
          trend="+0.2%"
          icon={HardDrive}
          accent="#F59E0B"
          progress={kpis.disk}
          onClick={() => navigate('/monitoring')}
        />
        <StatCard
          label="Active AI Agents"
          value={kpis.active_agents || 0}
          suffix={`/${kpis.total_agents || 12}`}
          trend="+2"
          statusHint="good-up"
          icon={Bot}
          accent="#38BDF8"
          progress={((kpis.active_agents || 0) / Math.max(1, kpis.total_agents || 12)) * 100}
          onClick={() => navigate('/agents')}
        />
      </div>

      {/* Row 2: R1 4 Health Ring Gauges + System Forecast Card */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <GlassCard className="xl:col-span-8 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-nexora-cyan">Real-Time Subsystems</div>
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-nexora-text mt-0.5">
                Infrastructure Health Rings
              </h2>
            </div>
            <span className="text-[10px] font-mono text-nexora-muted">
              Source: {latest.source || 'hybrid'} · Auto-refresh 2s
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 place-items-center py-1">
            <ProgressRing value={netHealth} label="Network Health" sublabel="Optimal" />
            <ProgressRing value={kpis.cpu || 0} label="CPU Compute" sublabel="Cores" />
            <ProgressRing value={kpis.memory || 0} label="Memory RSS" sublabel="Heap" />
            <ProgressRing value={kpis.disk || 0} label="Disk NVMe" sublabel="I/O" />
          </div>
        </GlassCard>

        {/* R1 System Forecast Card */}
        <GlassCard className="xl:col-span-4 p-5 flex flex-col justify-between bg-nexora-hero border border-nexora-indigo/40">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-nexora-cyan">
                <TrendingUp className="h-3.5 w-3.5" /> System Forecast
              </span>
              <span className="rounded-full bg-nexora-warning/20 border border-nexora-warning/40 px-2 py-0.5 text-[9px] font-bold text-nexora-warning uppercase">
                Prediction
              </span>
            </div>
            <h3 className="font-display text-lg font-bold text-nexora-text leading-snug">
              Projected <span className="text-nexora-critical">Memory Pressure</span> within ~28m
            </h3>
            <p className="text-xs text-nexora-secondary mt-2 leading-relaxed">
              Linear trend analysis indicates <span className="font-mono text-nexora-text">billing-worker-02</span> RSS may breach the 90% threshold if release regression persists.
            </p>
            <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-nexora-muted">
              <span>Forecast confidence</span>
              <span className="text-nexora-cyan font-bold">84%</span>
            </div>
            <ProgressBar value={84} color="#F59E0B" height={5} className="mt-1.5" />
          </div>
          <button
            onClick={() => navigate('/predictions')}
            className="mt-4 w-full rounded-xl bg-nexora-accent-magenta py-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white hover:shadow-glow-violet transition"
          >
            View AI Predictions
          </button>
        </GlassCard>
      </div>

      {/* Row 3: R9 Multi-Series Live Performance Area Chart + Incident Donut Distribution */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <ChartCard
          className="xl:col-span-8 min-h-[320px]"
          title="Live Performance Telemetry"
          subtitle="CPU, Memory, and Disk utilization streams with gradient area fills"
          icon={Activity}
          legend={[
            { label: 'CPU %', color: '#22D3EE' },
            { label: 'Memory %', color: '#8B5CF6' },
            { label: 'Disk %', color: '#F59E0B' },
          ]}
          right={
            <div className="flex items-center gap-1 rounded-lg bg-white/[0.04] p-0.5 border border-nexora-border">
              {['15M', '1H', 'ALL'].map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded transition ${
                    range === r ? 'bg-nexora-indigo/40 text-nexora-cyan' : 'text-nexora-muted hover:text-nexora-text'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          }
        >
          <div className="h-[245px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22D3EE" stopOpacity={0.38} />
                    <stop offset="100%" stopColor="#22D3EE" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="memGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8B5CF6" stopOpacity={0.38} />
                    <stop offset="100%" stopColor="#8B5CF6" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="diskGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 4" stroke="rgba(148,163,184,0.08)" vertical={false} />
                <XAxis dataKey="time" stroke="#64709A" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} stroke="#64709A" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="Memory" stroke="#8B5CF6" strokeWidth={2.2} fill="url(#memGrad)" />
                <Area type="monotone" dataKey="CPU" stroke="#22D3EE" strokeWidth={2.2} fill="url(#cpuGrad)" />
                <Area type="monotone" dataKey="Disk" stroke="#F59E0B" strokeWidth={1.6} strokeDasharray="4 4" fill="url(#diskGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {/* R9 Donut Distribution Card */}
        <ChartCard
          className="xl:col-span-4 min-h-[320px]"
          title="Incident Distribution"
          subtitle="Classified by subsystem category"
          icon={ShieldAlert}
        >
          <div className="h-[185px] relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={distribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={4}
                  stroke="rgba(5,8,22,0.8)"
                  strokeWidth={2}
                >
                  {distribution.map((entry, idx) => (
                    <Cell key={entry.name} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="font-display text-2xl font-bold text-nexora-text tabular-nums">{totalInc}</span>
              <span className="text-[9.5px] uppercase tracking-widest text-nexora-muted">Total</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mt-2">
            {distribution.slice(0, 6).map((d, idx) => (
              <div key={d.name} className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1.5 text-nexora-secondary truncate">
                  <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }} />
                  {d.name}
                </span>
                <span className="font-mono font-bold text-nexora-text">{d.value}</span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Row 4: R1 Service Inventory Cards + Latest RCA Summary with Confidence Meter */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <GlassCard className="xl:col-span-7 p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-[12px] font-bold uppercase tracking-[0.14em] text-nexora-text">
                Service & Node Inventory
              </h3>
              <p className="text-[11px] text-nexora-muted">Dual load indicators & probe latency</p>
            </div>
            <button onClick={() => navigate('/causal-graph')} className="text-[11px] font-semibold text-nexora-cyan hover:underline">
              View Causal Graph →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {services.map((svc) => {
              const dotColor = svc.status === 'critical' ? '#EF4444' : svc.status === 'warning' ? '#F59E0B' : '#22C55E';
              return (
                <div
                  key={svc.id}
                  className="rounded-xl border border-nexora-border bg-white/[0.025] p-3 hover:border-nexora-indigo/40 transition"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: dotColor, boxShadow: `0 0 8px ${dotColor}` }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-nexora-text truncate">{svc.name}</div>
                        <div className="text-[10px] font-mono text-nexora-muted truncate">{svc.type}</div>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-nexora-cyan shrink-0">{svc.latency_ms}ms</span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-[10px] font-mono">
                      <span className="w-9 text-nexora-muted">{svc.metric_a_label}</span>
                      <ProgressBar value={svc.metric_a} color={svc.metric_a > 80 ? '#EF4444' : '#22D3EE'} height={4} className="flex-1" />
                      <span className="w-8 text-right text-nexora-text">{svc.metric_a}%</span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] font-mono">
                      <span className="w-9 text-nexora-muted">{svc.metric_b_label}</span>
                      <ProgressBar value={svc.metric_b} color={svc.metric_b > 82 ? '#EF4444' : '#8B5CF6'} height={4} className="flex-1" />
                      <span className="w-8 text-right text-nexora-text">{svc.metric_b}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </GlassCard>

        {/* Latest RCA Confidence Summary Card */}
        <GlassCard className="xl:col-span-5 p-5 flex flex-col justify-between border border-nexora-indigo/35">
          {latestRca ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-nexora-cyan">
                    <Sparkles className="h-3.5 w-3.5" /> Latest Root Cause Analysis
                  </span>
                  <SeverityBadge severity={latestRca.severity} compact />
                </div>
                <div className="flex items-center gap-4">
                  <ConfidenceMeter score={latestRca.confidence_score || 0} size={108} label="Verified" />
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[11px] text-nexora-cyan">{latestRca.id}</div>
                    <h3 className="font-display text-sm font-bold text-nexora-text leading-snug mt-0.5">
                      {latestRca.title}
                    </h3>
                    <p className="text-[11.5px] text-nexora-secondary mt-1.5 line-clamp-3 leading-relaxed">
                      {latestRca.root_cause_summary || latestRca.description}
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-nexora-border flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-mono text-nexora-muted">
                  Owner: <span className="text-nexora-cyan">{latestRca.assigned_agent}</span>
                </span>
                <button
                  onClick={() => {
                    setSelectedIncidentId(latestRca.id);
                    navigate('/rca');
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-nexora-indigo/25 border border-nexora-indigo/45 px-3.5 py-1.5 text-[11px] font-semibold text-nexora-text hover:bg-nexora-indigo/40 transition"
                >
                  Inspect Proof <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </>
          ) : (
            <div className="text-xs text-nexora-muted">No RCA records available.</div>
          )}
        </GlassCard>
      </div>

      {/* Row 5: Recent Incidents + Mini Agent Activity + R3 Incident Heatmap */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <GlassCard className="xl:col-span-5 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[12px] font-bold uppercase tracking-[0.14em] text-nexora-text">Recent Incidents</h3>
            <button onClick={() => navigate('/incidents')} className="text-[11px] font-semibold text-nexora-cyan hover:underline">
              View All →
            </button>
          </div>
          <div className="space-y-2">
            {incidents.slice(0, 4).map((inc) => (
              <div
                key={inc.id}
                onClick={() => {
                  setSelectedIncidentId(inc.id);
                  navigate('/rca');
                }}
                className="flex items-center justify-between gap-3 rounded-xl border border-nexora-border bg-white/[0.025] hover:border-nexora-cyan/35 p-2.5 cursor-pointer transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10.5px] font-bold text-nexora-cyan">{inc.id}</span>
                    <SeverityBadge severity={inc.severity} compact />
                  </div>
                  <div className="text-xs font-medium text-nexora-text truncate mt-1">{inc.title}</div>
                  <div className="text-[10px] text-nexora-muted mt-0.5">{inc.affected_component} · {timeAgo(inc.detected_at)}</div>
                </div>
                <StatusPill status={inc.status} pulse={inc.status === 'Investigating'} />
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard className="xl:col-span-4 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[12px] font-bold uppercase tracking-[0.14em] text-nexora-text">AI Agent Activity</h3>
            <button onClick={() => navigate('/agents')} className="text-[11px] font-semibold text-nexora-cyan hover:underline">
              Agent Center →
            </button>
          </div>
          <div className="space-y-2.5">
            {agents.slice(0, 5).map((a) => (
              <div key={a.id} className="flex items-center gap-2.5">
                <AgentAvatar agentId={a.id} color={a.color} status={a.status} size={34} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-nexora-text truncate">{a.name}</span>
                    <span className="text-[10px] font-mono text-nexora-muted">{Math.round(a.load_pct)}%</span>
                  </div>
                  <ProgressBar value={a.load_pct} color={a.color} height={3.5} className="mt-1" />
                </div>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* R3 GitHub-style Incident Activity Heatmap */}
        <GlassCard className="xl:col-span-3 p-4 flex flex-col justify-between">
          <div>
            <h3 className="text-[12px] font-bold uppercase tracking-[0.14em] text-nexora-text mb-1">
              Incident Heatmap
            </h3>
            <p className="text-[11px] text-nexora-muted mb-3">12-week anomaly density by day</p>
            <Heatmap data={overview?.heatmap || []} />
          </div>
          <div className="mt-3 flex items-center justify-between text-[10px] font-mono text-nexora-muted">
            <span>Less</span>
            <div className="flex gap-1">
              {['rgba(148,163,184,0.08)', 'rgba(239,68,68,0.28)', 'rgba(239,68,68,0.48)', 'rgba(239,68,68,0.72)', 'rgba(239,68,68,0.95)'].map((c) => (
                <span key={c} className="h-2.5 w-2.5 rounded-[2px]" style={{ backgroundColor: c }} />
              ))}
            </div>
            <span>More</span>
          </div>
        </GlassCard>
      </div>
    </motion.div>
  );
}
