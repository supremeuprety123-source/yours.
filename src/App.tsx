import type { ReactNode } from 'react';
import { AppProvider, useApp, type PageName } from './contexts/AppContext';
import LockScreen from './components/LockScreen';
import SetupScreen from './components/SetupScreen';
import Layout from './components/Layout';
import Home from './pages/Home';
import Study from './pages/Study';
import Practice from './pages/Practice';
import PyqViewer from './pages/PyqViewer';
import Planner from './pages/Planner';
import Finance from './pages/Finance';
import Diary from './pages/Diary';
import Settings from './pages/Settings';

function Aurora() {
  return (
    <div className="y-aurora" aria-hidden>
      <i /><i /><i />
    </div>
  );
}

function Pane({ page, active, children }: { page: PageName; active: PageName; children: ReactNode }) {
  return <div className={active === page ? 'y-pane y-pane-on' : 'y-pane'}>{children}</div>;
}

function AppContent() {
  const { loading, needsSetup, locked, activePage } = useApp();

  if (loading) {
    return (
      <div className="y-app flex items-center justify-center min-h-screen min-h-[100dvh]">
        <Aurora />
        <div className="relative z-10 flex flex-col items-center gap-5">
          <div className="y-mark y-breathe h-[4.25rem] w-[4.25rem] text-2xl">Y</div>
          <div className="y-wordmark text-3xl">Yours</div>
          <p className="text-sm text-[#8B9BB8]">Opening your space</p>
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#A8DFFF]/25 border-t-[#A8DFFF]" />
        </div>
      </div>
    );
  }

  if (needsSetup) {
    return (
      <div className="y-app">
        <Aurora />
        <SetupScreen />
      </div>
    );
  }

  if (locked) {
    return (
      <div className="y-app">
        <Aurora />
        <LockScreen />
      </div>
    );
  }

  return (
    <div className="y-app">
      <Aurora />
      <Layout>
        <Pane page="home" active={activePage}><Home /></Pane>
        <Pane page="study" active={activePage}><Study /></Pane>
        <Pane page="practice" active={activePage}><Practice /></Pane>
        <Pane page="pyq" active={activePage}><PyqViewer /></Pane>
        <Pane page="planner" active={activePage}><Planner /></Pane>
        <Pane page="finance" active={activePage}><Finance /></Pane>
        <Pane page="diary" active={activePage}><Diary /></Pane>
        <Pane page="settings" active={activePage}><Settings /></Pane>
      </Layout>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
