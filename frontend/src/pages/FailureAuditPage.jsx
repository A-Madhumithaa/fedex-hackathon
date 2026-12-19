import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, RefreshCw, RotateCcw } from 'lucide-react';
import { NexoraAPI } from '../api/client';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard, SeverityBadge, Skeleton, StatusPill } from '../components/ui/Primitives';
import { formatDateTime } from '../utils/cn';

/** R4 Temporal Trace / Gantt Audit View (Find Next Error + Reset View) + R8 Filterable Audit Table */
export default function FailureAuditPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all');
  const [highlightIdx, setHighlightIdx] = useState(-1);

  const load = () => {
    setLoading(true);
    NexoraAPI.audit({ event_type: typeFilter })
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [typeFilter]);

  const events = data?.events || [];
  const runs = data?.runs || [];
  const summary = data?.summary || {};

  const findNextError = () => {
    const start = highlightIdx + 1;
    const found = events.findIndex((e, i) => i >= start && (e.severity === 'Error' || e.severity === 'Warning'));
    if (found >= 0) setHighlightIdx(found);
    else {
      const wrap = events.findIndex((e) => e.severity === 'Error' || e.severity === 'Warning');
      setHighlightIdx(wrap);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <PageHeader
        eyebrow="Resilience & Fault Tolerance"
        title="Failure Audit Trail"
        subtitle="Bounded retries, approved read-only fallbacks, timeouts, tool failures & missing-evidence records"
        breadcrumb="Failure Audit Trail"
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={findNextError}
              className="inline-flex items-center gap-1.5 rounded-full border border-nexora-critical/45 bg-nexora-critical/15 px-3 py-1.5 text-[11px] font-bold text-nexora-critical"
            >
              <AlertCircle className="h-3.5 w-3.5" /> Find Next Error
            </button>
            <button
              onClick={() => { setHighlightIdx(-1); setTypeFilter('all'); }}
              className="inline-flex items-center gap-1.5 rounded-full border border-nexora-border bg-white/[0.04] px-3 py-1.5 text-[11px] font-semibold text-nexora-secondary"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset View
            </button>
          </div>
        }
      />

      {/* Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {[
          { label: 'Total Records', val: summary.total || 0, color: '#22D3EE' },
          { label: 'Bounded Retries', val: summary.retries || 0, color: '#F59E0B' },
          { label: 'Fallbacks Activated', val: summary.fallbacks || 0, color: '#8B5CF6' },
          { label: 'Missing Evidence', val: summary.missing_evidence || 0, color: '#EF4444' },
        ].map((k) => (
          <GlassCard key={k.label} className="p-3.5">
            <div className="text-[10px] uppercase tracking-wider text-nexora-muted font-semibold">{k.label}</div>
            <div className="font-display text-2xl font-bold mt-1 tabular-nums" style={{ color: k.color }}>{k.val}</div>
          </GlassCard>
        ))}
      </div>

      {/* R4 Gantt / Execution Trace Bars */}
      <GlassCard className="p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-nexora-text">
            Agent Execution Trace (Gantt)
          </h3>
          <span className="text-[10px] font-mono text-nexora-muted">Purple = Workflow · Teal = Task · Amber = Retry/Fallback</span>
        </div>
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {runs.slice(0, 8).map((r, i) => {
            const width = Math.min(85, Math.max(12, (r.duration_ms || 400) / 22));
            const offset = Math.min(60, i * 6);
            const barColor = r.agent_id === 'supervisor' ? '#8B5CF6' : r.used_fallback || r.retries > 0 ? '#F59E0B' : '#22D3EE';
            return (
              <div key={r.id} className="flex items-center gap-3 text-[11px]">
                <span className="w-36 font-mono text-nexora-secondary truncate shrink-0">{r.agent_id}</span>
                <div className="flex-1 h-6 rounded bg-[#060b1b] relative overflow-hidden border border-white/[0.05]">
                  <div
                    className="absolute top-1 bottom-1 rounded flex items-center px-2 text-[9.5px] font-mono text-white font-semibold truncate"
                    style={{
                      left: `${offset}%`,
                      width: `${width}%`,
                      backgroundColor: `${barColor}55`,
                      border: `1px solid ${barColor}`,
                    }}
                  >
                    {r.duration_ms}ms {r.retries > 0 ? `(retry ${r.retries})` : ''}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </GlassCard>

      {/* Filter Bar */}
      <div className="flex items-center gap-2 flex-wrap">
        {['all', 'retry', 'fallback', 'agent_timeout', 'tool_failure', 'missing_evidence', 'health_check'].map((t) => (
          <button
            key={t}
            onClick={() => setTypeFilter(t)}
            className={`rounded-full px-2.5 py-1 text-[10.5px] font-mono border transition ${
              typeFilter === t
                ? 'border-nexora-cyan/50 bg-nexora-cyan/15 text-nexora-cyan'
                : 'border-nexora-border text-nexora-muted hover:text-nexora-secondary'
            }`}
          >
            {t}
          </button>
        ))}
        <button onClick={load} className="ml-auto text-xs text-nexora-cyan inline-flex items-center gap-1">
          <RefreshCw className="h-3 w-3" /> Reload
        </button>
      </div>

      {/* R8 Dense Audit Table */}
      {loading ? (
        <Skeleton className="h-64" />
      ) : (
        <GlassCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#070d1f] text-[10px] font-bold uppercase tracking-wider text-nexora-muted border-b border-nexora-border">
                <tr>
                  <th className="py-2.5 px-3 text-left">Time</th>
                  <th className="py-2.5 px-3 text-left">Type</th>
                  <th className="py-2.5 px-3 text-left">Severity</th>
                  <th className="py-2.5 px-3 text-left">Agent / Component</th>
                  <th className="py-2.5 px-3 text-left">Details</th>
                  <th className="py-2.5 px-3 text-center">Retries</th>
                  <th className="py-2.5 px-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {events.map((e, idx) => (
                  <tr
                    key={e.id}
                    className={`transition ${idx === highlightIdx ? 'bg-nexora-critical/20' : 'hover:bg-white/[0.03]'}`}
                  >
                    <td className="py-2.5 px-3 font-mono text-nexora-muted whitespace-nowrap">{formatDateTime(e.timestamp)}</td>
                    <td className="py-2.5 px-3 font-mono text-nexora-cyan">{e.event_type}</td>
                    <td className="py-2.5 px-3"><SeverityBadge severity={e.severity} compact /></td>
                    <td className="py-2.5 px-3 font-mono text-nexora-text">{e.agent_id || e.component}</td>
                    <td className="py-2.5 px-3 text-nexora-secondary max-w-md">
                      <div>{e.message}</div>
                      {e.fallback_used && e.fallback_detail && (
                        <div className="text-[10px] font-mono text-nexora-violet mt-0.5">Fallback: {e.fallback_detail}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono text-nexora-text">{e.retries}</td>
                    <td className="py-2.5 px-3"><StatusPill status={e.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}
    </motion.div>
  );
}
