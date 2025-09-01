'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  MessageSquare,
  Settings,
  Users,
  LogOut,
  Plus,
  Upload,
  Search,
  ChevronDown,
  Circle,
} from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const getToken = () =>
  typeof window === 'undefined' ? '' : localStorage.getItem('token') || '';

async function apiFetch<T>(url: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
      ...(opts.headers || {}),
    },
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as any)?.error || `HTTP ${res.status}`);
  return data as T;
}

type ThreadRow = { peer: string; unread: number; lastMessageAt: string };

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  // guard client simple
  useEffect(() => {
    const t = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!t) router.replace('/login');
  }, [router]);

  // ===== KPIs pour le layout =====
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [contactsTotal, setContactsTotal] = useState<number | null>(null);
  const [lastActivityAt, setLastActivityAt] = useState<Date | null>(null);
  const activityHealthy = useMemo(() => {
    if (!lastActivityAt) return false;
    const now = Date.now();
    return now - lastActivityAt.getTime() <= 24 * 60 * 60 * 1000; // < 24h
  }, [lastActivityAt]);

  const refreshKpis = async () => {
    try {
      // Threads -> unread total & last activity
      const thr = await apiFetch<{ items: ThreadRow[] }>(`${API_BASE}/api/messages/threads`);
      const unread = (thr.items || []).reduce((sum, r) => sum + (r.unread || 0), 0);
      setUnreadTotal(unread);
      const latest = (thr.items || [])
        .map((r) => new Date(r.lastMessageAt).getTime())
        .sort((a, b) => b - a)[0];
      setLastActivityAt(latest ? new Date(latest) : null);
    } catch {
      setUnreadTotal(0);
      setLastActivityAt(null);
    }
    try {
      // Contacts total
      const qs = new URLSearchParams({ page: '1', limit: '1' });
      const c = await apiFetch<{ total: number }>(`${API_BASE}/api/contacts?${qs.toString()}`);
      setContactsTotal(c.total ?? null);
    } catch {
      setContactsTotal(null);
    }
  };

  useEffect(() => {
    refreshKpis();
    const t = setInterval(refreshKpis, 10000);
    return () => clearInterval(t);
  }, []);

  // ===== UI helpers =====
  const isActive = (href: string) =>
    pathname === href || (href !== '/dashboard' && pathname.startsWith(href));

  const logout = () => {
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    } catch {}
    // replace pour éviter back sur une page protégée
    router.replace('/login');
  };

  // quick search
  const [q, setQ] = useState('');
  const onQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const num = q.trim();
    if (!num) return;
    router.push(`/dashboard/inbox?new=${encodeURIComponent(num)}`);
    setQ('');
  };

  // Menu utilisateur (au clic)
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!userMenuRef.current) return;
      if (!userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const menuTop = [
    { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { label: 'Inbox', href: '/dashboard/inbox', icon: MessageSquare, badge: unreadTotal },
    { label: 'Messages', href: '/dashboard/messages', icon: MessageSquare },
  ];
  const menuBottom = [
    { label: 'Contacts', href: '/dashboard/contacts', icon: Users, meta: contactsTotal ?? undefined },
    { label: 'Paramètres', href: '/dashboard/settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-screen w-72 bg-white shadow-lg flex flex-col">
        <div className="px-6 py-5 border-b">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-emerald-600">WhatsApp SaaS</h1>
              <p className="text-[11px] text-gray-500 -mt-0.5">Plateforme multi‑locataires</p>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] border ${
                activityHealthy
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-gray-50 text-gray-600 border-gray-200'
              }`}
              title={
                lastActivityAt
                  ? `Dernière activité: ${lastActivityAt.toLocaleString()}`
                  : 'Aucune activité récente'
              }
            >
              <Circle size={8} className={activityHealthy ? 'fill-emerald-500 text-emerald-500' : 'fill-gray-400 text-gray-400'} />
              {activityHealthy ? 'Actif <24h' : 'En veille'}
            </span>
          </div>

          {/* recherche rapide */}
          <form onSubmit={onQuickSearch} className="mt-4 relative">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full rounded-md border border-gray-300 pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
              placeholder="Rechercher un n° (+216...)"
            />
            <Search size={16} className="absolute left-2.5 top-2.5 text-gray-400" />
          </form>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
          <div>
            <div className="px-3 text-[11px] uppercase tracking-wider text-gray-400 mb-2">Général</div>
            {menuTop.map(({ label, href, icon: Icon, badge }) => (
              <Link
                key={href}
                href={href}
                className={[
                  'flex items-center justify-between rounded-md px-3 py-2 text-sm transition',
                  isActive(href)
                    ? 'bg-emerald-100 text-emerald-700 font-medium'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-emerald-700',
                ].join(' ')}
              >
                <span className="inline-flex items-center gap-3">
                  <Icon size={18} />
                  {label}
                </span>
                {badge ? (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-red-500 text-white">
                    {badge > 99 ? '99+' : badge}
                  </span>
                ) : null}
              </Link>
            ))}
          </div>

          <div>
            <div className="px-3 text-[11px] uppercase tracking-wider text-gray-400 mb-2">Ressources</div>
            {menuBottom.map(({ label, href, icon: Icon, meta }) => (
              <Link
                key={href}
                href={href}
                className={[
                  'flex items-center justify-between rounded-md px-3 py-2 text-sm transition',
                  isActive(href)
                    ? 'bg-emerald-100 text-emerald-700 font-medium'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-emerald-700',
                ].join(' ')}
              >
                <span className="inline-flex items-center gap-3">
                  <Icon size={18} />
                  {label}
                </span>
                {typeof meta === 'number' ? (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
                    {meta}
                  </span>
                ) : null}
              </Link>
            ))}
          </div>
        </nav>

        <div className="p-4 border-t">
          <button
            onClick={logout}
            className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-red-500 text-white px-4 py-2 text-sm font-medium hover:bg-red-600 transition"
          >
            <LogOut size={18} />
            Déconnexion
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="ml-72 min-h-screen flex flex-col">
        {/* Header */}
        <header className="h-16 bg-white shadow-sm flex items-center justify-between px-6">
          <div>
            <h2 className="text-lg font-semibold text-gray-800">
              {(() => {
                if (pathname.startsWith('/dashboard/messages')) return 'Messages';
                if (pathname.startsWith('/dashboard/contacts')) return 'Contacts';
                if (pathname.startsWith('/dashboard/settings')) return 'Paramètres';
                if (pathname.startsWith('/dashboard/inbox')) return 'Inbox';
                return 'Tableau de bord';
              })()}
            </h2>
            <p className="text-xs text-gray-500">
              {activityHealthy
                ? 'WhatsApp Cloud actif · suivi en temps réel'
                : 'Connecte / utilise un template pour initier l’activité'}
            </p>
          </div>

          {/* Actions rapides */}
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/inbox?new=1"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-emerald-600 text-white text-sm hover:bg-emerald-700"
              title="Démarrer une conversation"
            >
              <Plus size={16} />
              Nouvelle conv.
            </Link>
            <Link
              href="/dashboard/contacts"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-md border text-sm hover:bg-gray-50"
              title="Importer ou gérer vos contacts"
            >
              <Upload size={16} />
              Importer
            </Link>
            <Link
              href="/dashboard/settings"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-md border text-sm hover:bg-gray-50"
              title="Configurer WhatsApp Cloud"
            >
              <Settings size={16} />
              Paramètres
            </Link>

            {/* Compte (menu au clic) */}
            <div ref={userMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                onKeyDown={(e) => e.key === 'Escape' && setUserMenuOpen(false)}
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                className="ml-2 inline-flex items-center gap-2 rounded-full border px-2 py-1.5 hover:bg-gray-50"
              >
                <div className="w-8 h-8 rounded-full bg-emerald-500 text-white grid place-items-center text-sm font-bold">
                  {typeof window !== 'undefined'
                    ? (JSON.parse(localStorage.getItem('user') || '{}')?.name || 'U')
                        .toString()
                        .trim()
                        .charAt(0)
                        .toUpperCase()
                    : 'U'}
                </div>
                <ChevronDown size={16} className="text-gray-500" />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-44 rounded-md border bg-white shadow-md overflow-hidden z-50"
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      // plus tard : router.push('/dashboard/account')
                      setUserMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                    role="menuitem"
                  >
                    Mon compte (bientôt)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      logout();
                    }}
                    className="w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                    role="menuitem"
                  >
                    Déconnexion
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
