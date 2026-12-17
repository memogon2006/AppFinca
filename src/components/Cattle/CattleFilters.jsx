import React, { useState } from 'react';
import { Search, X, RefreshCw, Calendar, ChevronDown, ChevronUp, Tag, SlidersHorizontal } from 'lucide-react';
import { PRODUCTION_TYPES } from '../../types/cattle';
import { useAuth } from '../../context/AuthContext';
import { useActiveModules, MODULE_KEYS } from '../../services/moduleService';

export function CattleFilters({ filters, setFilters, owners = [], breeds = [], entryBatches = [] }) {
  const { isWorker } = useAuth();
  const { isModuleActive } = useActiveModules();
  const [showMobileAdvanced, setShowMobileAdvanced] = useState(false);

  const handleClear = () => {
    setFilters({
      search: '',
      searchMode: 'tag',
      sex: '',
      productionType: '',
      status: 'Activo',
      origin: '',
      saleType: '',
      reproductiveStatus: '',
      milkingStatus: '',
      isBreedingOnly: false,
      performanceFilter: '',
      owner: '',
      breed: '',
      entryBatch: '',
      entryDateStart: '',
      entryDateEnd: '',
      saleDateStart: '',
      saleDateEnd: '',
      sortBy: 'tagNumber',
    });
  };

  const isFiltered = filters.search || filters.sex || filters.productionType || 
    filters.status !== 'Activo' || filters.origin || filters.saleType || filters.reproductiveStatus || 
    filters.milkingStatus || filters.isBreedingOnly || filters.performanceFilter || filters.owner || filters.breed ||
    filters.entryDateStart || filters.entryDateEnd || filters.saleDateStart || filters.saleDateEnd;

  const hasActiveDates = filters.entryDateStart || filters.entryDateEnd || filters.saleDateStart || filters.saleDateEnd;

  const advancedFilterCount = [
    filters.origin,
    filters.breed,
    filters.sex,
    filters.productionType,
    filters.reproductiveStatus,
    filters.owner,
    filters.performanceFilter,
    filters.saleType,
    filters.isBreedingOnly,
    hasActiveDates
  ].filter(Boolean).length;

  return (
    <div className="space-y-2.5 sm:space-y-3 bg-white dark:bg-slate-900/90 p-3 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-lg backdrop-blur-md">
      {/* Search and Quick Toggles */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        {/* Selector de Modo de Búsqueda y Barra Adaptativa (Exclusivo: Arete o Fecha) */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 w-full">
          {/* Selector exclusivo: Arete vs Fecha */}
          <div className="inline-flex items-center bg-slate-100 dark:bg-slate-950/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0">
            <button
              type="button"
              onClick={() => setFilters(prev => ({ ...prev, searchMode: 'tag', search: '' }))}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[36px] ${
                (filters.searchMode || 'tag') === 'tag'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Buscar Arete</span>
            </button>
            <button
              type="button"
              onClick={() => setFilters(prev => ({ ...prev, searchMode: 'date', search: '' }))}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[36px] ${
                filters.searchMode === 'date'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Buscar Fecha</span>
            </button>
          </div>

          {/* Campo de Búsqueda Adaptativo */}
          <div className="relative flex-1 w-full">
            {filters.searchMode === 'date' ? (
              <div className="relative flex items-center gap-2 w-full">
                <div className="relative flex-1">
                  <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    value={filters.search}
                    onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                    className="w-full pl-10 pr-10 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-emerald-500/60 dark:border-emerald-500/60 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-emerald-500 min-h-[42px]"
                    title="Selecciona la fecha para filtrar"
                  />
                  {filters.search && (
                    <button
                      type="button"
                      onClick={() => setFilters(prev => ({ ...prev, search: '' }))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 cursor-pointer"
                      title="Limpiar fecha"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <span className="hidden sm:inline-block text-[11px] text-slate-500 dark:text-slate-400 font-semibold whitespace-nowrap bg-slate-100 dark:bg-slate-800 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
                  Formato: AAAA-MM-DD
                </span>
              </div>
            ) : (
              <div className="relative w-full">
                <Tag className="w-4 h-4 text-emerald-600 dark:text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Buscar únicamente por número de arete o chapa (ej. 15, 204)..."
                  value={filters.search}
                  onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 text-xs sm:text-sm focus:outline-none focus:border-emerald-500 transition min-h-[42px]"
                />
                {filters.search && (
                  <button
                    type="button"
                    onClick={() => setFilters(prev => ({ ...prev, search: '' }))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 cursor-pointer"
                    title="Limpiar búsqueda"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Status Filter Tabs (Activo, Vendido, Muerto, Todos) */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700 self-stretch lg:self-auto justify-between sm:justify-center overflow-x-auto no-scrollbar shrink-0">
          {[
            { id: 'Activo', label: 'En Finca' },
            { id: 'Vendido', label: 'Vendidos' },
            { id: 'Muerto', label: '💀 Muertos' },
            { id: 'Todos', label: 'Todos' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilters(prev => ({ ...prev, status: tab.id, saleType: '' }))}
              className={`flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition min-h-[36px] cursor-pointer ${
                filters.status === tab.id
                  ? 'bg-emerald-600 text-white shadow-sm font-black'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Botón móvil compacto para mostrar/ocultar filtros avanzados */}
      <div className="sm:hidden flex items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => setShowMobileAdvanced(prev => !prev)}
          className={`flex-1 py-2 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer ${
            showMobileAdvanced || advancedFilterCount > 0
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
              : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{showMobileAdvanced ? 'Ocultar filtros avanzados' : 'Filtros avanzados (Raza, Sexo, Fechas...)'}</span>
          {advancedFilterCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px] font-black">
              {advancedFilterCount}
            </span>
          )}
          {showMobileAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {isFiltered && (
          <button
            type="button"
            onClick={handleClear}
            className="py-2 px-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-black flex items-center gap-1 cursor-pointer shrink-0 active:scale-95"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Limpiar</span>
          </button>
        )}
      </div>

      {/* Panel de Filtros Avanzados (colapsado por defecto en móvil, siempre abierto en escritorio) */}
      <div className={`${showMobileAdvanced ? 'block' : 'hidden'} sm:block space-y-3`}>

      {/* Píldoras de Filtro Rápido de Rendimiento y Meta 480 kg */}
      {filters.status === 'Activo' && (isModuleActive(MODULE_KEYS.WEIGHTS) || isModuleActive(MODULE_KEYS.CEBA_BATCHES)) && (
        <div className="flex flex-wrap items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs">
          <span className="font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1">
            <span>🎯 Filtros de Ceba & GDP:</span>
          </span>
          <button
            type="button"
            onClick={() => setFilters(prev => ({ ...prev, performanceFilter: prev.performanceFilter === 'ready480' ? '' : 'ready480' }))}
            className={`px-2.5 py-1 rounded-lg font-black text-xs flex items-center gap-1 transition cursor-pointer border ${
              filters.performanceFilter === 'ready480'
                ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                : 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-50'
            }`}
          >
            <span>🎯 Listos para Venta (≥ 480 kg)</span>
          </button>

          <button
            type="button"
            onClick={() => setFilters(prev => ({ ...prev, performanceFilter: prev.performanceFilter === 'highGdp' ? '' : 'highGdp' }))}
            className={`px-2.5 py-1 rounded-lg font-black text-xs flex items-center gap-1 transition cursor-pointer border ${
              filters.performanceFilter === 'highGdp'
                ? 'bg-teal-600 text-white border-teal-500 shadow-sm'
                : 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 border-teal-300 dark:border-teal-700 hover:bg-teal-50'
            }`}
          >
            <span>🚀 Alto Rendimiento (≥ 0.75 kg/d)</span>
          </button>

          <button
            type="button"
            onClick={() => setFilters(prev => ({ ...prev, performanceFilter: prev.performanceFilter === 'lowGdp' ? '' : 'lowGdp' }))}
            className={`px-2.5 py-1 rounded-lg font-black text-xs flex items-center gap-1 transition cursor-pointer border ${
              filters.performanceFilter === 'lowGdp'
                ? 'bg-rose-600 text-white border-rose-500 shadow-sm'
                : 'bg-white dark:bg-slate-900 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700 hover:bg-rose-50'
            }`}
          >
            <span>⚠️ Bajo Rendimiento (&lt; 0.37 kg/d)</span>
          </button>
        </div>
      )}

      {/* Sub-Filtro Exclusivo de Ventas: En Compañía vs Venta Directa */}
      {filters.status === 'Vendido' && (
        <div className="flex flex-wrap items-center gap-2 p-2 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800/60 text-xs">
          <span className="font-extrabold text-teal-900 dark:text-teal-200 flex items-center gap-1">
            <span>🏷️ Modalidad de Venta:</span>
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setFilters(prev => ({ ...prev, saleType: '' }))}
              className={`px-2.5 py-1 rounded-lg font-bold text-xs transition cursor-pointer ${
                !filters.saleType ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              Todas las Ventas
            </button>
            <button
              type="button"
              onClick={() => setFilters(prev => ({ ...prev, saleType: 'Compania' }))}
              className={`px-2.5 py-1 rounded-lg font-bold text-xs flex items-center gap-1 transition cursor-pointer ${
                filters.saleType === 'Compania' ? 'bg-teal-600 text-white shadow-sm' : 'text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/40'
              }`}
            >
              <span>🤝 Solo en Compañía (50/50)</span>
            </button>
            <button
              type="button"
              onClick={() => setFilters(prev => ({ ...prev, saleType: 'Directa' }))}
              className={`px-2.5 py-1 rounded-lg font-bold text-xs flex items-center gap-1 transition cursor-pointer ${
                filters.saleType === 'Directa' ? 'bg-blue-600 text-white shadow-sm' : 'text-blue-800 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40'
              }`}
            >
              <span>💰 Solo Venta Directa</span>
            </button>
          </div>
        </div>
      )}

      {/* SECCIÓN DE FILTROS POR FECHA (COMPRA / INGRESO Y VENTA / SALIDA) */}
      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Filtros de Búsqueda por Fechas</span>
            {hasActiveDates && (
              <span className="px-2 py-0.2 bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-black rounded-full border border-emerald-300">
                Filtro Activo
              </span>
            )}
          </span>

          {hasActiveDates && (
            <button
              type="button"
              onClick={() => setFilters(prev => ({ ...prev, entryDateStart: '', entryDateEnd: '', saleDateStart: '', saleDateEnd: '' }))}
              className="text-rose-600 dark:text-rose-400 hover:underline text-[11px] font-bold"
            >
              Limpiar Fechas
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 min-w-0">
          {/* Fecha de Compra / Ingreso: Desde */}
          <div className="min-w-0 w-full">
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              📅 Compra / Ingreso Desde:
            </label>
            <input
              type="date"
              value={filters.entryDateStart || ''}
              onChange={(e) => setFilters(prev => ({ ...prev, entryDateStart: e.target.value }))}
              className="w-full max-w-full box-border px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-emerald-500 min-h-[38px]"
            />
          </div>

          {/* Fecha de Compra / Ingreso: Hasta */}
          <div className="min-w-0 w-full">
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              📅 Compra / Ingreso Hasta:
            </label>
            <input
              type="date"
              value={filters.entryDateEnd || ''}
              onChange={(e) => setFilters(prev => ({ ...prev, entryDateEnd: e.target.value }))}
              className="w-full max-w-full box-border px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-emerald-500 min-h-[38px]"
            />
          </div>

          {/* Si está en pestaña Vendidos o Todos, mostrar Fecha de Venta / Salida */}
          {(filters.status === 'Vendido' || filters.status === 'Todos') && (
            <>
              <div className="min-w-0 w-full">
                <label className="block text-[11px] font-bold text-teal-700 dark:text-teal-300 mb-1">
                  🏷️ Fecha de Venta / Salida Desde:
                </label>
                <input
                  type="date"
                  value={filters.saleDateStart || ''}
                  onChange={(e) => setFilters(prev => ({ ...prev, saleDateStart: e.target.value }))}
                  className="w-full max-w-full box-border px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-teal-500 min-h-[38px]"
                />
              </div>

              <div className="min-w-0 w-full">
                <label className="block text-[11px] font-bold text-teal-700 dark:text-teal-300 mb-1">
                  🏷️ Fecha de Venta / Salida Hasta:
                </label>
                <input
                  type="date"
                  value={filters.saleDateEnd || ''}
                  onChange={(e) => setFilters(prev => ({ ...prev, saleDateEnd: e.target.value }))}
                  className="w-full max-w-full box-border px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-teal-500 min-h-[38px]"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Dropdown Filters Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2 sm:gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
        
        {/* FILTRO: Procedencia / Origen */}
        <select
          value={filters.origin || ''}
          onChange={(e) => setFilters(prev => ({ ...prev, origin: e.target.value }))}
          className="px-2.5 sm:px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500 min-h-[40px]"
        >
          <option value="">🌱 Todo Origen</option>
          <option value="Nacido">🌱 Nacido en Finca</option>
          <option value="Comprado">🛒 Comprado (Comercial)</option>
          <option value="Compania">🤝 En Compañía</option>
          <option value="Traslado">🔄 Traslado Interno</option>
        </select>

        {/* FILTRO: Raza o Cruce */}
        <select
          value={filters.breed || ''}
          onChange={(e) => setFilters(prev => ({ ...prev, breed: e.target.value }))}
          className="px-2.5 sm:px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-emerald-400 dark:border-emerald-600/50 text-xs font-bold text-emerald-800 dark:text-emerald-300 focus:outline-none focus:border-emerald-500 min-h-[40px]"
        >
          <option value="">🧬 Toda Raza / Cruce</option>
          {breeds.map(b => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>

        {/* Sexo */}
        <select
          value={filters.sex}
          onChange={(e) => setFilters(prev => ({ ...prev, sex: e.target.value }))}
          className="px-2.5 sm:px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500 min-h-[40px]"
        >
          <option value="">Todos los Sexos</option>
          <option value="Macho">🐂 Machos</option>
          <option value="Hembra">🐄 Hembras</option>
        </select>

        {/* Tipo de Producción */}
        <select
          value={filters.productionType}
          onChange={(e) => setFilters(prev => ({ ...prev, productionType: e.target.value }))}
          className="px-2.5 sm:px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500 min-h-[40px]"
        >
          <option value="">Toda Producción</option>
          {PRODUCTION_TYPES.map(p => (
            <option key={p.value} value={p.value}>{p.label}</option>
          ))}
        </select>

        {/* Estado Reproductivo */}
        {isModuleActive(MODULE_KEYS.REPRODUCTION) && (
          <select
            value={filters.reproductiveStatus}
            onChange={(e) => setFilters(prev => ({ ...prev, reproductiveStatus: e.target.value }))}
            className="px-2.5 sm:px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500 min-h-[40px]"
          >
            <option value="">Cualquier Reprod.</option>
            <option value="Preñada">🤰 Preñadas</option>
            <option value="Vacía">⭕ Vacías</option>
            <option value="En Servicio">⏳ En Servicio</option>
          </select>
        )}

        {/* Dueño / Propietario */}
        <select
          value={filters.owner}
          onChange={(e) => setFilters(prev => ({ ...prev, owner: e.target.value }))}
          className="px-2.5 sm:px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500 min-h-[40px]"
        >
          <option value="">Todos los Dueños</option>
          {owners.map(o => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>

        {/* Ordenar Por */}
        <select
          value={filters.sortBy}
          onChange={(e) => setFilters(prev => ({ ...prev, sortBy: e.target.value }))}
          className="px-2.5 sm:px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500 min-h-[40px]"
        >
          <option value="tagNumber">Ordenar: N° Arete</option>
          <option value="weightDesc">Mayor Peso Actual</option>
          <option value="gainDesc">Mayor Ganancia Peso</option>
          <option value="gdpDesc">Mayor GDP (kg/día)</option>
          <option value="entryDateDesc">Ingreso Más Reciente</option>
          {!isWorker && <option value="profitDesc">Mayor Utilidad</option>}
        </select>
      </div>

      {/* Checkbox solo de cría y limpiar filtros */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
        {isModuleActive(MODULE_KEYS.REPRODUCTION) ? (
          <label className="flex items-center gap-2 cursor-pointer text-purple-700 dark:text-purple-300 font-medium py-1">
            <input
              type="checkbox"
              checked={filters.isBreedingOnly}
              onChange={(e) => setFilters(prev => ({ ...prev, isBreedingOnly: e.target.checked }))}
              className="w-4 h-4 rounded border-purple-400 text-purple-600 focus:ring-purple-500"
            />
            <span>Mostrar solo hembras de cría / vientres reproductoras</span>
          </label>
        ) : <div />}

        {isFiltered && (
          <button
            onClick={handleClear}
            className="text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 font-semibold transition py-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Limpiar Filtros
          </button>
        )}
      </div>
      </div>
    </div>
  );
}
