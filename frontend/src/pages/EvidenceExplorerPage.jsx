import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Layers, List, Search } from 'lucide-react';
import { NexoraAPI } from '../api/client';
import { useNexora } from '../context/NexoraContext';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard, ProgressBar, SeverityBadge, Skeleton, Tabs } from '../components/ui/Primitives';
import { formatDateTime, severityColor } from '../utils/cn';

const LANES = ['metric', 'change', 'log', 'event', 'api', 'pipeline', 'db'];

/** Evidence Explorer — R5 (swim-lanes by source) + R4 (inspector) + R8 (table view) */
export default function EvidenceExplorerPage() {
  const { setEvidenceDrawerItem } = useNexora();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('lanes');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    setLoading(true);
    NexoraAPI.evidence()
      .then((res) => setItems(res.evidence || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return items.filter((e) => {
      if (sourceFilter !== 'all' && e.source_type !== sourceFilter) return false;
      if (search) {
        const hay = `${e.id} ${e.title} ${e.description} ${e.service} ${e.source}`.toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [items, sourceFilter, search]);

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <PageHeader
        eyebrow="Immutable Evidence Ledger"
        title="Evidence Explorer"
        subtitle="Filterable cross-source evidence collected by specialist agents — click any record to inspect raw JSON payload"
        breadcrumb="Evidence Explorer"
        actions={
          <Tabs
            active={view}
            onChange={setView}
            tabs={[
              { key: 'lanes', label: 'Swim-Lanes', icon: Layers },
              { key: 'table', label: 'Table View', icon: List },
            ]}
          />
        }
      />

      <GlassCard className="p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="h-3.5 w-3.5 text-nexora-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search evidence ID, title, service..."
            className="w-full rounded-lg border border-nexora-border bg-[#060b1b] pl-8 pr-3 py-1.5 text-xs text-nexora-text placeholder:text-nexora-muted focus:outline-none focus:border-nexora-cyan/50"
          />
        </div>
        {['all', ...LANES].map((l) => (
          <button
            key={l}
            onClick={() => setSourceFilter(l)}
            className={`rounded-full px-2.5 py-1 text-[10.5px] font-mono uppercase border transition ${
              sourceFilter === l
                ? 'border-nexora-cyan/50 bg-nexora-cyan/15 text-nexora-cyan'
                : 'border-nexora-border text-nexora-muted hover:text-nexora-secondary'
            }`}
          >
            {l}
          </button>
        ))}
      </GlassCard>

      {loading ? (
        <Skeleton className="h-80" />
      ) : view === 'lanes' ? (
        <div className="space-y-3">
          {LANES.map((lane) => {
            const laneItems = filtered.filter((e) => e.source_type === lane);
            if (sourceFilter !== 'all' && sourceFilter !== lane) return null;
            if (laneItems.length === 0) return null;
            return (
              <GlassCard key={lane} className="p-3.5">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-nexora-cyan">
                    {lane} stream
                  </span>
                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-mono text-nexora-muted">
                    {laneItems.length} record(s)
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {laneItems.map((e) => (
                    <div
                      key={e.id}
                      onClick={() => setEvidenceDrawerItem(e)}
                      className="rounded-xl border border-nexora-border bg-[#060b1b]/80 hover:border-nexora-cyan/50 p-3 cursor-pointer transition"
                      style={{ borderLeft: `3px solid ${severityColor(e.severity)}` }}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-mono text-[10.5px] font-bold text-nexora-cyan">{e.id}</span>
                        <SeverityBadge severity={e.severity} compact />
                      </div>
                      <div className="text-xs font-semibold text-nexora-text">{e.title}</div>
                      <p className="text-[11px] text-nexora-secondary mt-1 line-clamp-2">{e.description}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <ProgressBar value={(e.relevance || 0) * 100} color="#22D3EE" height={3} className="flex-1" />
                        <span className="font-mono text-[10px] text-nexora-muted">{Math.round(e.relevance * 100)}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </GlassCard>
            );
          })}
        </div>
      ) : (
        <GlassCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#070d1f] text-[10px] font-bold uppercase tracking-wider text-nexora-muted border-b border-nexora-border">
                <tr>
                  <th className="py-2.5 px-3 text-left">ID</th>
                  <th className="py-2.5 px-3 text-left">Source</th>
                  <th className="py-2.5 px-3 text-left">Title</th>
                  <th className="py-2.5 px-3 text-left">Service</th>
                  <th className="py-2.5 px-3 text-left">Severity</th>
                  <th className="py-2.5 px-3 text-right">Relevance</th>
                  <th className="py-2.5 px-3 text-right">Captured</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filtered.map((e) => (
                  <tr
                    key={e.id}
                    onClick={() => setEvidenceDrawerItem(e)}
                    className="hover:bg-nexora-indigo/10 cursor-pointer transition"
                  >
                    <td className="py-2.5 px-3 font-mono font-bold text-nexora-cyan">{e.id}</td>
                    <td className="py-2.5 px-3 font-mono uppercase text-[10.5px] text-nexora-secondary">{e.source_type}</td>
                    <td className="py-2.5 px-3 font-semibold text-nexora-text">{e.title}</td>
                    <td className="py-2.5 px-3 font-mono text-nexora-muted">{e.service}</td>
                    <td className="py-2.5 px-3"><SeverityBadge severity={e.severity} compact /></td>
                    <td className="py-2.5 px-3 text-right font-mono text-nexora-cyan">{Math.round(e.relevance * 100)}%</td>
                    <td className="py-2.5 px-3 text-right font-mono text-nexora-muted whitespace-nowrap">{formatDateTime(e.timestamp)}</td>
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
