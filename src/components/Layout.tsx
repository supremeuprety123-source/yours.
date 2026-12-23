import { useEffect, useState, type ReactNode } from 'react';
import { Home, BookOpen, ClipboardCheck, FileText, CalendarClock, Wallet, BookHeart, Settings, WifiOff, RefreshCw, CheckCircle2, Cloud, AlertCircle, ChevronLeft, Menu } from 'lucide-react';
import { useApp, type PageName } from '../contexts/AppContext';

const NAV_ITEMS: { page: PageName; label: string; short: string; icon: typeof Home }[] = [
  { page: 'home', label: 'Home', short: 'Home', icon: Home },
  { page: 'study', label: 'Study', short: 'Study', icon: BookOpen },
  { page: 'practice', label: 'Practice', short: 'Practice', icon: ClipboardCheck },
  { page: 'planner', label: 'Planner', short: 'Planner', icon: CalendarClock },
  { page: 'finance', label: 'Finance', short: 'Cash', icon: Wallet },
  { page: 'diary', label: 'Diary', short: 'Diary', icon: BookHeart },
  { page: 'settings', label: 'Settings', short: 'More', icon: Settings },
];

type Shell = 'phone' | 'tablet' | 'desktop';

function useShell(): Shell {
  const [shell, setShell] = useState<Shell>('phone');
  useEffect(() => {
    const phone = window.matchMedia('(max-width: 899px)');
    const desktop = window.matchMedia('(min-width: 1280px)');
    const apply = () => {
      if (phone.matches) setShell('phone');
      else if (desktop.matches) setShell('desktop');
      else setShell('tablet');
    };
    apply();
    phone.addEventListener('change', apply);
    desktop.addEventListener('change', apply);
    window.addEventListener('orientationchange', apply);
    return () => {
      phone.removeEventListener('change', apply);
      desktop.removeEventListener('change', apply);
      window.removeEventListener('orientationchange', apply);
    };
  }, []);
  return shell;
}

