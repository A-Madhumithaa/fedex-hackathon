import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, Save, Send, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { NexoraAPI } from '../api/client';
import { useNexora } from '../context/NexoraContext';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard, Skeleton } from '../components/ui/Primitives';

export default function SettingsPage() {
  const { density, setDensity, reducedMotion, setReducedMotion } = useNexora();
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [ingestForm, setIngestForm] = useState({
    source: 'external-probe',
    signal_type: 'event',
    severity: 'Warning',
    service: 'api-gateway',
    message: 'Latency probe recorded 412ms spike in us-east-1',
  });

  useEffect(() => {
    NexoraAPI.settings()
      .then((res) => setSettings(res))
      .catch(() => {});
  }, []);

  if (!settings) return <Skeleton className="h-96" />;

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        ...settings,
        ui: { ...settings.ui, density, reduced_motion: reducedMotion },
      };
      const updated = await NexoraAPI.updateSettings(payload);
      setSettings(updated);
      toast.success('Settings persisted to SQLite.');
    } catch {
      toast.error('Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const testIngest = async (e) => {
    e.preventDefault();
    try {
      const res = await NexoraAPI.ingest(ingestForm);
      toast.success(`Signal #${res.id} validated & ingested!`);
    } catch (err) {
      toast.error(`Ingestion failed: ${err.message}`);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <PageHeader
        eyebrow="Platform Configuration"
        title="Settings & Security"
        subtitle="Configure anomaly thresholds, bounded retry limits, LLM provider interface, accessibility & API signal ingestion"
        breadcrumb="Settings"
        actions={
          <button
            onClick={save}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-full bg-nexora-accent px-4 py-1.5 text-xs font-bold text-[#050816]"
          >
            <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        }
      />

      {/* Read-Only Security Guarantee */}
      <GlassCard className="p-4 border border-nexora-healthy/40 bg-nexora-healthy/[0.06] flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-nexora-healthy/20 flex items-center justify-center text-nexora-healthy shrink-0">
          <Lock className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-nexora-healthy flex items-center gap-2">
            Read-Only Security Policy (Locked Enabled)
            <ShieldCheck className="h-4 w-4" />
          </h3>
          <p className="text-xs text-nexora-secondary mt-1 leading-relaxed">
            NEXORA AI is strictly constrained to passive telemetry collection, log analysis, and diagnostic reasoning. It never terminates processes, restarts services, modifies files, runs arbitrary shell commands/SQL, or executes automated remediation.
          </p>
        </div>
      </GlassCard>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Anomaly Threshold Sliders */}
        <GlassCard className="p-5 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-nexora-text">Anomaly Detection Thresholds</h3>
          {[
            ['cpu_warning', 'CPU Warning (%)', 50, 90],
            ['cpu_critical', 'CPU Critical (%)', 70, 98],
            ['memory_warning', 'Memory Warning (%)', 50, 90],
            ['memory_critical', 'Memory Critical (%)', 75, 98],
            ['disk_warning', 'Disk Warning (%)', 60, 92],
          ].map(([key, label, min, max]) => (
            <div key={key} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-nexora-secondary">{label}</span>
                <span className="font-mono text-nexora-cyan font-bold">{settings.thresholds[key]}</span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                value={settings.thresholds[key]}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    thresholds: { ...settings.thresholds, [key]: Number(e.target.value) },
                  })
                }
                className="w-full accent-[#22D3EE]"
              />
            </div>
          ))}
        </GlassCard>

        {/* UI, Telemetry & Provider-Independent LLM Config */}
        <div className="space-y-4">
          <GlassCard className="p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-nexora-text">Telemetry & LLM Provider</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-nexora-muted block mb-1">Telemetry Mode</label>
                <select
                  value={settings.telemetry_mode}
                  onChange={(e) => setSettings({ ...settings, telemetry_mode: e.target.value })}
                  className="w-full rounded-lg border border-nexora-border bg-[#060b1b] px-3 py-2 text-nexora-text"
                >
                  <option value="hybrid">Hybrid (psutil + simulated)</option>
                  <option value="simulated">Simulated Demo Telemetry</option>
                  <option value="psutil">Host psutil Only</option>
                </select>
              </div>
              <div>
                <label className="text-nexora-muted block mb-1">LLM Provider Interface</label>
                <select
                  value={settings.llm.provider}
                  onChange={(e) => setSettings({ ...settings, llm: { ...settings.llm, provider: e.target.value } })}
                  className="w-full rounded-lg border border-nexora-border bg-[#060b1b] px-3 py-2 text-nexora-text"
                >
                  <option value="local-grounded">Local Grounded Rules (Demo)</option>
                  <option value="openai">OpenAI Compatible (External)</option>
                  <option value="anthropic">Anthropic (External)</option>
                  <option value="gemini">Google Gemini (External)</option>
                  <option value="ollama">Ollama (Local Model)</option>
                </select>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-nexora-border text-xs">
              <span className="text-nexora-secondary">Max Bounded Retries (Hard cap: 3)</span>
              <input
                type="number"
                min={0}
                max={3}
                value={settings.fault_tolerance.max_retries}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    fault_tolerance: { ...settings.fault_tolerance, max_retries: Math.min(3, Math.max(0, Number(e.target.value))) },
                  })
                }
                className="w-16 rounded-lg border border-nexora-border bg-[#060b1b] px-2 py-1 font-mono text-center text-nexora-cyan"
              />
            </div>
          </GlassCard>

          <GlassCard className="p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-nexora-text">Display & Accessibility</h3>
            <div className="flex items-center justify-between text-xs">
              <span className="text-nexora-secondary">Layout Density</span>
              <div className="flex gap-1">
                {['comfortable', 'compact'].map((d) => (
                  <button
                    key={d}
                    onClick={() => setDensity(d)}
                    className={`rounded-lg px-3 py-1 capitalize border text-[11px] ${
                      density === d ? 'border-nexora-cyan bg-nexora-cyan/15 text-nexora-cyan' : 'border-nexora-border text-nexora-muted'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-nexora-secondary">Reduced Motion</span>
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.checked)}
                className="accent-[#22D3EE] h-4 w-4"
              />
            </label>
          </GlassCard>
        </div>
      </div>

      {/* Signal Ingestion API Tester (Module 2) */}
      <GlassCard className="p-5">
        <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-nexora-text mb-3">
          Test Signal Ingestion API (`POST /api/ingest`)
        </h3>
        <form onSubmit={testIngest} className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
          <input
            value={ingestForm.source}
            onChange={(e) => setIngestForm({ ...ingestForm, source: e.target.value })}
            placeholder="Source"
            className="md:col-span-2 rounded-lg border border-nexora-border bg-[#060b1b] px-3 py-2 text-nexora-text"
          />
          <select
            value={ingestForm.severity}
            onChange={(e) => setIngestForm({ ...ingestForm, severity: e.target.value })}
            className="md:col-span-2 rounded-lg border border-nexora-border bg-[#060b1b] px-3 py-2 text-nexora-text"
          >
            <option>Info</option>
            <option>Warning</option>
            <option>High</option>
            <option>Critical</option>
          </select>
          <input
            value={ingestForm.service}
            onChange={(e) => setIngestForm({ ...ingestForm, service: e.target.value })}
            placeholder="Service"
            className="md:col-span-2 rounded-lg border border-nexora-border bg-[#060b1b] px-3 py-2 text-nexora-text"
          />
          <input
            value={ingestForm.message}
            onChange={(e) => setIngestForm({ ...ingestForm, message: e.target.value })}
            placeholder="Signal message..."
            className="md:col-span-4 rounded-lg border border-nexora-border bg-[#060b1b] px-3 py-2 text-nexora-text"
          />
          <button
            type="submit"
            className="md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-nexora-indigo/30 border border-nexora-indigo/50 px-3 py-2 font-semibold text-nexora-text hover:bg-nexora-indigo/45"
          >
            <Send className="h-3.5 w-3.5" /> Ingest
          </button>
        </form>
      </GlassCard>
    </motion.div>
  );
}
