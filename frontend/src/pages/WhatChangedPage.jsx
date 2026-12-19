import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { GitBranch, AlertCircle } from 'lucide-react';
import { NexoraAPI } from '../api/client';
import { PageHeader } from '../components/layout/PageHeader';
import { EmptyState, GlassCard, SeverityBadge, Skeleton } from '../components/ui/Primitives';
import { formatDateTime } from '../utils/cn';

export default function WhatChangedPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    setLoading(true);
    NexoraAPI.changes({ change_type: filter })
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, [filter]);

  const changes = data?.changes || [];

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <PageHeader
        eyebrow="Change Correlation Engine"
        title="What Changed"
        subtitle="Vertical change timeline across code, configuration, API, schema & service deployments correlated against incident windows"
        breadcrumb="What Changed"
      />

      <div className="flex items-center gap-2 flex-wrap">
        {['all', 'code', 'config', 'api', 'schema', 'service'].map((t) => (
          <button
            key={t}
            onClick={() => setFilter(t)}
            className={`rounded-full px-3 py-1 text-[11px] font-mono uppercase border transition ${
              filter === t
                ? 'border-nexora-cyan/50 bg-nexora-cyan/15 text-nexora-cyan'
                : 'border-nexora-border text-nexora-muted hover:text-nexora-secondary'
            }`}
          >
            {t}
          </button>
        ))}
        <span className="ml-auto text-[10.5px] font-mono text-nexora-muted">{data?.source_note}</span>
      </div>

      {loading ? (
        <Skeleton className="h-72" />
      ) : !data?.history_available ? (
        <GlassCard>
          <EmptyState
            icon={AlertCircle}
            title="Change history unavailable"
            description="No recorded change events match this filter or the external VCS/config feed is disconnected."
          />
        </GlassCard>
      ) : (
        <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-gradient-to-b before:from-nexora-cyan/60 before:via-nexora-indigo/40 before:to-transparent">
          {changes.map((c) => {
            const linked = !!c.linked_incident_id;
            return (
              <div key={c.id} className="relative">
                <span
                  className={`absolute -left-6 top-4 h-3.5 w-3.5 rounded-full border-2 border-[#050816] ${
                    linked ? 'bg-nexora-critical shadow-glow-critical' : 'bg-nexora-cyan'
                  }`}
                />
                <GlassCard className={`p-4 ${linked ? 'border border-nexora-critical/40' : ''}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[11px] font-bold text-nexora-cyan">{c.id}</span>
                      <span className="rounded-full bg-nexora-indigo/20 border border-nexora-indigo/35 px-2 py-0.5 text-[10px] font-mono uppercase text-nexora-secondary">
                        {c.change_type}
                      </span>
                      <SeverityBadge severity={c.risk_level} compact />
                      {linked && (
                        <span className="rounded-full bg-nexora-critical/20 border border-nexora-critical/45 px-2 py-0.5 text-[10px] font-mono font-bold text-nexora-critical">
                          Linked: {c.linked_incident_id}
                        </span>
                      )}
                    </div>
                    <span className="text-[10.5px] font-mono text-nexora-muted">{formatDateTime(c.timestamp)}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <GitBranch className="h-4 w-4 text-nexora-cyan shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-nexora-text">{c.title}</h3>
                      <p className="text-xs text-nexora-secondary mt-1">{c.description}</p>
                      <div className="mt-2 flex flex-wrap gap-3 text-[10.5px] font-mono text-nexora-muted">
                        <span>Service: <span className="text-nexora-text">{c.service}</span></span>
                        <span>Author: <span className="text-nexora-text">{c.author}</span></span>
                        {c.version && <span>Version: <span className="text-nexora-cyan">{c.version}</span></span>}
                      </div>
                      {c.diff_summary && (
                        <pre className="mt-2.5 rounded-lg bg-[#040713] border border-nexora-border p-2.5 font-mono text-[11px] text-nexora-cyan/90 overflow-x-auto">
                          {c.diff_summary}
                        </pre>
                      )}
                    </div>
                  </div>
                </GlassCard>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
