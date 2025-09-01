'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Si token présent => go dashboard
  useEffect(() => {
    const t = localStorage.getItem('token');
    if (t) router.replace('/dashboard');
  }, [router]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);

      if (remember) {
        localStorage.setItem('token', data.token);
      } else {
        sessionStorage.setItem('token', data.token);
      }
      if (data.user) localStorage.setItem('user', JSON.stringify(data.user));

      router.replace('/dashboard');
    } catch (e: any) {
      setErr(e.message || 'Erreur de connexion');
    } finally {
      setLoading(false);
    }
  };

  return (
    // 🔥 Full-screen sans marges : colle la page au viewport
    <div className="fixed inset-0 isolate">
      {/* Fond en dégradé + halos */}
      <div className="absolute inset-0 bg-gradient-to-br from-emerald-100 via-white to-sky-100" />
      <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-emerald-300/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-sky-300/30 blur-3xl" />

      {/* Contenu en grille responsive, 2 colonnes dès md */}
      <div className="relative z-10 grid min-h-screen w-full grid-cols-1 md:grid-cols-2">
        {/* Colonne gauche : hero / marketing */}
        <aside className="hidden md:flex flex-col justify-center px-10 lg:px-16">
          <div className="flex items-center gap-3 mb-10">
            <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white grid place-items-center font-bold">W</div>
            <span className="text-xl font-semibold text-gray-900">WhatsApp SaaS</span>
          </div>

          <h1 className="text-4xl lg:text-5xl font-extrabold leading-tight text-gray-900">
            Pilote tes conversations<br />
            <span className="text-emerald-600">au même endroit.</span>
          </h1>
          <p className="mt-5 text-gray-600">
            Centralise, envoie et reçois tes messages WhatsApp Business dans une
            interface claire, rapide, et collaborative.
          </p>

          <div className="mt-8 rounded-2xl border border-emerald-200/60 bg-white/60 p-4 shadow-sm backdrop-blur">
            <div className="flex items-start gap-3">
              <div className="mt-1 h-8 w-8 rounded-lg bg-emerald-100 text-emerald-700 grid place-items-center">💬</div>
              <div>
                <div className="font-semibold text-gray-900">Inbox unifiée</div>
                <div className="text-sm text-gray-600">
                  Toutes tes conversations WhatsApp, en quasi temps réel.
                </div>
              </div>
            </div>
          </div>

          <footer className="mt-12 text-xs text-gray-500">
            © {new Date().getFullYear()} WhatsApp SaaS. Tous droits réservés.
          </footer>
        </aside>

        {/* Colonne droite : carte de login */}
        <main className="flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md rounded-2xl bg-white/90 p-8 shadow-xl backdrop-blur">
            <h2 className="text-3xl font-bold text-gray-900">Connexion</h2>
            <p className="mt-1 text-sm text-gray-600">
              Ravi de te revoir. Connecte-toi pour continuer.
            </p>

            <form onSubmit={onSubmit} className="mt-8 space-y-4">
              {err && (
                <div className="text-sm text-red-700 bg-red-50 border border-red-200 p-2 rounded-md">
                  {err}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">Adresse e‑mail</label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 pr-10 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                    placeholder="you@company.com"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">✉️</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-gray-700">Mot de passe</label>
                  <button
                    type="button"
                    onClick={() => alert('Demande de réinitialisation à implémenter')}
                    className="text-xs text-gray-500 hover:text-gray-700"
                  >
                    Mot de passe oublié ?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 pr-10 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    aria-label="Afficher / masquer le mot de passe"
                  >
                    {showPwd ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-sm text-gray-600">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                  />
                  Se souvenir de moi
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 font-medium text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {loading ? 'Connexion…' : 'Se connecter →'}
              </button>
            </form>

            <div className="mt-6 text-center text-sm text-gray-600">
              Pas de compte ?{' '}
              <button
                onClick={() => router.push('/register')}
                className="font-medium text-emerald-700 hover:underline"
              >
                Créer un compte
              </button>
            </div>

            <div className="mt-4 text-center">
              <button
                onClick={() => router.push('/')}
                className="text-xs text-gray-500 hover:text-gray-700"
              >
                ← Retour à l’accueil
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
