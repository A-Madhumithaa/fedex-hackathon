import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpDown,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
} from 'lucide-react';
import { NexoraAPI } from '../api/client';
import { useNexora } from '../context/NexoraContext';
import { PageHeader } from '../components/layout/PageHeader';
import {
  Drawer,
  EmptyState,
  GlassCard,
  SeverityBadge,
  Skeleton,
  StatusPill,
  Tabs,
} from '../components/ui/Primitives';
import { formatDateTime, severityColor, timeAgo } from '../utils/cn';

/** R8 Dense Incidents Data Grid + Resizable Bottom Split Panel + R3 Detail Drawer */
export default function IncidentManagementPage() {
  const { setSelectedIncidentId } = useNexora();
  const navigate = useNavigate();

  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('table');
  const [sortBy, setSortBy] = useState('detected_at');
  const [sortDir, setSortDir] = useState('desc');
  const [activeRow, setActiveRow] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [drawerTab, setDrawerTab] = useState('overview');
  const [splitHeight, setSplitHeight] = useState(190);

  const load = async () => {
    setLoading(true);
    try {
      const res = await NexoraAPI.incidents();
      const list = res.incidents || [];
      setIncidents(list);
      if (list.length > 0 && !activeRow) setActiveRow(list[0]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!activeRow) return;
    NexoraAPI.incident(activeRow.id)
      .then((d) => setDetailData(d))
      .catch(() => setDetailData(null));
  }, [activeRow]);

  const filtered = useMemo(() => {
    const out = incidents.filter((inc) => {
      if (severityFilter !== 'all' && inc.severity !== severityFilter) return false;
      if (statusFilter !== 'all' && inc.status !== statusFilter) return false;
      if (search) {
        const hay = `${inc.id} ${inc.title} ${inc.category} ${inc.affected_component} ${inc.assigned_agent}`.toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      return true;
    });
    return out.sort((a, b) => {
      const av = a[sortBy] ?? '';
      const bv = b[sortBy] ?? '';
      return sortDir === 'asc' ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
  }, [incidents, severityFilter, statusFilter, search, sortBy, sortDir]);

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const openDetail = (inc) => {
    setActiveRow(inc);
    setSelectedIncidentId(inc.id);
    setDrawerOpen(true);
  };

  const startResize = (e) => {
    const startY = e.clientY;
    const startH = splitHeight;
    const onMove = (me) => {
      const next = Math.max(120, Math.min(360, startH - (me.clientY - startY)));
      setSplitHeight(next);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <PageHeader
        eyebrow="Incident Queue · Read-Only"
        title="Incident Management"
        subtitle={`${filtered.length} incident(s) shown · Sortable grid, severity filtering & split inspection panel`}
        breadcrumb="Incidents"
        actions={
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-full border border-nexora-border bg-white/[0.04] px-3.5 py-1.5 text-xs font-semibold text-nexora-secondary hover:text-nexora-text transition"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        }
      />

      {/* R8 Toolbar */}
      <GlassCard className="p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="h-3.5 w-3.5 text-nexora-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, title, service, agent..."
              className="w-full rounded-lg border border-nexora-border bg-[#060b1b] pl-8 pr-3 py-1.5 text-xs text-nexora-text placeholder:text-nexora-muted focus:outline-none focus:border-nexora-cyan/50"
            />
          </div>
          {['all', 'Critical', 'High', 'Medium', 'Low'].map((s) => (
            <button
              key={s}
              onClick={() => setSeverityFilter(s)}
              className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold border transition ${
                severityFilter === s
                  ? 'border-nexora-cyan/50 bg-nexora-cyan/15 text-nexora-cyan'
                  : 'border-nexora-border text-nexora-muted hover:text-nexora-secondary'
              }`}
            >
              {s === 'all' ? 'All Sev' : s}
            </button>
          ))}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-nexora-border bg-[#060b1b] px-2.5 py-1 text-[11px] text-nexora-secondary focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="Active">Active</option>
            <option value="Investigating">Investigating</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-nexora-border bg-[#060b1b] p-0.5">
          <button
            onClick={() => setViewMode('table')}
            className={`p-1.5 rounded ${viewMode === 'table' ? 'bg-nexora-indigo/35 text-nexora-cyan' : 'text-nexora-muted'}`}
            title="Table view"
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded ${viewMode === 'grid' ? 'bg-nexora-indigo/35 text-nexora-cyan' : 'text-nexora-muted'}`}
            title="Card grid view"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
        </div>
      </GlassCard>

      {loading ? (
        <Skeleton className="h-72" />
      ) : filtered.length === 0 ? (
        <GlassCard>
          <EmptyState title="No matching incidents" description="Adjust your search query or severity filter chips." />
        </GlassCard>
      ) : viewMode === 'table' ? (
        <GlassCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#070d1f] text-[10px] font-bold uppercase tracking-[0.12em] text-nexora-muted border-b border-nexora-border">
                <tr>
                  <th className="py-2.5 px-3 text-left cursor-pointer" onClick={() => toggleSort('id')}>
                    <span className="inline-flex items-center gap-1">ID <ArrowUpDown className="h-3 w-3" /></span>
                  </th>
                  <th className="py-2.5 px-3 text-left cursor-pointer" onClick={() => toggleSort('severity')}>Severity</th>
                  <th className="py-2.5 px-3 text-left">Title & Description</th>
                  <th className="py-2.5 px-3 text-left">Component</th>
                  <th className="py-2.5 px-3 text-left">Agent</th>
                  <th className="py-2.5 px-3 text-right">Alerts</th>
                  <th className="py-2.5 px-3 text-left">Status</th>
                  <th className="py-2.5 px-3 text-right">RCA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filtered.map((inc, idx) => {
                  const isSel = activeRow?.id === inc.id;
                  return (
                    <tr
                      key={inc.id}
                      onClick={() => setActiveRow(inc)}
                      onDoubleClick={() => openDetail(inc)}
                      className={`cursor-pointer transition ${
                        isSel ? 'bg-nexora-indigo/15' : idx % 2 === 1 ? 'bg-white/[0.015]' : ''
                      } hover:bg-nexora-indigo/10`}
                      style={{ borderLeft: `3px solid ${severityColor(inc.severity)}` }}
                    >
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="rounded bg-nexora-cyan/10 border border-nexora-cyan/30 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-nexora-cyan">
                          {inc.id}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <SeverityBadge severity={inc.severity} compact />
                      </td>
                      <td className="py-2.5 px-3 max-w-md">
                        <div className="font-semibold text-nexora-text truncate">{inc.title}</div>
                        <div className="text-[10.5px] text-nexora-muted truncate">{timeAgo(inc.detected_at)} · {inc.category}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-nexora-secondary whitespace-nowrap">
                        {inc.affected_component}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-nexora-cyan/90 whitespace-nowrap">
                        {inc.assigned_agent}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-nexora-text">
                        {inc.total_alerts || 1}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <StatusPill status={inc.status} pulse={inc.status === 'Investigating'} />
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openDetail(inc);
                          }}
                          className="rounded-md border border-nexora-border bg-white/[0.04] hover:border-nexora-cyan/50 px-2.5 py-1 text-[10.5px] font-semibold text-nexora-cyan"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* R8 Resizable Bottom Incident Details Split Panel */}
          {activeRow && (
            <div className="border-t border-nexora-border-strong bg-[#060b1d]">
              <div
                onMouseDown={startResize}
                className="h-2 cursor-ns-resize flex items-center justify-center bg-white/[0.03] hover:bg-nexora-indigo/25 transition"
                title="Drag to resize Incident Details panel"
              >
                <span className="h-0.5 w-12 rounded-full bg-nexora-muted/50" />
              </div>
              <div className="p-4 overflow-y-auto" style={{ height: splitHeight }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-xs font-bold text-nexora-cyan">{activeRow.id}</span>
                      <SeverityBadge severity={activeRow.severity} compact />
                      <StatusPill status={activeRow.root_cause_status} />
                      <span className="text-[11px] font-mono text-nexora-muted">Confidence: {activeRow.confidence_score}%</span>
                    </div>
                    <h4 className="font-display text-sm font-bold text-nexora-text">{activeRow.title}</h4>
                    <p className="text-xs text-nexora-secondary mt-1">{activeRow.root_cause_summary || activeRow.description}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(activeRow.affected_services || []).map((s) => (
                        <span key={s} className="rounded-full bg-nexora-indigo/15 border border-nexora-indigo/30 px-2.5 py-0.5 text-[10px] font-mono text-nexora-secondary">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        setSelectedIncidentId(activeRow.id);
                        navigate('/rca');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-nexora-accent px-3.5 py-1.5 text-[11px] font-bold text-[#050816]"
                    >
                      Open RCA <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => openDetail(activeRow)}
                      className="rounded-full border border-nexora-border-strong px-3.5 py-1.5 text-[11px] font-semibold text-nexora-text hover:bg-white/5"
                    >
                      Full Drawer
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((inc) => (
            <GlassCard key={inc.id} hover onClick={() => openDetail(inc)} className="p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-xs font-bold text-nexora-cyan">{inc.id}</span>
                  <SeverityBadge severity={inc.severity} compact />
                </div>
                <h3 className="font-display text-sm font-bold text-nexora-text">{inc.title}</h3>
                <p className="text-xs text-nexora-secondary mt-1.5 line-clamp-2">{inc.description}</p>
              </div>
              <div className="pt-2 border-t border-nexora-border flex items-center justify-between text-[11px]">
                <span className="font-mono text-nexora-muted">{inc.affected_component}</span>
                <StatusPill status={inc.status} pulse={inc.status === 'Investigating'} />
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {/* Slide-Over Detail Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={activeRow ? `${activeRow.id} · ${activeRow.title}` : 'Incident Details'}
        subtitle={activeRow ? `Detected ${formatDateTime(activeRow.detected_at)} · Owner: ${activeRow.assigned_agent}` : ''}
        widthClass="max-w-2xl"
      >
        {activeRow && (
          <div className="space-y-4">
            <Tabs
              active={drawerTab}
              onChange={setDrawerTab}
              tabs={[
                { key: 'overview', label: 'Overview' },
                { key: 'evidence', label: 'Evidence', count: detailData?.evidence?.length || 0 },
                { key: 'timeline', label: 'Timeline', count: detailData?.timeline?.length || 0 },
                { key: 'agents', label: 'Agents', count: detailData?.agent_runs?.length || 0 },
              ]}
            />
            {drawerTab === 'overview' && (
              <div className="space-y-3 text-xs">
                <div className="glass-card rounded-xl p-3.5">
                  <div className="text-[10px] uppercase tracking-widest text-nexora-muted mb-1">Summary</div>
                  <p className="text-nexora-text/90 leading-relaxed">{activeRow.description}</p>
                </div>
                <div className="glass-card rounded-xl p-3.5">
                  <div className="text-[10px] uppercase tracking-widest text-nexora-cyan mb-1">Root Cause Verdict ({activeRow.confidence_score}%)</div>
                  <p className="text-nexora-text leading-relaxed">{activeRow.root_cause_summary || 'Investigation in progress.'}</p>
                </div>
                <div className="glass-card rounded-xl p-3.5">
                  <div className="text-[10px] uppercase tracking-widest text-nexora-muted mb-2">Symptoms</div>
                  <ul className="space-y-1 list-disc list-inside text-nexora-secondary">
                    {(activeRow.symptoms || []).map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
              </div>
            )}
            {drawerTab === 'evidence' && (
              <div className="space-y-2">
                {(detailData?.evidence || []).map((e) => (
                  <div key={e.id} className="glass-card rounded-xl p-3 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-nexora-cyan">{e.id}</span>
                      <span className="font-mono text-[10px] text-nexora-muted">{Math.round(e.relevance * 100)}% relevance</span>
                    </div>
                    <div className="font-semibold text-nexora-text">{e.title}</div>
                    <p className="text-nexora-secondary mt-0.5">{e.description}</p>
                  </div>
                ))}
              </div>
            )}
            {drawerTab === 'timeline' && (
              <div className="space-y-2">
                {(detailData?.timeline || []).map((ev) => (
                  <div key={ev.id} className="glass-card rounded-xl p-3 text-xs flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono uppercase text-nexora-cyan">{ev.lane}</span>
                      <div className="font-semibold text-nexora-text">{ev.title}</div>
                      <p className="text-nexora-secondary">{ev.description}</p>
                    </div>
                    <SeverityBadge severity={ev.severity} compact />
                  </div>
                ))}
              </div>
            )}
            {drawerTab === 'agents' && (
              <div className="space-y-2">
                {(detailData?.agent_runs || []).map((r) => (
                  <div key={r.id} className="glass-card rounded-xl p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-nexora-cyan">{r.agent_id}</span>
                      <span className="font-mono text-[10px] text-nexora-muted">{r.duration_ms}ms</span>
                    </div>
                    <div className="text-nexora-text mt-1">{r.finding}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Drawer>
    </motion.div>
  );
}