function SyncBadge({ compact = false }: { compact?: boolean }) {
  const { online, syncStatus } = useApp();

  if (!online) {
    return (
      <div className="y-sync y-sync-clay" title="Offline">
        <WifiOff size={11} strokeWidth={2.4} /> {!compact && 'Offline'}
      </div>
    );
  }
  if (syncStatus === 'syncing') {
    return (
      <div className="y-sync y-sync-ice" title="Syncing">
        <RefreshCw size={11} className="animate-spin" strokeWidth={2.4} /> {!compact && 'Syncing'}
      </div>
    );
  }
  if (syncStatus === 'synced') {
    return (
      <div className="y-sync y-sync-sage" title="Synced">
        <CheckCircle2 size={11} strokeWidth={2.4} /> {!compact && 'Synced'}
      </div>
    );
  }
  if (syncStatus === 'error') {
    return (
      <div className="y-sync y-sync-clay" title="Sync error">
        <AlertCircle size={11} strokeWidth={2.4} /> {!compact && 'Error'}
      </div>
    );
  }
  return (
    <div className="y-sync" title="Online">
      <Cloud size={11} strokeWidth={2.4} /> {!compact && 'Online'}
    </div>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const { activePage, setActivePage, profile } = useApp();
  const shell = useShell();
  const [expanded, setExpanded] = useState(false);
  const [showAppTime, setShowAppTime] = useState(false);
  const [appSeconds, setAppSeconds] = useState(() => { try { return Number(localStorage.getItem('yours_app_active_seconds_v1') || 0); } catch { return 0; } });

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== 'visible') return;
      setAppSeconds(value => { const next=value+1; try { localStorage.setItem('yours_app_active_seconds_v1', String(next)); } catch {} return next; });
    };
    const id=window.setInterval(tick,1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (shell === 'desktop') setExpanded(true);
    else setExpanded(false);
  }, [shell]);

  const showSide = shell !== 'phone';
  const rail = showSide && !expanded;

  return (
    <div className={`y-shell ${shell === 'phone' ? 'is-phone' : expanded ? 'is-expanded' : 'is-rail'}`}>
      {showSide && (
        <aside className="y-sidebar" aria-label="Main">
          <div className={`flex items-center gap-3 px-1 pt-2 pb-4 ${rail ? 'justify-center' : 'px-2'}`}>
            <div className="y-mark h-11 w-11 text-lg shrink-0">Y</div>
            {!rail && (
              <div className="min-w-0">
                <div className="y-wordmark text-[1.15rem]">Yours</div>
                <div className="text-[11px] text-[#8B9BB8] truncate mt-0.5">
                  {profile?.name ? `${profile.name} · CA ${profile.ca_level}` : 'Personal life OS'}
                </div>
              </div>
            )}
          </div>

          <nav className="flex-1 min-h-0 px-0.5 space-y-0.5 overflow-y-auto">
            {!rail && <p className="y-section-label px-3 mb-2 mt-1">Navigate</p>}
            {NAV_ITEMS.map(item => {
              const Icon = item.icon;
              const active = activePage === item.page;
              return (
                <button
                  key={item.page}
                  onClick={() => setActivePage(item.page)}
                  title={item.label}
                  className={`y-nav-item ${active ? 'y-nav-item-active' : ''} ${rail ? 'y-nav-item-rail' : ''}`}
                >
                  <Icon size={20} strokeWidth={active ? 2.15 : 1.7} />
                  {!rail && <span>{item.label}</span>}
                </button>
              );
            })}
          </nav>

          <div className={`px-1 pt-3 mt-2 space-y-3 border-t border-white/10 ${rail ? 'items-center flex flex-col' : ''}`}>
            <SyncBadge compact={rail} />
            {!rail && (
              <p className="text-[11px] leading-relaxed text-[#6E82A4] px-1">
                Quiet focus. Steady progress.
              </p>
            )}
            <button
              type="button"
              onClick={() => setExpanded(v => !v)}
              className="y-collapse-btn"
              aria-expanded={expanded}
              title={expanded ? 'Minimize sidebar' : 'Expand sidebar'}
            >
              {expanded ? <ChevronLeft size={18} /> : <Menu size={18} />}
              {!rail && <span>Minimize</span>}
            </button>
          </div>
        </aside>
      )}

      <main className="y-main">
        <header className="y-topbar">
          <div className="flex items-center gap-2.5 min-w-0">
            <button type="button" onClick={() => setShowAppTime(v => !v)} aria-label="Show total app time" className="y-mark h-8 w-8 text-sm shrink-0 rounded-xl transition-transform duration-500" style={{ transform: showAppTime ? 'rotateY(180deg)' : 'rotateY(0deg)' }}>Y</button>
            <div className="min-w-0">
              <div className="y-wordmark text-sm">{showAppTime ? 'Total app time' : 'Yours'}</div>
              <div className="text-[10px] text-[#6E82A4] truncate">{showAppTime ? `${Math.floor(appSeconds/3600)}h ${Math.floor(appSeconds%3600/60)}m ${appSeconds%60}s` : (profile?.name || 'Your study space')}</div>
            </div>
          </div>
          <SyncBadge />
        </header>

        {showSide && rail && (
          <button
            type="button"
            className="y-reopen"
            onClick={() => setExpanded(true)}
            aria-label="Open sidebar"
          >
            <Menu size={18} />
            <span>Menu</span>
          </button>
        )}

        <div className="y-content">
          {children}
        </div>
      </main>

      {shell === 'phone' && (
        <nav className="y-dock" aria-label="Main">
          <div className="flex items-stretch">
            {NAV_ITEMS.map(item => {
              const Icon = item.icon;
              const active = activePage === item.page;
              return (
                <button
                  key={item.page}
                  onClick={() => setActivePage(item.page)}
                  className={`y-dock-item ${active ? 'y-dock-item-active' : ''}`}
                >
                  <Icon size={20} strokeWidth={active ? 2.2 : 1.7} />
                  <span className="text-[10px] font-semibold tracking-wide">{item.short}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
