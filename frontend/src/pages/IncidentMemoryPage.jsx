import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { History, Search } from 'lucide-react';
import { NexoraAPI } from '../api/client';
import { useNexora } from '../context/NexoraContext';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard, ProgressBar, SeverityBadge, Skeleton } from '../components/ui/Primitives';

export default function IncidentMemoryPage() {
  const { selectedIncidentId, setSelectedIncidentId } = useNexora();
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    NexoraAPI.memory(selectedIncidentId || 'INC-1042', search)
      .then((res) => {
        setData(res);
        setSelectedMatch((res.matches || [])[0] || null);
      })
      .finally(() => setLoading(false));
  }, [selectedIncidentId, search]);

  const target = data?.target;
  const matches = data?.matches || [];

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <PageHeader
        eyebrow="Historical Pattern Matching"
        title="Incident Memory"
        subtitle="Compare the current incident against past verified root causes to surface recurring failure patterns"
        breadcrumb="Incident Memory"
        actions={
          <select
            value={selectedIncidentId || 'INC-1042'}
            onChange={(e) => setSelectedIncidentId(e.target.value)}
            className="rounded-full border border-nexora-border-strong bg-[#0A1024] px-3.5 py-1.5 text-xs font-mono text-nexora-cyan"
          >
            <option value="INC-1042" className="bg-[#0A1024]">Compare: INC-1042</option>
            <option value="INC-1041" className="bg-[#0A1024]">Compare: INC-1041</option>
          </select>
        }
      />

      <GlassCard className="p-3">
        <div className="relative max-w-md">
          <Search className="h-3.5 w-3.5 text-nexora-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search historical root causes, tags, categories..."
            className="w-full rounded-lg border border-nexora-border bg-[#060b1b] pl-8 pr-3 py-1.5 text-xs text-nexora-text placeholder:text-nexora-muted focus:outline-none focus:border-nexora-cyan/50"
          />
        </div>
      </GlassCard>

      {loading ? (
        <Skeleton className="h-80" />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Matches List */}
          <div className="xl:col-span-5 space-y-3">
            {matches.map((m) => (
              <GlassCard
                key={m.id}
                hover
                onClick={() => setSelectedMatch(m)}
                className={`p-4 ${selectedMatch?.id === m.id ? 'border border-nexora-cyan/55' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-nexora-cyan">{m.id}</span>
                      <SeverityBadge severity={m.severity} compact />
                    </div>
                    <h4 className="text-sm font-bold text-nexora-text mt-1">{m.title}</h4>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-display text-lg font-bold text-nexora-healthy tabular-nums">{m.similarity_pct}%</div>
                    <div className="text-[9px] uppercase tracking-wider text-nexora-muted">Match</div>
                  </div>
                </div>
                <ProgressBar value={m.similarity_pct} color="#22C55E" height={4} className="mt-2.5" />
                {(m.shared_tags || []).length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.shared_tags.map((t) => (
                      <span key={t} className="rounded-full bg-nexora-healthy/15 border border-nexora-healthy/35 px-2 py-0.5 text-[10px] font-mono text-nexora-healthy">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </GlassCard>
            ))}
          </div>

          {/* Side-by-Side Comparison View */}
          <GlassCard className="xl:col-span-7 p-5">
            <div className="flex items-center gap-2 mb-4">
              <History className="h-4 w-4 text-nexora-cyan" />
              <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-nexora-text">
                Side-by-Side Pattern Comparison
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { label: 'Current Incident', item: target, accent: '#22D3EE' },
                { label: `Historical Match (${selectedMatch?.similarity_pct || 0}%)`, item: selectedMatch, accent: '#22C55E' },
              ].map(({ label, item, accent }) => (
                <div key={label} className="rounded-xl border border-nexora-border bg-[#060b1b] p-4 space-y-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color: accent }}>{label}</div>
                  {item ? (
                    <>
                      <div className="font-mono text-xs font-bold text-nexora-text">{item.id} · {item.category}</div>
                      <h4 className="text-sm font-bold text-nexora-text">{item.title}</h4>
                      <p className="text-xs text-nexora-secondary leading-relaxed">
                        {item.root_cause_summary || item.description}
                      </p>
                      <div className="pt-2 border-t border-nexora-border text-[11px] space-y-1">
                        <div className="flex justify-between"><span className="text-nexora-muted">Component</span><span className="font-mono text-nexora-text">{item.affected_component}</span></div>
                        <div className="flex justify-between"><span className="text-nexora-muted">Confidence</span><span className="font-mono" style={{ color: accent }}>{item.confidence_score}%</span></div>
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-nexora-muted py-6">Select a historical match to compare.</div>
                  )}
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      )}
    </motion.div>
  );
}
