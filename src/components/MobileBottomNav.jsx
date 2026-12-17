import React, { useState } from 'react';
import {
  LayoutDashboard,
  Layers,
  Zap,
  Menu,
  Plus,
  X,
  PlusCircle,
  PackagePlus,
  Baby,
  TrendingDown,
  TrendingUp,
  HeartHandshake,
  Wallet
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useActiveModules, MODULE_KEYS } from '../services/moduleService';

export function MobileBottomNav({
  currentView,
  setCurrentView,
  onOpenNewAnimal,
  onOpenBatchEntry,
  onOpenCalving,
  onOpenAddExpense,
  onOpenAddIncome,
}) {
  const [isQuickSheetOpen, setIsQuickSheetOpen] = useState(false);
  const { isWorker, canAccessModule } = useAuth();
  const { isModuleActive } = useActiveModules();

  const canUse = (mod) => !canAccessModule || canAccessModule(mod);

  const navigate = (viewId) => {
    setIsQuickSheetOpen(false);
    setCurrentView(viewId);
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
  };

  const openFullMenu = () => {
    setIsQuickSheetOpen(false);
    window.dispatchEvent(new CustomEvent('ganado_open_mobile_menu'));
  };

  // Cuarto botón adaptable según los módulos activos de la finca
  const fourthTab = isModuleActive(MODULE_KEYS.WEIGHTS) && canUse('quickWeigh')
    ? { id: 'quickWeigh', label: 'Báscula', icon: Zap }
    : (isModuleActive(MODULE_KEYS.REPRODUCTION) || isModuleActive(MODULE_KEYS.DAIRY)) && canUse('females')
      ? { id: 'females', label: 'Hembras', icon: HeartHandshake }
      : !isWorker && canUse('accounting')
        ? { id: 'accounting', label: 'Finanzas', icon: Wallet }
        : { id: 'weights', label: 'Pesos', icon: Zap };

  const quickActions = [
    {
      id: 'new_animal',
      label: 'Ingreso Bovino',
      sub: 'Registro individual',
      icon: PlusCircle,
      color: 'bg-emerald-500 text-slate-950',
      onClick: () => {
        setIsQuickSheetOpen(false);
        onOpenNewAnimal?.();
      }
    },
    ...(isModuleActive(MODULE_KEYS.CEBA_BATCHES) && onOpenBatchEntry ? [{
      id: 'batch_entry',
      label: 'Ingreso de Lote',
      sub: 'Varios bovinos',
      icon: PackagePlus,
      color: 'bg-teal-500 text-slate-950',
      onClick: () => {
        setIsQuickSheetOpen(false);
        onOpenBatchEntry();
      }
    }] : []),
    ...(isModuleActive(MODULE_KEYS.REPRODUCTION) && onOpenCalving ? [{
      id: 'calving',
      label: 'Registrar Parto',
      sub: 'Cría y destete',
      icon: Baby,
      color: 'bg-gradient-to-br from-pink-500 to-purple-600 text-white',
      onClick: () => {
        setIsQuickSheetOpen(false);
        onOpenCalving(null);
      }
    }] : []),
    ...(isModuleActive(MODULE_KEYS.WEIGHTS) && canUse('quickWeigh') ? [{
      id: 'quick_weigh',
      label: 'Báscula Rápida',
      sub: 'Pesaje en manga',
      icon: Zap,
      color: 'bg-amber-400 text-slate-950',
      onClick: () => navigate('quickWeigh')
    }] : []),
    ...(!isWorker && onOpenAddExpense ? [{
      id: 'expense',
      label: 'Registrar Gasto',
      sub: 'Sal, nómina, flete',
      icon: TrendingDown,
      color: 'bg-rose-500 text-white',
      onClick: () => {
        setIsQuickSheetOpen(false);
        onOpenAddExpense();
      }
    }] : []),
    ...(!isWorker && onOpenAddIncome ? [{
      id: 'income',
      label: 'Registrar Ingreso',
      sub: 'Leche, ventas, otros',
      icon: TrendingUp,
      color: 'bg-blue-500 text-white',
      onClick: () => {
        setIsQuickSheetOpen(false);
        onOpenAddIncome();
      }
    }] : []),
  ];

  const FourthIcon = fourthTab.icon;

  return (
    <>
      {/* Sheet de Acciones Rápidas desde el botón central "+" */}
      {isQuickSheetOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end justify-center"
          onClick={() => setIsQuickSheetOpen(false)}
        >
          <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs transition-opacity" />
          <div
            className="relative z-10 w-full bg-white dark:bg-slate-900 rounded-t-3xl border-t border-slate-200 dark:border-slate-800 shadow-2xl px-4 pt-3 pb-safe animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center mb-3">
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>
            <div className="flex items-center justify-between mb-3.5 px-1">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Acciones Rápidas de Campo
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  Elige qué deseas registrar ahora
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsQuickSheetOpen(false)}
                aria-label="Cerrar acciones rápidas"
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 active:scale-95 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pb-4">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={act.onClick}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 flex items-center gap-2.5 text-left active:scale-[0.97] transition shadow-xs cursor-pointer"
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${act.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-black text-slate-900 dark:text-white block leading-tight truncate">
                        {act.label}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block truncate mt-0.5">
                        {act.sub}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Barra de Navegación Inferior Fija (Solo Móvil < md) */}
      <nav
        aria-label="Navegación rápida móvil"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200/90 dark:border-slate-800 shadow-[0_-8px_24px_-6px_rgba(15,23,42,0.18)] pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1 max-w-lg mx-auto">
          {/* 1. Inicio */}
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full rounded-xl transition active:scale-95 cursor-pointer ${
              currentView === 'dashboard'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <div className={`p-1.5 rounded-xl transition ${currentView === 'dashboard' ? 'bg-emerald-500/15' : ''}`}>
              <LayoutDashboard className="w-5 h-5" />
            </div>
            <span className={`text-[10px] leading-none ${currentView === 'dashboard' ? 'font-black' : 'font-bold'}`}>
              Inicio
            </span>
          </button>

          {/* 2. Ganado */}
          <button
            type="button"
            onClick={() => navigate('cattle')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full rounded-xl transition active:scale-95 cursor-pointer ${
              currentView === 'cattle'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <div className={`p-1.5 rounded-xl transition ${currentView === 'cattle' ? 'bg-emerald-500/15' : ''}`}>
              <Layers className="w-5 h-5" />
            </div>
            <span className={`text-[10px] leading-none ${currentView === 'cattle' ? 'font-black' : 'font-bold'}`}>
              Ganado
            </span>
          </button>

          {/* 3. Botón Central Elevado "+" */}
          <div className="flex items-center justify-center h-full">
            <button
              type="button"
              onClick={() => setIsQuickSheetOpen(prev => !prev)}
              aria-label="Acciones rápidas"
              className={`-mt-5 w-13 h-13 rounded-2xl flex items-center justify-center shadow-lg transition-all duration-200 active:scale-90 cursor-pointer border-2 border-white dark:border-slate-900 ${
                isQuickSheetOpen
                  ? 'bg-slate-800 dark:bg-slate-700 text-white rotate-45'
                  : 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-600/40'
              }`}
              style={{ width: '52px', height: '52px' }}
            >
              <Plus className="w-6 h-6 stroke-[2.75]" />
            </button>
          </div>

          {/* 4. Báscula / Acceso clave */}
          <button
            type="button"
            onClick={() => navigate(fourthTab.id)}
            className={`flex flex-col items-center justify-center gap-0.5 h-full rounded-xl transition active:scale-95 cursor-pointer ${
              currentView === fourthTab.id
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <div className={`p-1.5 rounded-xl transition ${currentView === fourthTab.id ? 'bg-emerald-500/15' : ''}`}>
              <FourthIcon className="w-5 h-5" />
            </div>
            <span className={`text-[10px] leading-none ${currentView === fourthTab.id ? 'font-black' : 'font-bold'}`}>
              {fourthTab.label}
            </span>
          </button>

          {/* 5. Menú completo */}
          <button
            type="button"
            onClick={openFullMenu}
            className="flex flex-col items-center justify-center gap-0.5 h-full rounded-xl text-slate-500 dark:text-slate-400 active:scale-95 transition cursor-pointer"
          >
            <div className="p-1.5 rounded-xl">
              <Menu className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold leading-none">Menú</span>
          </button>
        </div>
      </nav>
    </>
  );
}
