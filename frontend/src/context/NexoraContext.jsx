import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { NexoraAPI, createTelemetrySocket } from '../api/client';

const NexoraContext = createContext(null);

export function NexoraProvider({ children }) {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [wsStatus, setWsStatus] = useState('connecting');
  const [offline, setOffline] = useState(false);
  const [liveLogs, setLiveLogs] = useState([]);
  const [simulation, setSimulation] = useState({ running: false, stage: 'idle', incident_id: null });
  const [selectedIncidentId, setSelectedIncidentId] = useState('INC-1042');
  const [commandOpen, setCommandOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [environment, setEnvironment] = useState('prod-us-east-1');
  const [density, setDensity] = useState('comfortable');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [evidenceDrawerItem, setEvidenceDrawerItem] = useState(null);
  const lastMetricTs = useRef(0);

  const refreshOverview = useCallback(async () => {
    try {
      const data = await NexoraAPI.overview();
      setOverview(data);
      setLiveLogs(data.recent_logs || []);
      setEnvironment(data.environment || 'prod-us-east-1');
      setOffline(false);
      setError(null);
    } catch (err) {
      setError(err?.message || 'Unable to reach NEXORA AI backend.');
      setOffline(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshOverview();
    NexoraAPI.settings()
      .then((s) => {
        if (s?.ui?.density) setDensity(s.ui.density);
        if (typeof s?.ui?.reduced_motion === 'boolean') setReducedMotion(s.ui.reduced_motion);
      })
      .catch(() => {});
  }, [refreshOverview]);

  useEffect(() => {
    document.body.classList.toggle('density-compact', density === 'compact');
    document.body.classList.toggle('reduced-motion', reducedMotion);
  }, [density, reducedMotion]);

  useEffect(() => {
    const cleanup = createTelemetrySocket(
      (msg) => {
        if (msg.type === 'telemetry' && msg.metric) {
          // Throttle state updates to ~1Hz
          const now = Date.now();
          if (now - lastMetricTs.current < 900) return;
          lastMetricTs.current = now;
          setOffline(false);
          setSimulation(msg.simulation || { running: false, stage: 'idle' });
          setOverview((prev) => {
            if (!prev) return prev;
            const history = [...(prev.metrics_history || []).slice(-39), msg.metric];
            const activeAgents = (msg.agents || prev.agents || []).filter(
              (a) => a.status === 'Active' || a.status === 'Investigating'
            ).length;
            return {
              ...prev,
              latest: msg.metric,
              metrics_history: history,
              anomalies: msg.anomalies || [],
              kpis: {
                ...prev.kpis,
                health_score: msg.metric.health_score,
                cpu: msg.metric.cpu,
                memory: msg.metric.memory,
                disk: msg.metric.disk,
                network_in: msg.metric.network_in,
                network_out: msg.metric.network_out,
                active_incidents: msg.active_incidents ?? prev.kpis.active_incidents,
                active_agents: activeAgents,
              },
              agents: msg.agents
                ? prev.agents.map((a) => {
                    const updated = msg.agents.find((u) => u.id === a.id);
                    return updated ? { ...a, ...updated } : a;
                  })
                : prev.agents,
            };
          });
        } else if (msg.type === 'log' && msg.log) {
          setLiveLogs((prev) => [msg.log, ...prev].slice(0, 100));
        } else if (msg.type === 'simulation_event') {
          setSimulation({
            running: !['completed', 'failed'].includes(msg.stage),
            stage: msg.stage,
            incident_id: msg.incident_id,
          });
          if (msg.stage === 'detected') {
            toast.error(`DEMO: ${msg.message}`);
            setSelectedIncidentId(msg.incident_id);
          } else if (msg.stage === 'completed') {
            toast.success(msg.message);
            refreshOverview();
          } else if (msg.stage === 'failed') {
            toast.error(`Simulation failed: ${msg.message}`);
          } else {
            toast.info(msg.message);
          }
        }
      },
      (status) => setWsStatus(status)
    );
    return cleanup;
  }, [refreshOverview]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
      if (e.key === 'Escape') {
        setEvidenceDrawerItem(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const triggerSimulation = useCallback(
    async (scenario = 'memory_leak_cascade') => {
      try {
        const res = await NexoraAPI.simulate(scenario, 1.2);
        if (res.started) {
          toast.loading(`Launching demo scenario: ${res.title}`, { duration: 2500 });
          setSimulation({ running: true, stage: 'detecting', incident_id: res.incident_id });
          setSelectedIncidentId(res.incident_id);
        } else {
          toast.warning(res.message || 'Simulation already active.');
        }
      } catch (err) {
        toast.error(`Failed to start simulation: ${err.message}`);
      }
    },
    []
  );

  const openEvidenceById = useCallback(async (evId) => {
    try {
      const res = await NexoraAPI.evidence({});
      const found = (res.evidence || []).find((e) => e.id === evId);
      if (found) setEvidenceDrawerItem(found);
      else toast.info(`Evidence ${evId} not found in current ledger.`);
    } catch {
      toast.error('Failed to load evidence details.');
    }
  }, []);

  return (
    <NexoraContext.Provider
      value={{
        overview,
        loading,
        error,
        wsStatus,
        offline,
        liveLogs,
        simulation,
        selectedIncidentId,
        setSelectedIncidentId,
        commandOpen,
        setCommandOpen,
        askOpen,
        setAskOpen,
        sidebarCollapsed,
        setSidebarCollapsed,
        mobileMenuOpen,
        setMobileMenuOpen,
        environment,
        setEnvironment,
        density,
        setDensity,
        reducedMotion,
        setReducedMotion,
        evidenceDrawerItem,
        setEvidenceDrawerItem,
        openEvidenceById,
        refreshOverview,
        triggerSimulation,
      }}
    >
      {children}
    </NexoraContext.Provider>
  );
}

export function useNexora() {
  const ctx = useContext(NexoraContext);
  if (!ctx) throw new Error('useNexora must be used inside NexoraProvider');
  return ctx;
}
