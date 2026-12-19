import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, Cpu, HardDrive, MemoryStick, Network, Server } from 'lucide-react';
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
import { NexoraAPI } from '../api/client';
import { useNexora } from '../context/NexoraContext';
import { PageHeader } from '../components/layout/PageHeader';
import { ChartCard, ChartTooltip, GlassCard, ProgressBar, StatusPill } from '../components/ui/Primitives';
import { LogTerminal } from '../components/ui/LogTerminal';
import { formatTime } from '../utils/cn';

const REQ_COLORS = ['#22D3EE', '#6366F1', '#22C55E', '#F59E0B', '#EF4444'];

export default function LiveMonitoringPage() {
  const { overview, liveLogs } = useNexora();
  const [processes, setProcesses] = useState([]);

  useEffect(() => {
    const load = () => {
      NexoraAPI.processes()
        .then((r) => setProcesses(r.processes || []))
        .catch(() => {});
    };
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  const latest = overview?.latest || { cpu: 48, memory: 68, disk: 64, network_in: 112, network_out: 74, requests_per_sec: 1280, error_rate: 0.6 };
  const history = useMemo(
    () =>
      (overview?.metrics_history || []).slice(-28).map((m) => ({
        time: formatTime(m.timestamp).slice(0, 5),
        Ingress: m.network_in,
        Egress: m.network_out,
        CPU: m.cpu,
        Memory: m.memory,
        Latency: m.api_latency_ms,
      })),
    [overview]
  );

  const reqDist = useMemo(() => {
    const errPct = Math.max(1, Math.round((latest.error_rate || 0.8) * 10));
    return [
      { name: 'HTTP 200 OK', value: Math.max(600, Math.round((latest.requests_per_sec || 1200) * 0.82)) },
      { name: 'Cached Hit', value: Math.round((latest.requests_per_sec || 1200) * 0.11) },
      { name: 'HTTP 304', value: Math.round((latest.requests_per_sec || 1200) * 0.04) },
      { name: 'HTTP 4xx', value: Math.round((latest.requests_per_sec || 1200) * 0.02) },
      { name: 'HTTP 5xx', value: Math.max(4, errPct) },
    ];
  }, [latest]);

  const totalReq = reqDist.reduce((s, r) => s + r.value, 0);

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <PageHeader
        eyebrow="Real-Time Telemetry Stream"
        title="Live System Monitoring"
        subtitle={`Streaming via WebSocket · Collector source: ${latest.source || 'hybrid (psutil+sim)'} · Strictly Read-Only`}
        breadcrumb="Live Monitoring"
      />

      {/* R9: 4 Metric Cards with Dashed Colored Borders & Monospace Big Numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label: 'CPU Utilization', value: `${Number(latest.cpu || 0).toFixed(1)}%`, pct: latest.cpu, color: '#22D3EE', icon: Cpu, sub: '8 vCPU · load avg 1.84' },
          { label: 'Memory RSS', value: `${Number(latest.memory || 0).toFixed(1)}%`, pct: latest.memory, color: '#8B5CF6', icon: MemoryStick, sub: `${((latest.memory || 60) * 0.16).toFixed(1)} GB / 16.0 GB` },
          { label: 'Disk Storage', value: `${Number(latest.disk || 0).toFixed(1)}%`, pct: latest.disk, color: '#F97316', icon: HardDrive, sub: 'NVMe /dev/nvme0n1 · IO wait 2.4%' },
          { label: 'Network Flow', value: `${Math.round(latest.network_in || 0)} Mb/s`, pct: Math.min(100, (latest.network_in || 0) / 3), color: '#22C55E', icon: Network, sub: `Egress ${Math.round(latest.network_out || 0)} Mb/s` },
        ].map((card) => (
          <GlassCard key={card.label} dashedColor={card.color} className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-[0.15em] text-nexora-secondary">
                {card.label}
              </span>
              <card.icon className="h-4 w-4" style={{ color: card.color }} />
            </div>
            <div className="font-mono text-3xl font-bold tabular-nums" style={{ color: card.color }}>
              {card.value}
            </div>
            <ProgressBar value={card.pct} color={card.color} height={5} />
            <div className="text-[11px] font-mono text-nexora-muted">{card.sub}</div>
          </GlassCard>
        ))}
      </div>

      {/* R9: Traffic Overview Layered Area Chart + Request Distribution Donut */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <ChartCard
          className="xl:col-span-8"
          title="Traffic & Network Throughput"
          subtitle="Dual layered ingress vs egress Mbps"
          icon={Activity}
          legend={[
            { label: 'Ingress (Mbps)', color: '#22D3EE' },
            { label: 'Egress (Mbps)', color: '#8B5CF6' },
          ]}
        >
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="inGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22D3EE" stopOpacity={0.42} />
                    <stop offset="100%" stopColor="#22D3EE" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="outGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8B5CF6" stopOpacity={0.38} />
                    <stop offset="100%" stopColor="#8B5CF6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 4" stroke="rgba(148,163,184,0.08)" vertical={false} />
                <XAxis dataKey="time" stroke="#64709A" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis stroke="#64709A" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="Ingress" stroke="#22D3EE" strokeWidth={2.2} fill="url(#inGrad)" />
                <Area type="monotone" dataKey="Egress" stroke="#8B5CF6" strokeWidth={2.2} fill="url(#outGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          className="xl:col-span-4"
          title="Request Distribution"
          subtitle="Live HTTP status breakdown"
          icon={Server}
        >
          <div className="h-[180px] relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={reqDist} dataKey="value" nameKey="name" innerRadius={52} outerRadius={74} paddingAngle={3}>
                  {reqDist.map((r, i) => (
                    <Cell key={r.name} fill={REQ_COLORS[i % REQ_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="font-mono text-xl font-bold text-nexora-text">{totalReq}</span>
              <span className="text-[9.5px] uppercase tracking-wider text-nexora-muted">req/s</span>
            </div>
          </div>
          <div className="space-y-1.5 mt-2">
            {reqDist.map((r, i) => (
              <div key={r.name} className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1.5 text-nexora-secondary">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: REQ_COLORS[i % REQ_COLORS.length] }} />
                  {r.name}
                </span>
                <span className="font-mono font-bold text-nexora-text">{r.value}</span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Bottom Row: Process Table (Read-Only) + R7 Live Stream Terminal */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <GlassCard className="xl:col-span-5 p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-[12px] font-bold uppercase tracking-[0.12em] text-nexora-text">Running Processes</h3>
              <p className="text-[11px] text-nexora-muted">Read-only inspection (termination disabled)</p>
            </div>
            <StatusPill status="Read-Only" />
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider text-nexora-muted border-b border-nexora-border">
                  <th className="py-2 text-left">PID</th>
                  <th className="py-2 text-left">Process</th>
                  <th className="py-2 text-right">CPU</th>
                  <th className="py-2 text-right">MEM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {processes.slice(0, 9).map((p) => (
                  <tr key={p.pid} className="hover:bg-white/[0.03] transition">
                    <td className="py-2 font-mono text-nexora-muted">{p.pid}</td>
                    <td className="py-2 font-mono text-nexora-text truncate max-w-[140px]">{p.name}</td>
                    <td className="py-2 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-12 hidden sm:block">
                          <ProgressBar value={Math.min(100, p.cpu)} color="#22D3EE" height={3} />
                        </div>
                        <span className="font-mono text-nexora-cyan w-10">{p.cpu}%</span>
                      </div>
                    </td>
                    <td className="py-2 text-right font-mono text-nexora-violet">{p.memory}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>

        <div className="xl:col-span-7">
          <LogTerminal logs={liveLogs} maxHeight={340} title="Live System & Agent Log Terminal" />
        </div>
      </div>
    </motion.div>
  );
}
