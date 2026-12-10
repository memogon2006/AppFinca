import React, { useState, useMemo } from 'react';
import {
  History,
  Scale,
  Calendar,
  Search,
  TrendingUp,
  TrendingDown,
  Zap,
  Trash2,
  Eye,
  MessageCircle,
  Users,
  Layers,
  ChevronDown,
  ChevronUp,
  Filter
} from 'lucide-react';
import { formatDate, formatNumber } from '../../services/calculations';
import {
  getQuickWeighingEntries,
  getLatestQuickWeighingByAnimal,
  getQuickWeighSessionsByDate
} from '../../services/quickWeighHistoryService';

export function QuickWeighHistoryPanel({
  cattle = [],
  weighings = [],
  onSelectAnimal,
  onDeleteWeight,
  currentAnimalId = null,
  compact = false,
  farmName = 'Finca Ganadera'
}) {
  const [subTab, setSubTab] = useState('latest'); // 'latest' | 'sessions' | 'all'
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDateFilter, setSelectedDateFilter] = useState('');
  const [expandedSessionDate, setExpandedSessionDate] = useState(null);

  const allQuickEntries = useMemo(
    () => getQuickWeighingEntries(weighings, cattle),
    [weighings, cattle]
  );

  const latestByAnimal = useMemo(
    () => getLatestQuickWeighingByAnimal(weighings, cattle),
    [weighings, cattle]
  );

  const sessionsByDate = useMemo(
    () => getQuickWeighSessionsByDate(weighings, cattle),
    [weighings, cattle]
  );

  const availableDates = useMemo(
    () => sessionsByDate.map(s => s.date).filter(d => d && d !== 'Sin fecha'),
    [sessionsByDate]
  );

  const filterEntry = (entry) => {
    if (selectedDateFilter && entry.date !== selectedDateFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      const matchTag = String(entry.tagNumber || '').toLowerCase().includes(q);
      const matchName = String(entry.animalName || '').toLowerCase().includes(q);
      const matchBatch = String(entry.batch || '').toLowerCase().includes(q);
      const matchBrand = String(entry.ironBrand || '').toLowerCase().includes(q);
      const matchOwner = String(entry.owner || '').toLowerCase().includes(q);
      const matchDate = formatDate(entry.date).toLowerCase().includes(q) || String(entry.date).includes(q);
      return matchTag || matchName || matchBatch || matchBrand || matchOwner || matchDate;
    }
    return true;
  };

  const filteredLatest = useMemo(
    () => latestByAnimal.filter(filterEntry),
    [latestByAnimal, searchTerm, selectedDateFilter]
  );

  const filteredAll = useMemo(
    () => allQuickEntries.filter(filterEntry),
    [allQuickEntries, searchTerm, selectedDateFilter]
  );

  const filteredSessions = useMemo(() => {
    return sessionsByDate
      .filter(s => !selectedDateFilter || s.date === selectedDateFilter)
      .map(s => ({
        ...s,
        entries: s.entries.filter(e => {
          if (!searchTerm.trim()) return true;
          const q = searchTerm.toLowerCase().trim();
          return (
            String(e.tagNumber || '').toLowerCase().includes(q) ||
            String(e.animalName || '').toLowerCase().includes(q) ||
            String(e.batch || '').toLowerCase().includes(q) ||
            String(e.ironBrand || '').toLowerCase().includes(q)
          );
        })
      }))
      .filter(s => s.entries.length > 0);
  }, [sessionsByDate, searchTerm, selectedDateFilter]);

  const summaryMetrics = useMemo(() => {
    const count = latestByAnimal.length;
    const totalBiomass = latestByAnimal.reduce((acc, item) => acc + (item.weight || 0), 0);
    const avgWeight = count > 0 ? totalBiomass / count : 0;
    const latestSession = sessionsByDate[0] || null;
    return {
      count,
      totalRecords: allQuickEntries.length,
      totalBiomass: Math.round(totalBiomass * 10) / 10,
      avgWeight: Math.round(avgWeight * 10) / 10,
      latestSession,
    };
  }, [latestByAnimal, allQuickEntries, sessionsByDate]);

  const handleShareWhatsApp = (entriesToShare, titleLabel) => {
    if (!entriesToShare || entriesToShare.length === 0) return;
    const totalKg = entriesToShare.reduce((acc, e) => acc + (e.weight || 0), 0);
    const avgKg = entriesToShare.length > 0 ? totalKg / entriesToShare.length : 0;

    let msg = `⚖️ *HISTORIAL BÁSCULA RÁPIDA - ${String(farmName).toUpperCase()}*\n`;
    msg += `📋 *Vista:* ${titleLabel}\n`;
    msg += `🐄 *Animales:* ${entriesToShare.length} | *Promedio:* ${formatNumber(avgKg, 1)} kg | *Biomasa:* ${formatNumber(totalKg, 0)} kg\n\n`;

    entriesToShare.slice(0, 30).forEach((e, idx) => {
      const diffTxt =
        e.diffKg !== null
          ? ` (${e.diffKg >= 0 ? '+' : ''}${e.diffKg} kg)`
          : '';
      msg += `${idx + 1}. *#${e.tagNumber}*${e.animalName ? ` (${e.animalName})` : ''} ➔ *${e.weight} kg*${diffTxt} • ${formatDate(e.date)}\n`;
    });

    if (entriesToShare.length > 30) {
      msg += `\n... y ${entriesToShare.length - 30} animales más.\n`;
    }
    msg += `\n_Generado desde Báscula Rápida - App Ganadera._`;

    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
  };

  if (allQuickEntries.length === 0) {
    return (
      <div className="p-6 sm:p-8 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
        <Scale className="w-8 h-8 text-slate-400 mx-auto" />
        <p className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-200">
          Aún no hay pesajes registrados en Báscula Rápida
        </p>
        <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Cuando registres pesos desde el módulo de <strong>Báscula Rápida</strong>, aparecerán automáticamente aquí con la fecha, el peso exacto y la ganancia frente al pesaje anterior.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* KPIs resumen */}
      <div className={`grid grid-cols-2 ${compact ? 'sm:grid-cols-4' : 'lg:grid-cols-4'} gap-2.5 sm:gap-3`}>
        <div className="p-3 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60">
          <span className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-400 block">
            Animales Pesados
          </span>
          <p className="text-lg sm:text-xl font-black text-emerald-950 dark:text-white mt-0.5">
            {summaryMetrics.count}
          </p>
          <span className="text-[10px] font-bold text-emerald-700/80 dark:text-emerald-300/80">
            {summaryMetrics.totalRecords} {summaryMetrics.totalRecords === 1 ? 'registro' : 'registros'} en báscula
          </span>
        </div>

        <div className="p-3 rounded-2xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60">
          <span className="text-[10px] font-black uppercase text-blue-700 dark:text-blue-400 block">
            Última Jornada
          </span>
          <p className="text-base sm:text-lg font-black text-blue-950 dark:text-white mt-0.5">
            {summaryMetrics.latestSession ? formatDate(summaryMetrics.latestSession.date) : '-'}
          </p>
          <span className="text-[10px] font-bold text-blue-700/80 dark:text-blue-300/80">
            {summaryMetrics.latestSession ? `${summaryMetrics.latestSession.animalCount} bovinos ese día` : ''}
          </span>
        </div>

        <div className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60">
          <span className="text-[10px] font-black uppercase text-amber-700 dark:text-amber-400 block">
            Peso Promedio
          </span>
          <p className="text-lg sm:text-xl font-black text-amber-950 dark:text-white mt-0.5">
            {formatNumber(summaryMetrics.avgWeight, 1)} <span className="text-xs font-bold">kg</span>
          </p>
          <span className="text-[10px] font-bold text-amber-700/80 dark:text-amber-300/80">
            Último peso por bovino
          </span>
        </div>

        <div className="p-3 rounded-2xl bg-purple-50/80 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/60">
          <span className="text-[10px] font-black uppercase text-purple-700 dark:text-purple-400 block">
            Biomasa Pesada
          </span>
          <p className="text-lg sm:text-xl font-black text-purple-950 dark:text-white mt-0.5">
            {formatNumber(summaryMetrics.totalBiomass, 0)} <span className="text-xs font-bold">kg</span>
          </p>
          <span className="text-[10px] font-bold text-purple-700/80 dark:text-purple-300/80">
            Suma de últimos pesajes
          </span>
        </div>
      </div>

      {/* Controles: Sub-pestañas, buscador, filtro de fecha y WhatsApp */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setSubTab('latest')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                subTab === 'latest'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Último Peso por Animal ({latestByAnimal.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('sessions')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                subTab === 'sessions'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Por Jornada ({sessionsByDate.length})</span>
            </button>

            {!compact && (
              <button
                type="button"
                onClick={() => setSubTab('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                  subTab === 'all'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Bitácora Completa ({allQuickEntries.length})</span>
              </button>
            )}
          </div>

          {!compact && (
            <button
              type="button"
              onClick={() =>
                handleShareWhatsApp(
                  subTab === 'all' ? filteredAll : filteredLatest,
                  selectedDateFilter ? `Jornada ${formatDate(selectedDateFilter)}` : 'Últimos Pesos Registrados'
                )
              }
              className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Enviar por WhatsApp</span>
            </button>
          )}
        </div>

        {/* Buscador y Filtro por Fecha */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por chapa, lote, hierro o dueño..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {availableDates.length > 0 && (
            <div className="relative flex items-center">
              <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <select
                value={selectedDateFilter}
                onChange={(e) => setSelectedDateFilter(e.target.value)}
                className="w-full sm:w-auto pl-8 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="">📅 Todas las jornadas ({availableDates.length})</option>
                {availableDates.map(d => (
                  <option key={d} value={d}>
                    Jornada: {formatDate(d)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* VISTA 1: ÚLTIMO PESO POR ANIMAL */}
      {subTab === 'latest' && (
        <div className={`overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm ${compact ? 'max-h-[340px] overflow-y-auto' : ''}`}>
          {filteredLatest.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 font-bold">
              No hay animales que coincidan con el filtro seleccionado.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 uppercase text-[10px] font-black text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 sticky top-0 z-10">
                <tr>
                  <th className="p-2.5 sm:p-3">Bovino / Chapa</th>
                  <th className="p-2.5 sm:p-3">Lote / Hierro</th>
                  <th className="p-2.5 sm:p-3">Fecha Últ. Pesaje</th>
                  <th className="p-2.5 sm:p-3">Último Peso</th>
                  <th className="p-2.5 sm:p-3">Diferencia</th>
                  <th className="p-2.5 sm:p-3 text-right">Ficha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredLatest.map(entry => {
                  const isCurrent = currentAnimalId !== null && String(entry.cattleId) === String(currentAnimalId);
                  return (
                    <tr
                      key={entry.cattleId}
                      onClick={() => entry.animal && onSelectAnimal && onSelectAnimal(entry.animal)}
                      className={`transition ${
                        entry.animal && onSelectAnimal ? 'cursor-pointer' : ''
                      } ${
                        isCurrent
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 ring-1 ring-inset ring-emerald-400/60'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="p-2.5 sm:p-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-black text-slate-950 dark:text-white text-xs sm:text-sm">
                            #{entry.tagNumber}
                          </span>
                          {isCurrent && (
                            <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-black uppercase">
                              Este bovino
                            </span>
                          )}
                          {entry.animalName && (
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              ({entry.animalName})
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                          {entry.category || 'Bovino'} {entry.sex ? `• ${entry.sex}` : ''} {entry.quickWeighCount > 1 ? `• ${entry.quickWeighCount} pesajes` : ''}
                        </div>
                      </td>

                      <td className="p-2.5 sm:p-3">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold">
                          <Layers className="w-2.5 h-2.5" />
                          {entry.batch}
                        </span>
                        {entry.ironBrand && (
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                            Hierro: {entry.ironBrand}
                          </span>
                        )}
                      </td>

                      <td className="p-2.5 sm:p-3 font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatDate(entry.date)}
                      </td>

                      <td className="p-2.5 sm:p-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-300 font-black text-xs sm:text-sm border border-emerald-200 dark:border-emerald-800/70">
                          <Zap className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          {entry.weight} kg
                        </span>
                      </td>

                      <td className="p-2.5 sm:p-3 whitespace-nowrap">
                        {entry.diffKg !== null ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-black ${
                              entry.diffKg >= 0
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400'
                            }`}
                            title={entry.previousWeight ? `Anterior: ${entry.previousWeight} kg` : ''}
                          >
                            {entry.diffKg >= 0 ? (
                              <TrendingUp className="w-3 h-3" />
                            ) : (
                              <TrendingDown className="w-3 h-3" />
                            )}
                            {entry.diffKg >= 0 ? `+${entry.diffKg} kg` : `${entry.diffKg} kg`}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-semibold">Inicial</span>
                        )}
                      </td>

                      <td className="p-2.5 sm:p-3 text-right whitespace-nowrap">
                        {entry.animal && onSelectAnimal && !isCurrent ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectAnimal(entry.animal);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-600 text-slate-700 hover:text-white dark:bg-slate-800 dark:hover:bg-emerald-600 dark:text-slate-200 text-[11px] font-black inline-flex items-center gap-1 transition cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Ver</span>
                          </button>
                        ) : isCurrent ? (
                          <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400">Abierta</span>
                        ) : (
                          <span className="text-[10px] text-slate-400">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* VISTA 2: AGRUPADO POR JORNADA / FECHA */}
      {subTab === 'sessions' && (
        <div className="space-y-3">
          {filteredSessions.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 font-bold rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              No hay jornadas de báscula rápida para los filtros seleccionados.
            </div>
          ) : (
            filteredSessions.map((session, idx) => {
              const isExpanded = expandedSessionDate === null ? idx === 0 : expandedSessionDate === session.date;
              return (
                <div
                  key={session.date}
                  className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-sm"
                >
                  <div
                    onClick={() => setExpandedSessionDate(isExpanded ? '__none__' : session.date)}
                    className="p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-emerald-600 text-white shadow-sm">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                          <span>Jornada del {formatDate(session.date)}</span>
                          {idx === 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[9px] font-black uppercase">
                              Más Reciente
                            </span>
                          )}
                        </h4>
                        <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          {session.animalCount} {session.animalCount === 1 ? 'bovino' : 'bovinos'} • Promedio: {formatNumber(session.avgWeight, 1)} kg • Total: {formatNumber(session.totalBiomass, 0)} kg
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!compact && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleShareWhatsApp(session.entries, `Jornada ${formatDate(session.date)}`);
                          }}
                          className="p-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 transition cursor-pointer"
                          title="Compartir esta jornada por WhatsApp"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500" />
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="overflow-x-auto border-t border-slate-200 dark:border-slate-800">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50/70 dark:bg-slate-800/40 text-[10px] font-black uppercase text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            <th className="p-2.5">Chapa</th>
                            <th className="p-2.5">Lote</th>
                            <th className="p-2.5">Peso Registrado</th>
                            <th className="p-2.5">Diferencia</th>
                            <th className="p-2.5 text-right">Ficha</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                          {session.entries.map(e => {
                            const isCurrent = currentAnimalId !== null && String(e.cattleId) === String(currentAnimalId);
                            return (
                              <tr
                                key={`${session.date}_${e.cattleId}`}
                                onClick={() => e.animal && onSelectAnimal && onSelectAnimal(e.animal)}
                                className={`${e.animal && onSelectAnimal ? 'cursor-pointer' : ''} ${
                                  isCurrent ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                                }`}
                              >
                                <td className="p-2.5 font-black text-slate-900 dark:text-white">
                                  #{e.tagNumber}
                                  {isCurrent && (
                                    <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-black">
                                      Este
                                    </span>
                                  )}
                                  {e.animalName && (
                                    <span className="ml-1 text-[10px] font-semibold text-slate-500">({e.animalName})</span>
                                  )}
                                </td>
                                <td className="p-2.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                  {e.batch}
                                </td>
                                <td className="p-2.5 font-black text-emerald-700 dark:text-emerald-400">
                                  {e.weight} kg
                                </td>
                                <td className="p-2.5">
                                  {e.diffKg !== null ? (
                                    <span className={`font-black text-[11px] ${e.diffKg >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                      {e.diffKg >= 0 ? `+${e.diffKg} kg` : `${e.diffKg} kg`}
                                    </span>
                                  ) : (
                                    <span className="text-[11px] text-slate-400">-</span>
                                  )}
                                </td>
                                <td className="p-2.5 text-right">
                                  {e.animal && onSelectAnimal && !isCurrent && (
                                    <button
                                      type="button"
                                      onClick={(ev) => {
                                        ev.stopPropagation();
                                        onSelectAnimal(e.animal);
                                      }}
                                      className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-emerald-600 text-slate-700 hover:text-white dark:bg-slate-800 dark:text-slate-300 text-[10px] font-black transition cursor-pointer"
                                    >
                                      Ver
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* VISTA 3: BITÁCORA COMPLETA DE REGISTROS (SOLO EN BÁSCULA RÁPIDA) */}
      {subTab === 'all' && !compact && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm">
          {filteredAll.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 font-bold">
              No hay registros para el filtro actual.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 uppercase text-[10px] font-black text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="p-2.5 sm:p-3">Fecha</th>
                  <th className="p-2.5 sm:p-3">Bovino / Chapa</th>
                  <th className="p-2.5 sm:p-3">Lote</th>
                  <th className="p-2.5 sm:p-3">Peso</th>
                  <th className="p-2.5 sm:p-3">Nota / Origen</th>
                  <th className="p-2.5 sm:p-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredAll.map(entry => (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
                  >
                    <td className="p-2.5 sm:p-3 font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {formatDate(entry.date)}
                    </td>
                    <td className="p-2.5 sm:p-3 font-black text-slate-950 dark:text-white">
                      #{entry.tagNumber}
                      {entry.animalName && (
                        <span className="ml-1 text-[11px] font-semibold text-slate-500">({entry.animalName})</span>
                      )}
                    </td>
                    <td className="p-2.5 sm:p-3 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {entry.batch}
                    </td>
                    <td className="p-2.5 sm:p-3 font-black text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {entry.weight} kg
                    </td>
                    <td className="p-2.5 sm:p-3 text-[11px] text-slate-500 dark:text-slate-400 italic">
                      {entry.notes}
                    </td>
                    <td className="p-2.5 sm:p-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {entry.animal && onSelectAnimal && (
                          <button
                            type="button"
                            onClick={() => onSelectAnimal(entry.animal)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-600 text-slate-700 hover:text-white dark:bg-slate-800 dark:text-slate-200 transition cursor-pointer"
                            title="Abrir ficha técnica"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onDeleteWeight && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`¿Eliminar el pesaje de ${entry.weight} kg del ${formatDate(entry.date)} para el bovino #${entry.tagNumber}?`)) {
                                onDeleteWeight(entry.id, entry.cattleId, entry.date, entry.weight);
                              }
                            }}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white dark:bg-rose-950/50 dark:text-rose-400 dark:hover:bg-rose-600 dark:hover:text-white transition cursor-pointer"
                            title="Eliminar este registro de pesaje"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
