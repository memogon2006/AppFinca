import React from 'react';

const colorThemes = {
  emerald: {
    card: 'bg-emerald-50/90 dark:bg-slate-900/90 border-emerald-200/90 dark:border-emerald-500/30 text-emerald-950 dark:text-slate-100',
    title: 'text-emerald-800/90 dark:text-emerald-400',
    iconBox: 'bg-white/90 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-700/50',
    divider: 'border-emerald-200/80 dark:border-slate-800',
    subtext: 'text-slate-600 dark:text-slate-400',
  },
  blue: {
    card: 'bg-blue-50/90 dark:bg-slate-900/90 border-blue-200/90 dark:border-blue-500/30 text-blue-950 dark:text-slate-100',
    title: 'text-blue-800/90 dark:text-blue-400',
    iconBox: 'bg-white/90 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-700/50',
    divider: 'border-blue-200/80 dark:border-slate-800',
    subtext: 'text-slate-600 dark:text-slate-400',
  },
  amber: {
    card: 'bg-amber-50/90 dark:bg-slate-900/90 border-amber-200/90 dark:border-amber-500/30 text-amber-950 dark:text-slate-100',
    title: 'text-amber-800/90 dark:text-amber-400',
    iconBox: 'bg-white/90 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-700/50',
    divider: 'border-amber-200/80 dark:border-slate-800',
    subtext: 'text-slate-600 dark:text-slate-400',
  },
  purple: {
    card: 'bg-purple-50/90 dark:bg-slate-900/90 border-purple-200/90 dark:border-purple-500/30 text-purple-950 dark:text-slate-100',
    title: 'text-purple-800/90 dark:text-purple-400',
    iconBox: 'bg-white/90 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-700/50',
    divider: 'border-purple-200/80 dark:border-slate-800',
    subtext: 'text-slate-600 dark:text-slate-400',
  },
  teal: {
    card: 'bg-teal-50/90 dark:bg-slate-900/90 border-teal-200/90 dark:border-teal-500/30 text-teal-950 dark:text-slate-100',
    title: 'text-teal-800/90 dark:text-teal-400',
    iconBox: 'bg-white/90 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border-teal-200 dark:border-teal-700/50',
    divider: 'border-teal-200/80 dark:border-slate-800',
    subtext: 'text-slate-600 dark:text-slate-400',
  },
  indigo: {
    card: 'bg-indigo-50/90 dark:bg-slate-900/90 border-indigo-200/90 dark:border-indigo-500/30 text-indigo-950 dark:text-slate-100',
    title: 'text-indigo-800/90 dark:text-indigo-400',
    iconBox: 'bg-white/90 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-700/50',
    divider: 'border-indigo-200/80 dark:border-slate-800',
    subtext: 'text-slate-600 dark:text-slate-400',
  },
  rose: {
    card: 'bg-rose-50/90 dark:bg-slate-900/90 border-rose-200/90 dark:border-rose-500/30 text-rose-950 dark:text-slate-100',
    title: 'text-rose-800/90 dark:text-rose-400',
    iconBox: 'bg-white/90 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-700/50',
    divider: 'border-rose-200/80 dark:border-slate-800',
    subtext: 'text-slate-600 dark:text-slate-400',
  },
};

export function KpiCard({ title, value, subtitle, icon: Icon, color = 'emerald', badge, onClick, tooltip, className = '' }) {
  const theme = colorThemes[color] || colorThemes.emerald;

  const strVal = String(value ?? '');
  // Adaptar tamaño de letra para que cifras millonarias nunca se corten ni en móvil 2 columnas
  const valueFontSize = strVal.length > 14
    ? 'text-[15px] sm:text-xl xl:text-2xl'
    : strVal.length > 10
    ? 'text-lg sm:text-2xl xl:text-3xl'
    : 'text-xl sm:text-3xl';

  return (
    <div
      onClick={onClick}
      title={tooltip || (typeof title === 'string' ? `${title}: ${strVal}` : undefined)}
      className={`relative overflow-hidden rounded-2xl ${theme.card} p-3 sm:p-5 border shadow-sm dark:shadow-lg dark:backdrop-blur-md transition-all hover:-translate-y-0.5 active:scale-[0.98] flex flex-col justify-between ${
        onClick ? 'cursor-pointer hover:shadow-md' : ''
      } ${className}`}
    >
      <div>
        {/* Cabecera: Título e Icono alineados en la fila superior */}
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 mb-1.5 sm:mb-2">
          <p className={`text-[10px] sm:text-xs font-extrabold uppercase tracking-wide ${theme.title} truncate`}>
            {title}
          </p>
          {Icon && (
            <div className={`p-1.5 sm:p-2.5 rounded-xl border shadow-sm shrink-0 ${theme.iconBox}`}>
              <Icon className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </div>
          )}
        </div>

        {/* Valor numérico principal: ancho 100% de la tarjeta */}
        <div className="min-w-0">
          <p
            className={`${valueFontSize} font-black text-slate-900 dark:text-white tracking-tight tabular-nums whitespace-nowrap overflow-hidden text-ellipsis`}
          >
            {value}
          </p>
        </div>
      </div>

      {/* Subtítulo zootécnico / financiero */}
      {(subtitle || badge) && (
        <div className={`mt-2 sm:mt-3 pt-2 sm:pt-2.5 border-t ${theme.divider} flex items-center justify-between text-[10px] sm:text-xs gap-1.5 sm:gap-2`}>
          <span className={`${theme.subtext} font-medium truncate`} title={typeof subtitle === 'string' ? subtitle : undefined}>
            {subtitle}
          </span>
          {badge && (
            <span className="px-2 py-0.5 rounded-full bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200 text-[10px] shrink-0 shadow-sm">
              {badge}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

