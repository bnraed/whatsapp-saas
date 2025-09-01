'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

// ApexCharts (SSR off)
const Chart = dynamic(() => import('react-apexcharts'), { ssr: false });

type Period = 'week' | 'month' | 'year';

export default function DashboardPage() {
  const [period, setPeriod] = useState<Period>('week');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [loading, setLoading] = useState(false); // prêt si tu branches à une API

  // --------- Données mock (remplace par tes vraies métriques) ---------
  const stats = useMemo(
    () => [
      { label: 'Messages envoyés', value: period === 'week' ? 1240 : period === 'month' ? 18640 : 212_300, delta: '+12%' },
      { label: 'Campagnes actives', value: period === 'week' ? 8 : period === 'month' ? 32 : 210, delta: '+3%' },
      { label: 'Utilisateurs', value: period === 'week' ? 15 : period === 'month' ? 54 : 320, delta: '+6%' },
    ],
    [period]
  );

  const lineData = useMemo(() => {
    if (period === 'week') return [200, 400, 350, 500, 700, 600, 800];
    if (period === 'month') return [1000, 1200, 1500, 1300, 1400, 1800, 1700, 1900, 2100, 2200, 2300, 2500];
    return [5000, 7000, 8000, 7500, 9000, 9500, 10000, 11000, 11500, 12000, 12500, 13000];
  }, [period]);

  const lineCats = useMemo(() => {
    if (period === 'week') return ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    if (period === 'month') return ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'];
    return Array.from({ length: 12 }, (_, i) => `M${i + 1}`);
  }, [period]);

  const pieSeries = useMemo(() => {
    if (period === 'week') return [70, 20, 10];
    if (period === 'month') return [600, 300, 100];
    return [7000, 2000, 500];
  }, [period]);

  const barSeries = useMemo(() => {
    if (period === 'week') return [{ name: 'Actives', data: [8] }, { name: 'Terminées', data: [12] }];
    if (period === 'month') return [{ name: 'Actives', data: [30] }, { name: 'Terminées', data: [45] }];
    return [{ name: 'Actives', data: [200] }, { name: 'Terminées', data: [350] }];
  }, [period]);

  // --------- Options Apex (thème cohérent / pro) ---------
  const baseTheme = {
    chart: {
      foreColor: '#334155', // slate-700
      toolbar: { show: false },
      animations: { enabled: true, easing: 'easeinout', speed: 500 },
    },
    grid: { borderColor: '#e5e7eb' }, // gray-200
    dataLabels: { enabled: false },
    tooltip: { theme: 'light' as const },
  };

  const lineOptions = {
    ...baseTheme,
    stroke: { curve: 'smooth', width: 3 },
    xaxis: { categories: lineCats, axisBorder: { color: '#e5e7eb' }, axisTicks: { color: '#e5e7eb' } },
    yaxis: { labels: { formatter: (v: number) => Intl.NumberFormat().format(v) } },
    colors: ['#10b981'], // emerald-500
  };
  const lineSeries = [{ name: 'Messages', data: lineData }];

  const pieOptions = {
    ...baseTheme,
    labels: ['Envoyés', 'Lus', 'Échoués'],
    colors: ['#3b82f6', '#10b981', '#ef4444'], // blue/emerald/red
    legend: { position: 'bottom' as const },
  };

  const barOptions = {
    ...baseTheme,
    xaxis: { categories: ['Campagnes'], axisBorder: { color: '#e5e7eb' }, axisTicks: { color: '#e5e7eb' } },
    plotOptions: { bar: { borderRadius: 6, columnWidth: '38%' } },
    colors: ['#10b981', '#94a3b8'], // emerald-500, slate-400
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-50 to-white border border-emerald-100 p-6 md:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold text-slate-900">Tableau de bord</h1>
          <p className="text-slate-500 mt-1">
            Suivi en temps réel de tes messages, campagnes et performances.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-md border border-slate-200 hover:bg-slate-50"
          >
            Actualiser
          </button>
          <button
            className="px-4 py-2 rounded-md bg-emerald-600 text-white hover:bg-emerald-700"
            onClick={() => alert('Export CSV à brancher')}
          >
            Exporter CSV
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.map((s, i) => (
          <div
            key={i}
            className="bg-white/90 backdrop-blur rounded-xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition"
          >
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium text-slate-500">{s.label}</div>
              <div className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {s.delta}
              </div>
            </div>
            <div className="mt-2 text-3xl font-semibold text-slate-900">
              {Intl.NumberFormat().format(s.value)}
            </div>
            <div className="mt-3 h-[3px] bg-slate-100 rounded">
              <div className="h-[3px] rounded bg-emerald-500" style={{ width: `${Math.min(100, (i + 1) * 28)}%` }} />
            </div>
          </div>
        ))}
      </div>

      {/* Filtres */}
      <div className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Segmented control */}
        <div className="inline-flex rounded-lg border border-slate-200 p-1 bg-slate-50">
          {(['week', 'month', 'year'] as Period[]).map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={
                'px-4 py-2 text-sm rounded-md transition ' +
                (period === p
                  ? 'bg-white shadow border border-slate-200 text-slate-900'
                  : 'text-slate-600 hover:text-slate-800')
              }
            >
              {p === 'week' ? 'Semaine' : p === 'month' ? 'Mois' : 'Année'}
            </button>
          ))}
        </div>

        {/* Date range */}
        <div className="flex items-center gap-2">
          <DatePicker
            selected={startDate}
            onChange={d => setStartDate(d)}
            selectsStart
            startDate={startDate}
            endDate={endDate}
            placeholderText="Date début"
            className="border border-slate-200 rounded-md px-3 py-2 text-sm w-[160px]"
          />
          <span className="text-slate-400">—</span>
          <DatePicker
            selected={endDate}
            onChange={d => setEndDate(d)}
            selectsEnd
            startDate={startDate}
            endDate={endDate}
            minDate={startDate || undefined}
            placeholderText="Date fin"
            className="border border-slate-200 rounded-md px-3 py-2 text-sm w-[160px]"
          />
          <button
            onClick={() => { setStartDate(null); setEndDate(null); }}
            className="px-3 py-2 text-sm rounded-md border border-slate-200 hover:bg-slate-50"
            title="Réinitialiser la période"
          >
            Réinitialiser
          </button>
        </div>
      </div>

      {/* Graphiques */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Panel title={`Messages envoyés (${period === 'week' ? 'semaine' : period === 'month' ? 'mois' : 'année'})`} loading={loading}>
          <Chart options={lineOptions as any} series={lineSeries as any} type="line" height={320} />
        </Panel>

        <Panel title="Répartition des messages" loading={loading}>
          <Chart options={pieOptions as any} series={pieSeries as any} type="donut" height={320} />
        </Panel>
      </div>

      <Panel title="Campagnes" loading={loading}>
        <Chart options={barOptions as any} series={barSeries as any} type="bar" height={320} />
      </Panel>
    </div>
  );
}

/* ---------- Composant Panel (titre + skeleton + carte) ---------- */
function Panel({
  title,
  children,
  loading,
}: {
  title: string;
  children: React.ReactNode;
  loading?: boolean;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
        <span className="text-xs text-slate-400">Aperçu</span>
      </div>
      {loading ? (
        <div className="animate-pulse">
          <div className="h-64 rounded-lg bg-slate-100" />
        </div>
      ) : (
        children
      )}
    </div>
  );
}
