import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
  timeout: 12000,
  headers: { 'Content-Type': 'application/json' },
});

export const NexoraAPI = {
  health: () => api.get('/health').then((r) => r.data),
  overview: () => api.get('/system/overview').then((r) => r.data),
  metrics: (limit = 50) => api.get('/metrics', { params: { limit } }).then((r) => r.data),
  processes: () => api.get('/processes').then((r) => r.data),
  logs: (level = 'ALL', limit = 80) => api.get('/logs', { params: { level, limit } }).then((r) => r.data),
  ingest: (payload) => api.post('/ingest', payload).then((r) => r.data),
  recentSignals: () => api.get('/ingest/recent').then((r) => r.data),
  settings: () => api.get('/settings').then((r) => r.data),
  updateSettings: (payload) => api.put('/settings', payload).then((r) => r.data),

  incidents: (params = {}) => api.get('/incidents', { params }).then((r) => r.data),
  incident: (id) => api.get(`/incidents/${id}`).then((r) => r.data),
  replay: (id) => api.get(`/replay/${id}`).then((r) => r.data),
  changes: (params = {}) => api.get('/changes', { params }).then((r) => r.data),
  memory: (incidentId = 'INC-1042', search = '') =>
    api.get('/memory', { params: { incident_id: incidentId, search: search || undefined } }).then((r) => r.data),

  agents: () => api.get('/agents').then((r) => r.data),
  audit: (params = {}) => api.get('/audit', { params }).then((r) => r.data),

  rca: (incidentId) => api.get(`/rca/${incidentId}`).then((r) => r.data),
  evidence: (params = {}) => api.get('/evidence', { params }).then((r) => r.data),
  causalGraph: (incidentId = 'INC-1042') =>
    api.get('/causal-graph', { params: { incident_id: incidentId } }).then((r) => r.data),
  predictions: () => api.get('/predictions').then((r) => r.data),

  conversations: () => api.get('/chat/conversations').then((r) => r.data),
  conversation: (id) => api.get(`/chat/conversations/${id}`).then((r) => r.data),
  sendMessage: (payload) => api.post('/chat/message', payload).then((r) => r.data),
  deleteConversation: (id) => api.delete(`/chat/conversations/${id}`).then((r) => r.data),

  reports: () => api.get('/reports').then((r) => r.data),
  report: (id) => api.get(`/reports/${id}`).then((r) => r.data),
  generateReport: (payload) => api.post('/reports/generate', payload).then((r) => r.data),
  reportDownloadUrl: (id, fmt) => `/api/reports/${id}/download/${fmt}`,

  scenarios: () => api.get('/simulate/scenarios').then((r) => r.data),
  simulate: (scenario = 'memory_leak_cascade', speed = 1.0) =>
    api.post('/simulate', { scenario, speed }).then((r) => r.data),
};

export function createTelemetrySocket(onMessage, onStatus) {
  let ws = null;
  let closed = false;
  let retryTimer = null;

  const connect = () => {
    if (closed) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws/telemetry`;
    try {
      ws = new WebSocket(url);
      ws.onopen = () => onStatus?.('connected');
      ws.onmessage = (evt) => {
        try {
          onMessage?.(JSON.parse(evt.data));
        } catch {
          // ignore malformed frame
        }
      };
      ws.onerror = () => onStatus?.('disconnected');
      ws.onclose = () => {
        onStatus?.('disconnected');
        if (!closed) {
          retryTimer = setTimeout(connect, 3500);
        }
      };
    } catch {
      onStatus?.('disconnected');
      retryTimer = setTimeout(connect, 4000);
    }
  };

  connect();

  return () => {
    closed = true;
    clearTimeout(retryTimer);
    if (ws) ws.close();
  };
}
