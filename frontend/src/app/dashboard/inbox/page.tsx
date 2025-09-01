'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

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

type Thread = {
  peer: string;
  lastMessageAt: string;
  lastText?: string;
  lastDirection: 'in' | 'out';
  lastStatus?: 'sent' | 'delivered' | 'read' | 'failed' | 'received';
  count: number;
  unread: number;
};

type Msg = {
  _id?: string;
  from: string;
  to?: string;
  direction: 'in' | 'out';
  text?: string;
  type: 'text' | 'image' | 'document' | 'audio' | 'video' | 'unknown';
  status: 'queued' | 'sent' | 'delivered' | 'read' | 'failed' | 'received';
  timestamp: string;
};

function fmtPhone(e164?: string) {
  if (!e164) return '—';
  return e164.startsWith('+') ? e164 : `+${e164}`;
}

export default function InboxPage() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [activePeer, setActivePeer] = useState<string>('');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState('');
  const [tplName, setTplName] = useState('hello_world');
  const [tplLang, setTplLang] = useState('fr_FR');
  const [tplVar1, setTplVar1] = useState('');

  const scrollerRef = useRef<HTMLDivElement>(null);

  const badge = (s: Msg['status']) => {
    const base = 'text-[10px] px-2 py-0.5 rounded border';
    switch (s) {
      case 'sent':
        return `${base} bg-blue-50 text-blue-700 border-blue-200`;
      case 'delivered':
        return `${base} bg-emerald-50 text-emerald-700 border-emerald-200`;
      case 'read':
        return `${base} bg-purple-50 text-purple-700 border-purple-200`;
      case 'failed':
        return `${base} bg-red-50 text-red-700 border-red-200`;
      case 'received':
      default:
        return `${base} bg-gray-50 text-gray-600 border-gray-200`;
    }
  };

  // Scroll bottom à chaque changement de messages
  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  // Charger threads
  const loadThreads = async () => {
    try {
      const data = await apiFetch<{ items: Thread[] }>(
        `${API_BASE}/api/messages/threads`,
      );
      const items = data.items || [];
      setThreads(items);

      // garder le thread actif s'il existe, sinon prendre le plus récent
      if (!activePeer) {
        if (items.length) setActivePeer(items[0].peer);
      } else if (!items.find((t) => t.peer === activePeer) && items.length) {
        setActivePeer(items[0].peer);
      }
    } catch (e: any) {
      console.error('threads:', e.message);
    }
  };

  // Charger messages d'un thread
  const loadMessages = async () => {
    if (!activePeer) return;
    setLoadingThread(true);
    try {
      const data = await apiFetch<{ items: Msg[] }>(
        `${API_BASE}/api/messages/thread/${encodeURIComponent(
          activePeer,
        )}?limit=200`,
      );
      setMessages(data.items || []);

      // mark as read (important: body non vide)
      await apiFetch(
        `${API_BASE}/api/messages/thread/${encodeURIComponent(
          activePeer,
        )}/mark-read`,
        {
          method: 'POST',
          body: JSON.stringify({ ok: true }),
        },
      );

      // rafraîchir les threads pour mettre unread à jour
      loadThreads();
    } catch (e: any) {
      console.error('load messages:', e.message);
    } finally {
      setLoadingThread(false);
    }
  };

  // Poll threads
  useEffect(() => {
    loadThreads();
    const i = setInterval(loadThreads, 5000);
    return () => clearInterval(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll messages pour le thread actif
  useEffect(() => {
    if (!activePeer) return;
    loadMessages();
    const i = setInterval(loadMessages, 5000);
    return () => clearInterval(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePeer]);

  // Envoyer texte (optimistic UI)
  const onSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!activePeer || !body) return;

    const optimistic: Msg = {
      _id: `tmp-${Date.now()}`,
      from: '', // ton numéro pro est côté backend
      to: activePeer,
      direction: 'out',
      type: 'text',
      text: body,
      status: 'sent',
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setText('');
    setSending(true);

    try {
      await apiFetch(`${API_BASE}/api/messages/send`, {
        method: 'POST',
        body: JSON.stringify({ to: activePeer, message: body }),
      });
      // on laisse le polling remettre l’état exact (delivered/read)
    } catch (e: any) {
      // marquer le dernier optimistic en failed si erreur
      setMessages((prev) =>
        prev.map((m) =>
          m._id === optimistic._id ? { ...m, status: 'failed' } : m,
        ),
      );
      alert(e.message);
    } finally {
      setSending(false);
    }
  };

  // Envoyer template (ouvrir session 24h)
  const onOpenSession = async () => {
    if (!activePeer || !tplName) return;
    try {
      const components =
        tplVar1.trim().length > 0
          ? [{ type: 'body', parameters: [{ type: 'text', text: tplVar1 }] }]
          : undefined;

      await apiFetch(`${API_BASE}/api/messages/send-template`, {
        method: 'POST',
        body: JSON.stringify({
          to: activePeer,
          template: tplName,
          language: tplLang,
          components,
        }),
      });

      loadMessages();
    } catch (e: any) {
      alert(e.message);
    }
  };

  // Découpage par jour
  const messagesByDay = useMemo(() => {
    const map = new Map<string, Msg[]>();
    for (const m of messages) {
      const key = new Date(m.timestamp).toDateString();
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(m);
    }
    return Array.from(map.entries()).map(([day, msgs]) => ({ day, msgs }));
  }, [messages]);

  return (
    <div className="flex h-[calc(100vh-6rem)] gap-4">
      {/* Threads */}
      <aside className="w-80 bg-white border rounded-lg overflow-hidden flex flex-col">
        <div className="p-3 border-b font-semibold">Conversations</div>
        <div className="flex-1 overflow-auto divide-y">
          {threads.map((t) => (
            <button
              key={t.peer}
              onClick={() => setActivePeer(t.peer)}
              className={`w-full text-left p-3 hover:bg-gray-50 ${
                activePeer === t.peer ? 'bg-emerald-50' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="font-mono">{fmtPhone(t.peer)}</div>
                {t.unread > 0 && (
                  <span className="text-xs bg-red-500 text-white rounded-full px-2 py-0.5">
                    {t.unread}
                  </span>
                )}
              </div>
              <div className="text-xs text-gray-500 truncate">
                {t.lastText || '—'}
              </div>
              <div className="text-[10px] text-gray-400">
                {new Date(t.lastMessageAt).toLocaleString()}
              </div>
            </button>
          ))}
          {threads.length === 0 && (
            <div className="p-6 text-center text-gray-500">
              Aucune conversation
            </div>
          )}
        </div>
      </aside>

      {/* Messages */}
      <section className="flex-1 bg-white border rounded-lg flex flex-col">
        <div className="p-3 border-b">
          <div className="font-semibold">
            Chat avec <span className="font-mono">{fmtPhone(activePeer)}</span>
          </div>
        </div>

        <div ref={scrollerRef} className="flex-1 overflow-auto p-4 space-y-4">
          {loadingThread ? (
            <div className="text-center text-gray-500 mt-10">Chargement…</div>
          ) : messages.length === 0 ? (
            <div className="text-center text-gray-500 mt-10">
              Aucun message
            </div>
          ) : (
            messagesByDay.map(({ day, msgs }) => (
              <div key={day} className="space-y-2">
                <div className="text-center text-[11px] text-gray-400">
                  — {day} —
                </div>
                {msgs.map((m) => (
                  <div
                    key={m._id ?? `${m.timestamp}-${m.text}`}
                    className={`max-w-[70%] ${
                      m.direction === 'out' ? 'ml-auto' : ''
                    }`}
                  >
                    <div
                      className={`rounded-lg p-2 border ${
                        m.direction === 'out'
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-gray-50 border-gray-200'
                      }`}
                    >
                      {m.text || (
                        <span className="text-gray-400 italic">({m.type})</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[10px] text-gray-400">
                        {new Date(m.timestamp).toLocaleString()}
                      </span>
                      <span className={badge(m.status)}>{m.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        {/* Composer + Template */}
        <div className="p-3 border-t space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-xs text-gray-600">Template</label>
              <input
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                className="w-full border rounded px-2 py-1"
              />
            </div>
            <div>
              <label className="text-xs text-gray-600">Langue</label>
              <input
                value={tplLang}
                onChange={(e) => setTplLang(e.target.value)}
                className="w-full border rounded px-2 py-1"
              />
            </div>
            <div>
              <label className="text-xs text-gray-600">Variable 1</label>
              <input
                value={tplVar1}
                onChange={(e) => setTplVar1(e.target.value)}
                className="w-full border rounded px-2 py-1"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={onOpenSession}
              disabled={!activePeer}
              className="px-4 py-2 rounded-md bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              Ouvrir la session (template)
            </button>

            <form onSubmit={onSend} className="flex-1 flex gap-2">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  activePeer ? 'Écrire un message…' : 'Sélectionne une conversation…'
                }
                disabled={!activePeer}
                className="flex-1 border rounded-md px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-gray-50"
              />
              <button
                type="submit"
                disabled={!activePeer || sending || !text.trim()}
                className="px-4 py-2 rounded-md bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {sending ? 'Envoi…' : 'Envoyer'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
