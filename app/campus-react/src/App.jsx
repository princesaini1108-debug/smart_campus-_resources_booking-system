import { useCallback, useEffect, useState } from 'react';
import { api, session } from './api.js';
import Auth from './components/Auth.jsx';
import Overview from './pages/Overview.jsx';
import Resources from './pages/Resources.jsx';
import Book from './pages/Book.jsx';
import Bookings from './pages/Bookings.jsx';
import Approvals from './pages/Approvals.jsx';
import Maintenance from './pages/Maintenance.jsx';

const roleText = (r) => String(r || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export default function App() {
  const [user, setUser] = useState(() => (session.token() ? session.user() : null));
  const [page, setPage] = useState('overview');
  const [resources, setResources] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [health, setHealth] = useState({ mysql: null, mongo: null });
  const [pick, setPick] = useState(null);
  const [logs, setLogs] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [menu, setMenu] = useState(false);

  const isAdmin = Boolean(user && (user.is_admin || ['admin', 'staff'].includes(String(user.role_name).toLowerCase())));

  const toast = useCallback((msg, bad = false) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, bad }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const pushLog = useCallback((title, detail, bad = false) => {
    setLogs((l) => [{ title, detail, bad, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }, ...l].slice(0, 30));
  }, []);

  const logout = useCallback(async (silent = false) => {
    if (!silent) {
      try { await api.logout(); } catch { /* ignore */ }
    }
    session.clear();
    setUser(null);
    setBookings([]);
    setPage('overview');
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [resList, healthRes] = await Promise.all([
        api.resources(),
        api.health().catch(() => ({ mysql: true, mongo: false }))
      ]);
      setResources(resList);
      setHealth({ mysql: healthRes.mysql !== false, mongo: Boolean(healthRes.mongo) });
    } catch {
      setHealth({ mysql: false, mongo: false });
    }
    try {
      setBookings(await api.bookings());
    } catch (e) {
      if (e.status === 401) logout(true);
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    if (user) reload();
  }, [user, reload]);

  useEffect(() => {
    if (!menu) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMenu(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu]);

  if (!user) return <Auth onLogin={(u) => { setUser(u); setPage('overview'); }} />;

  const pendingCount = bookings.filter((b) => String(b.status).toLowerCase() === 'pending').length;
  const nav = isAdmin
    ? [
        ['Workspace', [['overview', 'Dashboard'], ['approvals', 'Approvals', pendingCount], ['bookings', 'All bookings']]],
        ['Campus', [['resources', 'Resource inventory'], ['book', 'New booking'], ['maintenance', 'Maintenance']]]
      ]
    : [
        ['Workspace', [['overview', 'Dashboard'], ['resources', 'Browse resources'], ['book', 'New booking'], ['bookings', 'My bookings']]]
      ];

  const titles = {
    overview: [isAdmin ? 'Admin dashboard' : 'Dashboard', 'Live campus resource availability and reservation activity'],
    approvals: ['Approvals', 'Review pending requests with automatic conflict checks'],
    bookings: [isAdmin ? 'All bookings' : 'My bookings', 'Track statuses, review remarks, and manage reservations'],
    resources: [isAdmin ? 'Resource inventory' : 'Browse resources', 'Search campus labs, halls, and computing equipment'],
    book: ['New booking', 'Check occupied slots and reserve a time window'],
    maintenance: ['Maintenance', 'MongoDB-backed equipment inspection and telemetry logs']
  };

  const ctx = {
    user,
    isAdmin,
    resources,
    bookings,
    loading,
    logs,
    pick,
    setPick,
    reload,
    toast,
    pushLog,
    go: (p) => { setPage(p); setMenu(false); }
  };

  const Page = {
    overview: Overview,
    approvals: Approvals,
    bookings: Bookings,
    resources: Resources,
    book: Book,
    maintenance: Maintenance
  }[page] || Overview;

  return (
    <div className="app">
      {menu && <div className="drawer-backdrop" onClick={() => setMenu(false)} aria-hidden="true" />}
      <aside className={`side ${menu ? 'open' : ''}`}>
        <div className="side-head">
          <div className="logo">
            <div className="logo-mark">SC</div>
            <div>
              <b>Smart Campus</b>
              <span>{isAdmin ? 'Admin console' : 'Student portal'}</span>
            </div>
          </div>
          <button type="button" className="side-close" onClick={() => setMenu(false)} aria-label="Close navigation">✕</button>
        </div>

        <nav className="nav" aria-label="Main">
          {nav.map(([group, items]) => (
            <div key={group}>
              <div className="nav-group">{group}</div>
              {items.map(([key, label, count]) => (
                <button
                  key={key}
                  className={page === key ? 'on' : ''}
                  aria-current={page === key ? 'page' : undefined}
                  onClick={() => ctx.go(key)}
                >
                  <span>{label}</span>
                  {count > 0 && <span className="count">{count}</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="side-foot">
          <b>{user.full_name}</b>
          <span className="sm">{roleText(user.role_name)} · {user.email}</span>
          <button className="btn ghost small" onClick={() => logout(false)}>Sign out</button>
        </div>
      </aside>

      <div className="main">
        <header className="top">
          <div className="top-left">
            <button className="btn ghost small menu-btn" onClick={() => setMenu(!menu)} aria-label="Open menu">☰</button>
            <div>
              <h1>{titles[page][0]}</h1>
              <p>{titles[page][1]}</p>
            </div>
          </div>
          <div className="top-right">
            <span className={`pill ${health.mysql === null ? '' : health.mysql ? 'on' : 'off'}`}>
              <i />
              {health.mysql === null ? 'Connecting…' : health.mysql ? 'MySQL online' : 'Server offline'}
            </span>
            {isAdmin && (
              <span className={`pill ${health.mongo === null ? '' : health.mongo ? 'on' : 'warn'}`}>
                <i />
                {health.mongo === null ? 'MongoDB…' : health.mongo ? 'MongoDB online' : 'MongoDB offline'}
              </span>
            )}
            <button type="button" className="btn ghost small" onClick={reload} disabled={loading}>
              {loading ? 'Syncing…' : 'Refresh'}
            </button>
          </div>
        </header>

        <div className="content">
          <Page ctx={ctx} />
        </div>
      </div>

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.bad ? 'bad' : ''}`}>
            <span>{t.msg}</span>
            <button type="button" onClick={() => dismissToast(t.id)} aria-label="Dismiss notification">×</button>
          </div>
        ))}
      </div>
    </div>
  );
}
