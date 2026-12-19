import React, { Suspense, lazy, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AppShell } from './components/layout/AppShell';
import { SplashIntro } from './components/ui/SplashIntro';
import { Skeleton } from './components/ui/Primitives';

const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const LiveMonitoringPage = lazy(() => import('./pages/LiveMonitoringPage'));
const IncidentManagementPage = lazy(() => import('./pages/IncidentManagementPage'));
const AgentCenterPage = lazy(() => import('./pages/AgentCenterPage'));
const RootCauseAnalysisPage = lazy(() => import('./pages/RootCauseAnalysisPage'));
const EvidenceExplorerPage = lazy(() => import('./pages/EvidenceExplorerPage'));
const CausalGraphPage = lazy(() => import('./pages/CausalGraphPage'));
const WhatChangedPage = lazy(() => import('./pages/WhatChangedPage'));
const IncidentMemoryPage = lazy(() => import('./pages/IncidentMemoryPage'));
const PredictiveAlertsPage = lazy(() => import('./pages/PredictiveAlertsPage'));
const InvestigationReplayPage = lazy(() => import('./pages/InvestigationReplayPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const AskNexoraPage = lazy(() => import('./pages/AskNexoraPage'));
const FailureAuditPage = lazy(() => import('./pages/FailureAuditPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-14 w-1/2" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const [showSplash, setShowSplash] = useState(true);

  return (
    <>
      {showSplash && <SplashIntro onDone={() => setShowSplash(false)} />}
      <AppShell>
        <Suspense fallback={<PageFallback />}>
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/monitoring" element={<LiveMonitoringPage />} />
              <Route path="/incidents" element={<IncidentManagementPage />} />
              <Route path="/agents" element={<AgentCenterPage />} />
              <Route path="/rca" element={<RootCauseAnalysisPage />} />
              <Route path="/evidence" element={<EvidenceExplorerPage />} />
              <Route path="/causal-graph" element={<CausalGraphPage />} />
              <Route path="/changes" element={<WhatChangedPage />} />
              <Route path="/memory" element={<IncidentMemoryPage />} />
              <Route path="/predictions" element={<PredictiveAlertsPage />} />
              <Route path="/replay" element={<InvestigationReplayPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/ask" element={<AskNexoraPage />} />
              <Route path="/audit" element={<FailureAuditPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<DashboardPage />} />
            </Routes>
          </AnimatePresence>
        </Suspense>
      </AppShell>
    </>
  );
}
