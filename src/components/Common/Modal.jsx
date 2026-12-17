import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useScrollLock } from '../../hooks/useScrollLock';

export function Modal({ isOpen, onClose, title, subtitle, children, maxWidth = 'max-w-2xl', zIndex = 'z-50' }) {
  // Bloqueo y restauración limpia de scroll de la página de fondo
  useScrollLock(isOpen);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      className={`modal-backdrop-root fixed inset-0 ${zIndex} flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto`}
      style={{
        overscrollBehavior: 'contain',
        overscrollBehaviorY: 'contain'
      }}
      onWheel={(e) => {
        if (e.target === e.currentTarget) e.preventDefault();
      }}
      onTouchMove={(e) => {
        if (e.target === e.currentTarget) e.preventDefault();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-900/70 dark:bg-slate-950/85 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        onWheel={(e) => e.preventDefault()}
        onTouchMove={(e) => e.preventDefault()}
      />

      {/* Modal Dialog */}
      <div 
        className={`relative w-full ${maxWidth} bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden z-10 max-h-[94dvh] sm:max-h-[90vh] flex flex-col transition-all pb-[env(safe-area-inset-bottom)]`}
        style={{
          overscrollBehavior: 'contain',
          overscrollBehaviorY: 'contain'
        }}
        data-modal-container="true"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Indicador visual superior (sheet handle) solo en móvil */}
        <div className="sm:hidden flex justify-center pt-2 pb-0.5 bg-slate-50/90 dark:bg-slate-800/80 shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-800/90 backdrop-blur-md sticky top-0 z-20">
          <div className="min-w-0 pr-3">
            <h3 className="text-[15px] sm:text-lg md:text-xl font-black text-slate-950 dark:text-white flex items-center gap-2 truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-[11px] sm:text-xs md:text-sm text-slate-600 dark:text-slate-300 font-semibold mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-2 text-slate-500 hover:text-slate-800 dark:text-slate-300 dark:hover:text-white rounded-xl bg-slate-200/80 hover:bg-slate-300/80 dark:bg-slate-700/80 dark:hover:bg-slate-600 transition min-w-[40px] min-h-[40px] flex items-center justify-center flex-shrink-0 cursor-pointer active:scale-95"
            title="Cerrar (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div 
          className="p-3.5 sm:p-6 overflow-y-auto flex-1 space-y-4 sm:space-y-6 text-slate-800 dark:text-slate-200"
          style={{
            overscrollBehavior: 'contain',
            overscrollBehaviorY: 'contain',
            WebkitOverflowScrolling: 'touch'
          }}
          data-modal-scrollable="true"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
