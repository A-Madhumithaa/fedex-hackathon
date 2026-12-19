import React, { useMemo, useState } from 'react';
import { Pause, Play, Search, Terminal } from 'lucide-react';
import { cn, formatTime } from '../../utils/cn';

const LEVEL_COLORS = {
  INFO: '#38BDF8',
  SUCCESS: '#22C55E',
  WARNING: '#F59E0B',
  ERROR: '#EF4444',
};

/** R7 Live Stream Terminal with filter chips (Info/Success/Warning/Error + counts), monospace lines, pause & search */
export function LogTerminal({ logs = [], maxHeight = 320, title = 'Live Stream Terminal' }) {
  const [level, setLevel] = useState('ALL');
  const [paused, setPaused] = useState(false);
  const [query, setQuery] = useState('');
  const [snapshot, setSnapshot] = useState(null);

  const sourceLogs = paused && snapshot ? snapshot : logs;

  const counts = useMemo(() => {
    const c = { ALL: sourceLogs.length, INFO: 0, SUCCESS: 0, WARNING: 0, ERROR: 0 };
    sourceLogs.forEach((l) => {
      const k = (l.level || 'INFO').toUpperCase();
      if (c[k] !== undefined) c[k] += 1;
    });
    return c;
  }, [sourceLogs]);

  const filtered = useMemo(() => {
    return sourceLogs.filter((l) => {
      if (level !== 'ALL' && (l.level || '').toUpperCase() !== level) return false;
      if (query) {
        const hay = `${l.message} ${l.source} ${l.service} ${l.agent_id || ''}`.toLowerCase();
        if (!hay.includes(query.toLowerCase())) return false;
      }
      return true;
    });
  }, [sourceLogs, level, query]);

  const togglePause = () => {
    if (!paused) {
      setSnapshot(logs);
      setPaused(true);
    } else {
      setSnapshot(null);
      setPaused(false);
    }
  };

  return (
    <div className="glass-card rounded-card overflow-hidden flex flex-col">
      <div className="px-4 py-2.5 border-b border-nexora-border bg-[#070d1f]/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-nexora-cyan" />
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-nexora-text">{title}</span>
          <span className="flex items-center gap-1 rounded-full bg-nexora-healthy/15 border border-nexora-healthy/30 px-2 py-0.5 text-[9.5px] font-mono text-nexora-healthy">
            <span className={cn('h-1.5 w-1.5 rounded-full bg-nexora-healthy', !paused && 'animate-pulse')} />
            {paused ? 'PAUSED' : 'STREAMING'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-3 w-3 text-nexora-muted absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter logs..."
              className="pl-6 pr-2 py-1 text-[11px] rounded-md bg-white/[0.04] border border-nexora-border text-nexora-text placeholder:text-nexora-muted focus:outline-none focus:border-nexora-cyan/50 w-36"
            />
          </div>
          <button
            onClick={togglePause}
            className="inline-flex items-center gap-1 rounded-md border border-nexora-border bg-white/[0.04] px-2.5 py-1 text-[10.5px] font-semibold text-nexora-secondary hover:text-nexora-text hover:border-nexora-cyan/40 transition"
          >
            {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
        </div>
      </div>

      <div className="px-3 py-2 border-b border-nexora-border bg-[#060b1b] flex items-center gap-1.5 flex-wrap">
        {['ALL', 'INFO', 'SUCCESS', 'WARNING', 'ERROR'].map((lv) => {
          const active = level === lv;
          const col = LEVEL_COLORS[lv] || '#22D3EE';
          return (
            <button
              key={lv}
              onClick={() => setLevel(lv)}
              className={cn(
                'rounded-full px-2.5 py-0.5 text-[10px] font-mono font-semibold border transition flex items-center gap-1.5',
                active ? 'text-white' : 'text-nexora-muted border-nexora-border hover:text-nexora-secondary'
              )}
              style={active ? { borderColor: `${col}70`, backgroundColor: `${col}22`, color: col } : undefined}
            >
              <span>{lv}</span>
              <span className="opacity-75">{counts[lv] || 0}</span>
            </button>
          );
        })}
      </div>

      <div
        className="overflow-y-auto font-mono text-[11px] leading-relaxed p-2.5 space-y-1 bg-[#040713]"
        style={{ maxHeight }}
      >
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-nexora-muted">No log lines match the current filter.</div>
        ) : (
          filtered.map((l, idx) => {
            const lv = (l.level || 'INFO').toUpperCase();
            const col = LEVEL_COLORS[lv] || '#38BDF8';
            return (
              <div
                key={`${l.id || idx}-${l.timestamp}`}
                className="flex items-start gap-2 px-2 py-1 rounded hover:bg-white/[0.03] transition"
              >
                <span className="text-nexora-muted shrink-0 tabular-nums">{formatTime(l.timestamp)}</span>
                <span
                  className="shrink-0 rounded px-1.5 py-0 text-[9.5px] font-bold"
                  style={{ color: col, backgroundColor: `${col}1E` }}
                >
                  {lv}
                </span>
                <span className="text-nexora-cyan/85 shrink-0 max-w-[130px] truncate">{l.agent_id || l.source}</span>
                <span className="text-nexora-text/90 break-words flex-1">{l.message}</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
