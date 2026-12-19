import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
} from '@xyflow/react';
import {
  AlertTriangle,
  ArrowRight,
  Cpu,
  Database,
  GitBranch,
  Layers,
  Server,
  Workflow,
  Zap,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import { NexoraAPI } from '../api/client';
import { useNexora } from '../context/NexoraContext';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard, ProgressBar, SeverityBadge, StatusPill } from '../components/ui/Primitives';

const KIND_ICON = {
  change: GitBranch,
  service: Server,
  resource: Cpu,
  api: Zap,
  pipeline: Workflow,
  db: Database,
  incident: AlertTriangle,
};

function NexoraGraphNode({ data }) {
  const Icon = KIND_ICON[data.kind] || Layers;
  const isCrit = data.status === 'critical';
  const isWarn = data.status === 'warning';
  const border = isCrit ? '#EF4444' : isWarn ? '#F59E0B' : '#22C55E';

  return (
    <div
      className="rounded-xl px-3.5 py-2.5 min-w-[185px] bg-[#0A1024]/95 backdrop-blur-md transition"
      style={{
        border: `1.5px solid ${border}${isCrit ? 'CC' : '77'}`,
        boxShadow: isCrit ? '0 0 22px rgba(239,68,68,0.35)' : isWarn ? '0 0 14px rgba(245,158,11,0.22)' : '0 6px 18px rgba(0,0,0,0.45)',
      }}
    >
      <Handle type="target" position={Position.Left} style={{ background: border, width: 7, height: 7 }} />
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${border}22`, color: border }}
          >
            <Icon className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-nexora-text truncate">{data.label}</div>
            <div className="text-[9.5px] font-mono text-nexora-muted truncate">{data.subtype}</div>
          </div>
        </div>
        {isCrit && (
          <span className="h-4 w-4 rounded-full bg-nexora-critical text-[9px] font-bold text-white flex items-center justify-center shrink-0">
            !
          </span>
        )}
      </div>
      <div className="mt-2 pt-1.5 border-t border-white/[0.08] flex items-center justify-between text-[10px] font-mono">
        <span style={{ color: border }} className="uppercase font-semibold">
          {data.status}
        </span>
        <span className="text-nexora-secondary">{data.metric}</span>
      </div>
      <Handle type="source" position={Position.Right} style={{ background: border, width: 7, height: 7 }} />
    </div>
  );
}

const NODE_TYPES = { nexoraNode: NexoraGraphNode };

/** R6 Infrastructure Graph with Animated Critical Failure Path & Blast Radius Analysis Side Panel */
export default function CausalGraphPage() {
  const { selectedIncidentId, setSelectedIncidentId } = useNexora();
  const navigate = useNavigate();
  const [graph, setGraph] = useState(null);
  const [showHealthy, setShowHealthy] = useState(true);
  const [selectedNode, setSelectedNode] = useState(null);

  useEffect(() => {
    NexoraAPI.causalGraph(selectedIncidentId || 'INC-1042')
      .then((res) => setGraph(res))
      .catch(() => {});
  }, [selectedIncidentId]);

  const { flowNodes, flowEdges } = useMemo(() => {
    if (!graph) return { flowNodes: [], flowEdges: [] };
    const nodes = graph.nodes
      .filter((n) => showHealthy || n.type === 'group' || n.data?.status !== 'healthy')
      .map((n) =>
        n.type === 'group'
          ? {
              ...n,
              style: {
                ...n.style,
                background: 'rgba(99,102,241,0.04)',
                border: '1px dashed rgba(99,102,241,0.38)',
                borderRadius: 14,
                color: '#64709A',
                fontSize: 10,
                fontFamily: 'JetBrains Mono',
                padding: 8,
              },
            }
          : n
      );
    const visibleIds = new Set(nodes.map((n) => n.id));
    const edges = graph.edges
      .filter((e) => visibleIds.has(e.source) && visibleIds.has(e.target))
      .map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label,
        animated: e.critical,
        labelStyle: { fill: e.critical ? '#F87171' : '#9AA6C7', fontSize: 10, fontFamily: 'JetBrains Mono' },
        labelBgStyle: { fill: '#0A1024', fillOpacity: 0.88 },
        style: {
          stroke: e.critical ? '#F97316' : '#3B82F6',
          strokeWidth: e.critical ? 2.6 : 1.4,
          filter: e.critical ? 'drop-shadow(0 0 6px rgba(249,115,22,0.75))' : undefined,
        },
      }));
    return { flowNodes: nodes, flowEdges: edges };
  }, [graph, showHealthy]);

  const sparkData = (graph?.sparkline || []).map((v, i) => ({ i, v }));

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <PageHeader
        eyebrow="Causal Dependency Intelligence"
        title="Causal Graph & Blast Radius"
        subtitle="Interactive React Flow topology highlighting the suspected critical failure path"
        breadcrumb="Causal Graph"
        actions={
          <div className="flex items-center gap-2">
            <select
              value={selectedIncidentId || 'INC-1042'}
              onChange={(e) => setSelectedIncidentId(e.target.value)}
              className="rounded-full border border-nexora-border-strong bg-[#0A1024] px-3.5 py-1.5 text-xs font-mono text-nexora-cyan"
            >
              <option value="INC-1042" className="bg-[#0A1024]">INC-1042 (Memory Cascade)</option>
              <option value="INC-1041" className="bg-[#0A1024]">INC-1041 (API Latency)</option>
            </select>
            <button
              onClick={() => setShowHealthy((v) => !v)}
              className="rounded-full border border-nexora-border bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-nexora-secondary hover:text-nexora-text"
            >
              {showHealthy ? 'Hide Healthy Nodes' : 'Show All Nodes'}
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* React Flow Dark Canvas */}
        <GlassCard className="xl:col-span-8 p-0 h-[530px] relative overflow-hidden">
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={NODE_TYPES}
            onNodeClick={(_, node) => node.type !== 'group' && setSelectedNode(node)}
            fitView
            className="bg-[#050919]"
          >
            <Background color="rgba(148,163,184,0.09)" gap={26} />
            <Controls position="top-left" />
            <MiniMap
              position="bottom-left"
              nodeColor={(n) => (n.data?.status === 'critical' ? '#EF4444' : n.data?.status === 'warning' ? '#F59E0B' : '#22C55E')}
              maskColor="rgba(5,8,22,0.75)"
            />
          </ReactFlow>
          {/* Legend Bottom-Right */}
          <div className="absolute bottom-3 right-3 rounded-lg border border-nexora-border bg-[#0A1024]/92 px-3 py-2 text-[10px] font-mono flex items-center gap-3 backdrop-blur-md">
            <span className="flex items-center gap-1.5 text-orange-400"><span className="h-0.5 w-4 bg-orange-500" /> Critical Path</span>
            <span className="flex items-center gap-1.5 text-blue-400"><span className="h-0.5 w-4 bg-blue-500" /> Dependency</span>
            <span className="flex items-center gap-1.5 text-nexora-healthy"><span className="h-2 w-2 rounded-full bg-nexora-healthy" /> Healthy</span>
          </div>
        </GlassCard>

        {/* R6 Right Panel: Root Cause Path & Blast Radius */}
        <GlassCard className="xl:col-span-4 p-5 flex flex-col justify-between gap-4 border border-nexora-critical/35">
          <div className="space-y-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-nexora-critical/15 border border-nexora-critical/45 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-nexora-critical">
                <AlertTriangle className="h-3 w-3" /> Critical Path Detected
              </span>
              <h3 className="font-display text-base font-bold text-nexora-text mt-2">Root Cause Path Analysis</h3>
              <p className="text-xs text-nexora-secondary mt-1 leading-relaxed">{graph?.summary}</p>
            </div>

            <div className="rounded-xl border border-nexora-border bg-[#060b1b] p-3 font-mono text-[11px] text-nexora-cyan leading-relaxed">
              {(graph?.critical_path || []).join('  →  ')}
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-nexora-muted uppercase tracking-wider text-[10.5px] font-semibold">Path Confidence</span>
                <span className="font-mono font-bold text-nexora-healthy">{graph?.confidence || 0}%</span>
              </div>
              <ProgressBar value={graph?.confidence || 0} color="#22C55E" height={6} />
            </div>

            <div className="rounded-xl border border-nexora-border bg-white/[0.02] p-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-nexora-muted">Impacted Users</div>
                  <div className="font-display text-2xl font-bold text-nexora-critical tabular-nums">
                    {(graph?.impact_users || 0).toLocaleString()}
                  </div>
                </div>
                <SeverityBadge severity={graph?.impact_level || 'HIGH'} compact />
              </div>
              <div className="h-12 mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sparkData}>
                    <Area type="monotone" dataKey="v" stroke="#EF4444" strokeWidth={2} fill="rgba(239,68,68,0.2)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {selectedNode && (
              <div className="rounded-xl border border-nexora-cyan/35 bg-nexora-cyan/[0.06] p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-nexora-text">{selectedNode.data.label}</span>
                  <StatusPill status={selectedNode.data.status} />
                </div>
                <div className="text-[11px] font-mono text-nexora-secondary">{selectedNode.data.subtype} · {selectedNode.data.metric}</div>
              </div>
            )}
          </div>

          <button
            onClick={() => navigate('/reports')}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-nexora-accent-magenta py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:shadow-glow-violet transition"
          >
            View Risk Report <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </GlassCard>
      </div>

      {/* R6 Bottom Row of 3 Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <GlassCard className="p-4">
          <div className="text-[10px] uppercase tracking-widest text-nexora-muted">Root Origin</div>
          <div className="font-display text-lg font-bold text-nexora-cyan mt-1">{graph?.critical_path?.[0] || '—'}</div>
          <p className="text-xs text-nexora-secondary mt-1">Earliest anomaly source correlated on causal chain.</p>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="text-[10px] uppercase tracking-widest text-nexora-muted">Owner Specialist Agent</div>
          <div className="font-mono text-lg font-bold text-nexora-violet mt-1">{graph?.owner_agent || 'memory_agent'}</div>
          <p className="text-xs text-nexora-secondary mt-1">Assigned lead investigator by Supervisor Agent.</p>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="text-[10px] uppercase tracking-widest text-nexora-muted">Blast Radius Nodes</div>
          <div className="font-display text-lg font-bold text-nexora-critical mt-1">
            {(graph?.nodes || []).filter((n) => n.data?.status === 'critical' || n.data?.status === 'warning').length} affected
          </div>
          <p className="text-xs text-nexora-secondary mt-1">Includes direct failures and downstream latency cascades.</p>
        </GlassCard>
      </div>
    </motion.div>
  );
}
