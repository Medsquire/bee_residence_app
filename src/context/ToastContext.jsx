import React, { createContext, useContext, useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    container: 'border-emerald-200/90 dark:border-emerald-800/70 bg-white/95 dark:bg-slate-900/95',
    iconWrap: 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400',
    Icon: CheckCircle2
  },
  error: {
    container: 'border-rose-200/90 dark:border-rose-800/70 bg-white/95 dark:bg-slate-900/95',
    iconWrap: 'bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400',
    Icon: AlertCircle
  },
  warning: {
    container: 'border-amber-200/90 dark:border-amber-800/70 bg-white/95 dark:bg-slate-900/95',
    iconWrap: 'bg-amber-50 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400',
    Icon: AlertTriangle
  },
  info: {
    container: 'border-blue-200/90 dark:border-sky-800/70 bg-white/95 dark:bg-slate-900/95',
    iconWrap: 'bg-blue-50 dark:bg-sky-950/70 text-blue-600 dark:text-sky-400',
    Icon: Info
  }
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const removeToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toastInput) => {
      const normalized =
        typeof toastInput === 'string'
          ? { title: toastInput, message: '', type: 'info' }
          : toastInput || {};

      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const duration = normalized.duration ?? 4500;
      const now = Date.now();
      const isAuto201 = Boolean(normalized.isAuto201);
      const newToast = {
        id,
        title: normalized.title || '',
        message: normalized.message || '',
        type: TOAST_STYLES[normalized.type] ? normalized.type : 'info',
        isAuto201,
        createdAt: now
      };

      setToasts((prev) => {
        const cleaned = !isAuto201
          ? prev.filter((t) => !(t.isAuto201 && now - (t.createdAt || 0) < 800))
          : prev;
        return [...cleaned.slice(-4), newToast];
      });

      if (duration > 0) {
        const timer = setTimeout(() => {
          removeToast(id);
        }, duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [removeToast]
  );

  useEffect(() => {
    const handleCreated201 = (event) => {
      const msg = event?.detail?.message || 'Created successfully (201).';
      addToast({
        title: 'Created (201)',
        message: msg,
        type: 'success',
        isAuto201: true
      });
    };
    window.addEventListener('bee:created-201', handleCreated201);
    return () => window.removeEventListener('bee:created-201', handleCreated201);
  }, [addToast]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo(() => ({ addToast, removeToast }), [addToast, removeToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-atomic="true"
          className="fixed top-4 right-4 z-[100] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
        >
          {toasts.map((toast) => {
            const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
            const Icon = style.Icon;

            return (
              <div
                key={toast.id}
                role="status"
                className={`pointer-events-auto rounded-2xl border backdrop-blur-xl shadow-lg p-3.5 flex items-start gap-3 transition-all ${style.container}`}
              >
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${style.iconWrap}`}>
                  <Icon className="w-4 h-4" strokeWidth={2} />
                </div>
                <div className="min-w-0 flex-1">
                  {toast.title && (
                    <p className="text-xs font-semibold text-black dark:text-white leading-snug">
                      {toast.title}
                    </p>
                  )}
                  {toast.message && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed break-words">
                      {toast.message}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
