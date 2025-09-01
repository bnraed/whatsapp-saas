'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accept, setAccept] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const t = localStorage.getItem('token');
    if (t) router.replace('/dashboard');
  }, [router]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!accept) {
      setErr('Veuillez accepter les Conditions et la Politique de confidentialité.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ name: fullName, companyName, email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      if (data.token) localStorage.setItem('token', data.token);
      if (data.user) localStorage.setItem('user', JSON.stringify(data.user));
      router.replace('/dashboard');
    } catch (e: any) {
      setErr(e.message || 'Inscription impossible');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-emerald-50 via-white to-emerald-50">
      {/* GRID plein écran, aucune max-width */}
      <div className="grid grid-cols-1 md:grid-cols-2 min-h-screen">

        {/* Colonne branding (garde le même visuel) */}
        <div className="hidden md:flex flex-col justify-between p-10 bg-gradient-to-b from-white to-emerald-50">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-medium">
              WhatsApp SaaS
            </div>
            <h1 className="mt-4 text-3xl font-semibold text-slate-900 leading-snug">
              Crée ton espace en 30 secondes.
            </h1>
            <p className="mt-2 text-slate-600">
              Centralise tes conversations WhatsApp, envoie des messages, suis les statuts et collabore avec ton équipe.
            </p>
          </div>
          <ul className="mt-10 space-y-3 text-sm text-slate-700">
            <li className="flex items-start gap-2"><span className="mt-1 h-1.5 w-1.5 rounded-full bg-emerald-500" /> Multi‑inbox moderne</li>
            <li className="flex items-start gap-2"><span className="mt-1 h-1.5 w-1.5 rounded-full bg-emerald-500" /> Envoi de templates & messages</li>
            <li className="flex items-start gap-2"><span className="mt-1 h-1.5 w-1.5 rounded-full bg-emerald-500" /> Webhook Meta prêt à l’emploi</li>
          </ul>
          <div className="text-[12px] text-slate-400">* Nécessite un numéro WhatsApp Cloud API actif.</div>
        </div>

        {/* Colonne formulaire (plein écran, scrollable si besoin) */}
        <div className="flex items-center justify-center bg-white/70 backdrop-blur p-6 md:p-10">
          <div className="w-full max-w-md">
            <div className="md:hidden mb-6">
              <h1 className="text-2xl font-semibold text-slate-900">Créer un compte</h1>
              <p className="text-slate-600 text-sm mt-1">Rejoins la plateforme en quelques clics.</p>
            </div>

            <form onSubmit={onSubmit} className="space-y-4">
              {err && (
                <div className="text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-md">
                  {err}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700">Nom & prénom</label>
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="Ex : Raed bn"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Entreprise</label>
                  <input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    required
                    className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="Ex : Nova Digital"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="vous@entreprise.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Mot de passe</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="••••••••"
                  />
                  <p className="text-xs text-slate-400 mt-1">6 caractères minimum.</p>
                </div>
              </div>

              <label className="flex items-start gap-3 text-sm text-slate-600">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  checked={accept}
                  onChange={(e) => setAccept(e.target.checked)}
                />
                <span>
                  J’accepte les <a className="underline hover:text-slate-900" href="#" onClick={(e)=>e.preventDefault()}>Conditions d’utilisation</a> et la{' '}
                  <a className="underline hover:text-slate-900" href="#" onClick={(e)=>e.preventDefault()}>Politique de confidentialité</a>.
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-emerald-600 text-white py-2.5 rounded-md hover:bg-emerald-700 disabled:opacity-60"
              >
                {loading ? 'Création du compte…' : 'Créer mon compte'}
              </button>

              <div className="text-center text-sm text-slate-600">
                Déjà un compte ?{' '}
                <a className="text-emerald-700 font-medium hover:underline" href="/login">
                  Se connecter
                </a>
              </div>
            </form>

            <div className="mt-8 border-t border-slate-100 pt-4 text-[12px] text-slate-400">
              Assistance : support@votre-domaine.com
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
