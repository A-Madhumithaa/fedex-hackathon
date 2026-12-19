import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, FileJson, FileText, Plus, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { NexoraAPI } from '../api/client';
import { useNexora } from '../context/NexoraContext';
import { PageHeader } from '../components/layout/PageHeader';
import { EmptyState, GlassCard, Skeleton } from '../components/ui/Primitives';
import { formatDateTime } from '../utils/cn';

export default function ReportsPage() {
  const { selectedIncidentId, overview } = useNexora();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [incChoice, setIncChoice] = useState(selectedIncidentId || 'INC-1042');
  const [preview, setPreview] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await NexoraAPI.reports();
      const list = res.reports || [];
      setReports(list);
      if (list.length > 0 && !preview) {
        NexoraAPI.report(list[0].id).then(setPreview).catch(() => {});
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const generate = async () => {
    setGenerating(true);
    try {
      const rep = await NexoraAPI.generateReport({ incident_id: incChoice, format: 'html' });
      toast.success(`Generated report ${rep.id} for ${incChoice}`);
      setPreview(rep);
      load();
    } catch (err) {
      toast.error(`Failed to generate report: ${err.message}`);
    } finally {
      setGenerating(false);
    }
  };

  const printPdf = () => {
    if (!preview?.content_html) return;
    const win = window.open('', '_blank', 'width=960,height=720');
    if (win) {
      win.document.write(preview.content_html);
      win.document.close();
      setTimeout(() => win.print(), 350);
    }
  };

  const incidents = overview?.recent_incidents || [{ id: 'INC-1042', severity: 'Critical' }, { id: 'INC-1041', severity: 'High' }];

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <PageHeader
        eyebrow="Executive Diagnostics"
        title="Diagnostic Reports"
        subtitle="Generate, preview, and download evidence-grounded reports in HTML, JSON, or printable PDF"
        breadcrumb="Reports"
        actions={
          <div className="flex items-center gap-2">
            <select
              value={incChoice}
              onChange={(e) => setIncChoice(e.target.value)}
              className="rounded-full border border-nexora-border-strong bg-[#0A1024] px-3 py-1.5 text-xs font-mono text-nexora-cyan"
            >
              {incidents.map((i) => (
                <option key={i.id} value={i.id} className="bg-[#0A1024]">{i.id}</option>
              ))}
            </select>
            <button
              onClick={generate}
              disabled={generating}
              className="inline-flex items-center gap-1.5 rounded-full bg-nexora-accent px-4 py-1.5 text-xs font-bold text-[#050816] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" /> {generating ? 'Generating...' : 'Generate Report'}
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Report List */}
        <div className="xl:col-span-4 space-y-2.5">
          {loading ? (
            <Skeleton className="h-64" />
          ) : reports.length === 0 ? (
            <GlassCard>
              <EmptyState
                icon={FileText}
                title="No reports yet"
                description="Click 'Generate Report' to compile an evidence-backed diagnostic report."
              />
            </GlassCard>
          ) : (
            reports.map((r) => (
              <GlassCard
                key={r.id}
                hover
                onClick={() => NexoraAPI.report(r.id).then(setPreview)}
                className={`p-3.5 space-y-1.5 ${preview?.id === r.id ? 'border border-nexora-cyan/55' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-nexora-cyan">{r.id}</span>
                  <span className="font-mono text-[10px] text-nexora-healthy">{r.confidence_score}% conf</span>
                </div>
                <div className="text-xs font-semibold text-nexora-text line-clamp-2">{r.title}</div>
                <div className="text-[10px] font-mono text-nexora-muted flex justify-between">
                  <span>{r.incident_id}</span>
                  <span>{formatDateTime(r.created_at)}</span>
                </div>
              </GlassCard>
            ))
          )}
        </div>

        {/* Preview Pane */}
        <GlassCard className="xl:col-span-8 p-4 flex flex-col min-h-[520px]">
          {preview ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-nexora-border">
                <div>
                  <div className="font-mono text-[11px] text-nexora-cyan">{preview.id} · {preview.incident_id}</div>
                  <h3 className="font-display text-sm font-bold text-nexora-text">{preview.title}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={NexoraAPI.reportDownloadUrl(preview.id, 'html')}
                    className="inline-flex items-center gap-1 rounded-full border border-nexora-border bg-white/[0.04] hover:border-nexora-cyan/50 px-3 py-1 text-[11px] font-semibold text-nexora-text"
                  >
                    <Download className="h-3 w-3" /> HTML
                  </a>
                  <a
                    href={NexoraAPI.reportDownloadUrl(preview.id, 'json')}
                    className="inline-flex items-center gap-1 rounded-full border border-nexora-border bg-white/[0.04] hover:border-nexora-cyan/50 px-3 py-1 text-[11px] font-semibold text-nexora-text"
                  >
                    <FileJson className="h-3 w-3" /> JSON
                  </a>
                  <button
                    onClick={printPdf}
                    className="inline-flex items-center gap-1 rounded-full bg-nexora-indigo/30 border border-nexora-indigo/50 px-3 py-1 text-[11px] font-semibold text-nexora-text hover:bg-nexora-indigo/45"
                  >
                    <Printer className="h-3 w-3" /> PDF / Print
                  </button>
                </div>
              </div>
              <iframe
                title="Report Preview"
                srcDoc={preview.content_html}
                className="w-full flex-1 min-h-[440px] rounded-xl border border-nexora-border bg-[#050816]"
              />
            </>
          ) : (
            <EmptyState
              icon={FileText}
              title="Select or generate a report"
              description="Preview full diagnostic reports directly here before exporting HTML, JSON, or printable PDF."
            />
          )}
        </GlassCard>
      </div>
    </motion.div>
  );
}
