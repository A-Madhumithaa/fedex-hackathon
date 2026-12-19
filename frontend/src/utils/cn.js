import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return '—';
  }
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString([], {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function timeAgo(iso) {
  if (!iso) return '—';
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function severityColor(sev) {
  const s = (sev || '').toLowerCase();
  if (s === 'critical' || s === 'error') return '#EF4444';
  if (s === 'high') return '#F97316';
  if (s === 'medium' || s === 'warning') return '#F59E0B';
  if (s === 'low' || s === 'info') return '#38BDF8';
  if (s === 'clear' || s === 'healthy' || s === 'success' || s === 'verified') return '#22C55E';
  return '#64748B';
}

export function statusColor(status) {
  const s = (status || '').toLowerCase();
  if (s === 'active' || s === 'healthy' || s === 'completed' || s === 'verified' || s === 'resolved') return '#22C55E';
  if (s === 'investigating' || s === 'in progress') return '#22D3EE';
  if (s === 'failed' || s === 'critical' || s === 'refuted') return '#EF4444';
  if (s === 'warning' || s === 'unlikely' || s === 'fallback active') return '#F59E0B';
  return '#64748B';
}
