import React, { useState } from 'react';
import { Copy, Check, Tag } from 'lucide-react';
import { useNexora } from '../../context/NexoraContext';
import { Drawer, ProgressBar, SeverityBadge } from './Primitives';
import { formatDateTime } from '../../utils/cn';

export function EvidenceDrawer() {
  const { evidenceDrawerItem, setEvidenceDrawerItem } = useNexora();
  const [copied, setCopied] = useState(false);

  const item = evidenceDrawerItem;

  const copyPayload = () => {
    if (!item) return;
    navigator.clipboard?.writeText(JSON.stringify(item.payload || item, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Drawer
      open={!!item}
      onClose={() => setEvidenceDrawerItem(null)}
      title={item ? `${item.id} · ${item.title}` : 'Evidence Inspector'}
      subtitle={item ? `${item.source_type?.toUpperCase()} · ${item.service || 'system'} · ${formatDateTime(item.timestamp)}` : ''}
      widthClass="max-w-lg"
    >
      {item && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SeverityBadge severity={item.severity || 'Info'} />
              <span className="rounded-full bg-white/[0.06] border border-nexora-border px-2.5 py-0.5 text-[10.5px] font-mono text-nexora-cyan uppercase">
                {item.source_type}
              </span>
            </div>
            <button
              onClick={copyPayload}
              className="inline-flex items-center gap-1 rounded-lg border border-nexora-border px-2.5 py-1 text-[11px] font-medium text-nexora-secondary hover:text-nexora-text hover:border-nexora-cyan/40 transition"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-nexora-healthy" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
          </div>

          <div className="glass-card rounded-xl p-3.5 space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-nexora-muted">Description</div>
            <p className="text-xs text-nexora-text/90 leading-relaxed">{item.description}</p>
          </div>

          <div className="glass-card rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="uppercase tracking-[0.12em] text-nexora-muted font-semibold">Relevance Score</span>
              <span className="font-mono font-bold text-nexora-cyan">{Math.round((item.relevance || 0) * 100)}%</span>
            </div>
            <ProgressBar value={(item.relevance || 0) * 100} color="#22D3EE" height={6} />
          </div>

          <div className="glass-card rounded-xl p-3.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-nexora-muted mb-2">Metadata</div>
            <dl className="grid grid-cols-2 gap-y-2 text-xs">
              <dt className="text-nexora-muted">Source Agent</dt>
              <dd className="font-mono text-nexora-cyan text-right">{item.agent_id || item.source}</dd>
              <dt className="text-nexora-muted">Incident</dt>
              <dd className="font-mono text-nexora-text text-right">{item.incident_id || 'Unlinked'}</dd>
              <dt className="text-nexora-muted">Service</dt>
              <dd className="font-mono text-nexora-text text-right">{item.service || 'system'}</dd>
            </dl>
          </div>

          {(item.tags || []).length > 0 && (
            <div className="flex items-center flex-wrap gap-1.5">
              <Tag className="h-3.5 w-3.5 text-nexora-muted" />
              {item.tags.map((t) => (
                <span key={t} className="rounded-full bg-nexora-indigo/15 border border-nexora-indigo/30 px-2.5 py-0.5 text-[10.5px] font-mono text-nexora-secondary">
                  {t}
                </span>
              ))}
            </div>
          )}

          <div className="glass-card rounded-xl p-3.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-nexora-muted mb-2">Raw Payload (Read-Only)</div>
            <pre className="rounded-lg bg-[#040713] border border-nexora-border p-3 font-mono text-[11px] text-nexora-cyan/90 overflow-x-auto max-h-60">
              {JSON.stringify(item.payload || {}, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </Drawer>
  );
}
