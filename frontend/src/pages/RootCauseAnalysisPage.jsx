import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  Network,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { NexoraAPI } from '../api/client';
import { useNexora } from '../context/NexoraContext';
import { PageHeader } from '../components/layout/PageHeader';
import {
  ConfidenceMeter,
  ErrorState,
  GlassCard,
  ProgressBar,
  SeverityBadge,
  Skeleton,
  StatusPill,
} from '../components/ui/Primitives';
import { timeAgo } from '../utils/cn';

/** Root Cause Analysis Workspace — R6 (Critical Path panel) + R4 (Node Inspector pattern) + Hypothesis Tournament */
export default function RootCauseAnalysisPage() {
  const { selectedIncidentId, setSelectedIncidentId, openEvidenceById, overview } = useNexora();
  const navigate = useNavigate();

  const [rca, setRca] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [checkedSteps, setCheckedSteps] = useState({});
  const [selectedHyp, setSelectedHyp] = useState(null);

  const load = async (id) => {
    setLoading(true);
    setError(null);
    try {
      const data = await NexoraAPI.rca(id);
      setRca(data);
      const top = (data.hypotheses || []).find((h) => h.is_selected) || (data.hypotheses || [])[0];
      setSelectedHyp(top || null);
    } catch (err) {
      setError(err?.message || 'Unable to load RCA workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(selectedIncidentId || 'INC-1042');
  }, [selectedIncidentId]);

  const incList = overview?.recent_incidents || [];

  if (loading) return <div className="space-y-4"><Skeleton className="h-20" /><Skeleton className="h-96" /></div>;
  if (error || !rca) return <ErrorState message={error || 'Incident not found'} onRetry={() => load(selectedIncidentId)} />;

  const { incident, steps, evidence, hypotheses, verification, causal_graph } = rca;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <PageHeader
        eyebrow="RootLens AI · Verification Engine"
        title="Root Cause Analysis"
        subtitle="Trace every step from detection to verified conclusion — hypotheses, evidence, contradictions & confidence scoring"
        breadcrumb={`RCA / ${incident.id}`}
        actions={
          <div className="flex items-center gap-2">
            <select
              value={incident.id}
              onChange={(e) => setSelectedIncidentId(e.target.value)}
              className="rounded-full border border-nexora-border-strong bg-[#0A1024] px-3.5 py-1.5 text-xs font-mono text-nexora-cyan focus:outline-none"
            >
              {incList.map((i) => (
                <option key={i.id} value={i.id} className="bg-[#0A1024]">
                  {i.id} — {i.severity}
                </option>
              ))}
              {!incList.some((i) => i.id === incident.id) && (
                <option value={incident.id} className="bg-[#0A1024]">{incident.id}</option>
              )}
            </select>
            <button
              onClick={() => navigate('/causal-graph')}
              className="inline-flex items-center gap-1.5 rounded-full border border-nexora-cyan/40 bg-nexora-cyan/15 px-3.5 py-1.5 text-xs font-semibold text-nexora-cyan hover:bg-nexora-cyan/25 transition"
            >
              <Network className="h-3.5 w-3.5" /> Causal Graph
            </button>
          </div>
        }
      />

      {/* Horizontal 6-Step Investigation Flow */}
      <GlassCard className="p-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {steps.map((s, idx) => {
            const done = s.status === 'completed';
            const active = s.status === 'active';
            return (
              <div
                key={s.key}
                className={`rounded-xl border px-3 py-2.5 relative ${
                  done
                    ? 'border-nexora-healthy/40 bg-nexora-healthy/10'
                    : active
                    ? 'border-nexora-cyan/50 bg-nexora-cyan/10'
                    : 'border-nexora-border bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-nexora-muted">0{idx + 1}</span>
                  {done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-nexora-healthy" />
                  ) : (
                    <span className={`h-2 w-2 rounded-full ${active ? 'bg-nexora-cyan animate-pulse' : 'bg-nexora-idle'}`} />
                  )}
                </div>
                <div className="text-xs font-bold uppercase tracking-wider text-nexora-text mt-1">{s.label}</div>
                <div className="text-[10.5px] font-mono text-nexora-secondary truncate">{s.detail}</div>
              </div>
            );
          })}
        </div>
      </GlassCard>

      {/* Main 3-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Incident Summary & Critical Path Card (R6) */}
        <div className="xl:col-span-3 space-y-4">
          <GlassCard className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-nexora-cyan">{incident.id}</span>
              <SeverityBadge severity={incident.severity} compact />
            </div>
            <h3 className="font-display text-sm font-bold text-nexora-text leading-snug">{incident.title}</h3>
            <p className="text-xs text-nexora-secondary leading-relaxed">{incident.description}</p>
            <div className="pt-2 border-t border-nexora-border space-y-1.5 text-[11px]">
              <div className="flex justify-between"><span className="text-nexora-muted">Component</span><span className="font-mono text-nexora-text">{incident.affected_component}</span></div>
              <div className="flex justify-between"><span className="text-nexora-muted">Detected</span><span className="font-mono text-nexora-text">{timeAgo(incident.detected_at)}</span></div>
              <div className="flex justify-between"><span className="text-nexora-muted">Owner Agent</span><span className="font-mono text-nexora-cyan">{incident.assigned_agent}</span></div>
              <div className="flex justify-between"><span className="text-nexora-muted">Impacted Users</span><span className="font-mono text-nexora-critical">{(incident.impact_users || 0).toLocaleString()}</span></div>
            </div>
          </GlassCard>

          <GlassCard className="p-4 border border-nexora-critical/35 space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-nexora-critical flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" /> Critical Path Detected
            </div>
            <div className="space-y-1.5">
              {(causal_graph?.critical_path || []).map((node, i) => (
                <div key={node} className="flex items-center gap-2 text-xs">
                  <span className="h-5 w-5 rounded-full bg-nexora-critical/20 border border-nexora-critical/50 text-[10px] font-mono text-nexora-critical flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <span className="font-mono text-nexora-text truncate">{node}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>

        {/* Center: Hypothesis Tournament + Final Root Cause Card */}
        <div className="xl:col-span-6 space-y-4">
          {/* Final Verified Root Cause Card */}
          <GlassCard className="p-5 bg-nexora-hero border border-nexora-cyan/45 shadow-glow-cyan">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <ConfidenceMeter score={verification.confidence_score || incident.confidence_score} size={118} label={verification.status} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-nexora-cyan">
                    <Sparkles className="h-3.5 w-3.5" /> Unified Root Cause Verdict
                  </span>
                  <StatusPill status={verification.status} />
                </div>
                <p className="text-sm font-semibold text-nexora-text mt-2 leading-relaxed">
                  {incident.root_cause_summary || 'Insufficient verified evidence — investigation ongoing.'}
                </p>
                <p className="text-[11px] text-nexora-secondary mt-2 leading-relaxed">{verification.explanation}</p>
              </div>
            </div>
            {(incident.missing_evidence || []).length > 0 && (
              <div className="mt-4 rounded-xl border border-nexora-warning/35 bg-nexora-warning/10 p-3 text-[11px] text-nexora-warning">
                <span className="font-bold uppercase tracking-wider mr-1.5">Missing Evidence Flagged:</span>
                {incident.missing_evidence.join(' · ')}
              </div>
            )}
          </GlassCard>

          {/* Hypothesis Tournament */}
          <GlassCard className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[12px] font-bold uppercase tracking-[0.14em] text-nexora-text">
                  Hypothesis Tournament ({hypotheses.length})
                </h3>
                <p className="text-[11px] text-nexora-muted">Competing root-cause proposals ranked by supporting vs contradicting evidence</p>
              </div>
              <ShieldCheck className="h-4 w-4 text-nexora-cyan" />
            </div>

            <div className="space-y-3">
              {hypotheses.map((h) => {
                const isWinner = h.is_selected;
                const isSel = selectedHyp?.id === h.id;
                return (
                  <div
                    key={h.id}
                    onClick={() => setSelectedHyp(h)}
                    className={`rounded-xl border p-3.5 cursor-pointer transition ${
                      isWinner
                        ? 'border-nexora-healthy/50 bg-nexora-healthy/[0.06]'
                        : isSel
                        ? 'border-nexora-cyan/45 bg-white/[0.04]'
                        : 'border-nexora-border bg-white/[0.02] hover:border-nexora-indigo/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[10.5px] font-bold text-nexora-cyan">{h.id}</span>
                          <StatusPill status={h.verification_status} />
                          {isWinner && (
                            <span className="rounded-full bg-nexora-healthy/20 border border-nexora-healthy/40 px-2 py-0.5 text-[9.5px] font-bold text-nexora-healthy uppercase">
                              Leading Candidate
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-nexora-text mt-1">{h.title}</h4>
                      </div>
                      <span className="font-mono text-lg font-bold text-nexora-cyan shrink-0">{h.confidence}%</span>
                    </div>
                    <p className="text-xs text-nexora-secondary mt-1.5 leading-relaxed">{h.description}</p>
                    <div className="grid grid-cols-2 gap-3 mt-3">
                      <div>
                        <div className="flex justify-between text-[10px] font-mono mb-1">
                          <span className="text-nexora-healthy flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> Support</span>
                          <span className="text-nexora-text">{h.support_score}%</span>
                        </div>
                        <ProgressBar value={h.support_score} color="#22C55E" height={4} />
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] font-mono mb-1">
                          <span className="text-nexora-critical flex items-center gap-1"><XCircle className="h-3 w-3" /> Contradict</span>
                          <span className="text-nexora-text">{h.contradict_score}%</span>
                        </div>
                        <ProgressBar value={h.contradict_score} color="#EF4444" height={4} />
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-[10px] font-mono text-nexora-muted">
                      <span>Proposed by: <span className="text-nexora-cyan">{h.agent_id}</span></span>
                      <span>{(h.supporting_evidence_ids || []).length} supporting · {(h.contradicting_evidence_ids || []).length} refuting</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>

          {/* Recommended Next Steps Checklist */}
          <GlassCard className="p-4">
            <h3 className="text-[12px] font-bold uppercase tracking-[0.14em] text-nexora-text mb-3">
              Recommended Next Steps (Manual Review · Read-Only)
            </h3>
            <div className="space-y-2">
              {(incident.recommended_steps || []).map((step, i) => (
                <label
                  key={i}
                  className="flex items-start gap-2.5 rounded-lg border border-nexora-border bg-white/[0.02] p-2.5 cursor-pointer hover:border-nexora-cyan/35 transition"
                >
                  <input
                    type="checkbox"
                    checked={!!checkedSteps[i]}
                    onChange={() => setCheckedSteps((prev) => ({ ...prev, [i]: !prev[i] }))}
                    className="mt-0.5 accent-[#22D3EE]"
                  />
                  <span className={`text-xs leading-relaxed ${checkedSteps[i] ? 'line-through text-nexora-muted' : 'text-nexora-text'}`}>
                    {step}
                  </span>
                </label>
              ))}
            </div>
          </GlassCard>
        </div>

        {/* Right: R4 Node Inspector + Evidence Panel */}
        <div className="xl:col-span-3 space-y-4">
          {selectedHyp && (
            <GlassCard className="p-4 space-y-3 border border-nexora-border-strong">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-nexora-cyan">Node Inspector</span>
                <StatusPill status={selectedHyp.verification_status} />
              </div>
              <div className="rounded-lg border border-nexora-border bg-[#060b1b] p-3 space-y-1.5 text-[11px]">
                <div className="flex justify-between"><span className="text-nexora-muted">ID</span><span className="font-mono text-nexora-cyan">{selectedHyp.id}</span></div>
                <div className="flex justify-between"><span className="text-nexora-muted">Agent</span><span className="font-mono text-nexora-text">{selectedHyp.agent_id}</span></div>
                <div className="flex justify-between"><span className="text-nexora-muted">Confidence</span><span className="font-mono text-nexora-healthy">{selectedHyp.confidence}%</span></div>
              </div>
              <div className="text-xs text-nexora-secondary leading-relaxed">
                <span className="text-[10px] uppercase tracking-wider text-nexora-muted block mb-1">Verifier Reasoning</span>
                {selectedHyp.reasoning}
              </div>
            </GlassCard>
          )}

          <GlassCard className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-nexora-text">
                Evidence ({evidence.length})
              </h3>
              <FileSearch className="h-3.5 w-3.5 text-nexora-cyan" />
            </div>
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {evidence.map((e) => (
                <div
                  key={e.id}
                  onClick={() => openEvidenceById(e.id)}
                  className="rounded-lg border border-nexora-border bg-white/[0.02] hover:border-nexora-cyan/45 p-2.5 cursor-pointer transition text-xs"
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="font-mono text-[10px] text-nexora-cyan font-bold">{e.id}</span>
                    <span className="font-mono text-[9.5px] text-nexora-muted">{Math.round(e.relevance * 100)}%</span>
                  </div>
                  <div className="font-semibold text-nexora-text leading-snug">{e.title}</div>
                  <div className="text-[10px] font-mono text-nexora-muted mt-1 uppercase">{e.source_type} · {e.service}</div>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>
    </motion.div>
  );
}
