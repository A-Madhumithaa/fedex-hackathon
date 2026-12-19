import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, AlertTriangle } from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { NexoraAPI } from '../api/client';
import { PageHeader } from '../components/layout/PageHeader';
import { ChartCard, ChartTooltip, GlassCard, ProgressBar, ProgressRing, Skeleton } from '../components/ui/Primitives';

/** Predictive Early Warning — R1 (System Forecast + Ring Gauges) + R2 (smooth line + dashed forecast band) */
export default function PredictiveAlertsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeMetric, setActiveMetric] = useState('memory');

  useEffect(() => {
    NexoraAPI.predictions()
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton className="h-96" />;

  const alerts = data?.alerts || [];
  const series = data?.forecasts?.[activeMetric] || [];

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <PageHeader
        eyebrow="Predictive Early Warning Engine"
        title="Predictive Alerts & Forecasts"
        subtitle={data?.summary}
        breadcrumb="Predictive Alerts"
      />

      {/* Explicit Disclaimer Banner */}
      <div className="rounded-xl border border-nexora-warning/45 bg-nexora-warning/10 px-4 py-2.5 flex items-center gap-2.5 text-xs text-nexora-warning font-medium">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>{data?.disclaimer || 'PREDICTION – not a confirmed incident.'}</span>
      </div>

      {/* Forecast Chart + Ring Gauges */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <ChartCard
          className="xl:col-span-8"
          title={`Forecast Band · ${activeMetric.toUpperCase()}`}
          subtitle="Solid actual line + dashed linear projection with uncertainty shading"
          icon={TrendingUp}
          legend={[
            { label: 'Actual', color: '#22D3EE' },
            { label: 'Forecast (Dashed)', color: '#F59E0B' },
          ]}
          right={
            <div className="flex gap-1">
              {['memory', 'cpu', 'disk', 'api_latency_ms'].map((m) => (
                <button
                  key={m}
                  onClick={() => setActiveMetric(m)}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase transition ${
                    activeMetric === m ? 'bg-nexora-indigo/40 text-nexora-cyan' : 'text-nexora-muted hover:text-nexora-text'
                  }`}
                >
                  {m === 'api_latency_ms' ? 'Latency' : m}
                </button>
              ))}
            </div>
          }
        >
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={series} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="bandGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 4" stroke="rgba(148,163,184,0.08)" vertical={false} />
                <XAxis dataKey="label" stroke="#64709A" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis stroke="#64709A" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="band_high" name="Upper Band" stroke="none" fill="url(#bandGrad)" connectNulls />
                <Line type="monotone" dataKey="actual" name="Actual" stroke="#22D3EE" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="forecast" name="Forecast" stroke="#F59E0B" strokeWidth={2.3} strokeDasharray="6 4" dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <GlassCard className="xl:col-span-4 p-5 flex flex-col justify-between bg-nexora-hero border border-nexora-indigo/40">
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-nexora-cyan mb-2">
            Forecast Confidence Rings
          </div>
          <div className="grid grid-cols-2 gap-4 place-items-center py-2">
            {alerts.slice(0, 4).map((a) => (
              <ProgressRing
                key={a.id}
                value={a.confidence}
                size={96}
                stroke={8}
                color={a.risk === 'High' ? '#EF4444' : a.risk === 'Medium' ? '#F59E0B' : '#22D3EE'}
                showThreshold={false}
                label={a.metric.replace('_ms', '')}
                sublabel="Conf"
              />
            ))}
          </div>
          <div className="text-[10.5px] font-mono text-nexora-muted text-center">
            Method: OLS linear regression (20-interval window)
          </div>
        </GlassCard>
      </div>

      {/* Prediction Alert Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {alerts.map((a) => (
          <GlassCard key={a.id} hover onClick={() => setActiveMetric(a.metric)} className="p-4 space-y-2.5 border border-nexora-warning/30">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="rounded-full bg-nexora-warning/15 border border-nexora-warning/40 px-2.5 py-0.5 text-[9.5px] font-bold uppercase text-nexora-warning">
                {a.tag}
              </span>
              <span className="font-mono text-xs font-bold text-nexora-cyan">{a.confidence}% conf</span>
            </div>
            <h3 className="font-display text-base font-bold text-nexora-text">{a.title}</h3>
            <p className="text-xs text-nexora-secondary leading-relaxed">{a.explanation}</p>
            <div className="grid grid-cols-3 gap-2 pt-2 text-[11px] font-mono">
              <div className="rounded-lg bg-white/[0.03] p-2">
                <span className="text-[9.5px] text-nexora-muted block">Current</span>
                <span className="text-nexora-text font-bold">{a.current_value}{a.unit}</span>
              </div>
              <div className="rounded-lg bg-white/[0.03] p-2">
                <span className="text-[9.5px] text-nexora-muted block">Projected</span>
                <span className="text-nexora-warning font-bold">{a.projected_value}{a.unit}</span>
              </div>
              <div className="rounded-lg bg-white/[0.03] p-2">
                <span className="text-[9.5px] text-nexora-muted block">ETA</span>
                <span className="text-nexora-critical font-bold">{a.eta_minutes > 0 ? `~${a.eta_minutes}m` : 'Now'}</span>
              </div>
            </div>
            <ProgressBar value={a.confidence} color={a.risk === 'High' ? '#EF4444' : '#F59E0B'} height={4} />
          </GlassCard>
        ))}
      </div>
    </motion.div>
  );
}
