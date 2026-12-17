import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Reusable glassmorphism pagination bar shown only when items exceed pageSize.
 */
export default function Pagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize = 10,
  visibleCount = 0,
  disabled = false,
  onPageChange
}) {
  if (totalItems <= pageSize && totalPages <= 1) {
    return null;
  }

  const safeTotalPages = Math.max(1, totalPages || Math.ceil(totalItems / pageSize) || 1);
  const startItem = visibleCount > 0 ? (currentPage - 1) * pageSize + 1 : 0;
  const endItem = visibleCount > 0 ? (currentPage - 1) * pageSize + visibleCount : 0;

  return (
    <div className="glass-stat-white rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
      <span className="text-black/70 dark:text-slate-300 font-medium tabular-nums">
        Showing {startItem}–{endItem} of {totalItems}
      </span>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={currentPage <= 1 || disabled}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label="Previous page"
          className="h-8 px-2.5 rounded-xl bg-white/70 dark:bg-slate-800/70 border border-blue-100/80 dark:border-slate-700 text-black dark:text-white inline-flex items-center gap-1 font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Prev</span>
        </button>

        {Array.from({ length: safeTotalPages }, (_, i) => i + 1)
          .filter((p) => p === 1 || p === safeTotalPages || Math.abs(p - currentPage) <= 1)
          .map((pageNum, idx, arr) => {
            const showEllipsis = idx > 0 && pageNum - arr[idx - 1] > 1;
            const isActivePage = pageNum === currentPage;
            return (
              <React.Fragment key={pageNum}>
                {showEllipsis && (
                  <span className="px-1 text-slate-400 select-none">…</span>
                )}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onPageChange(pageNum)}
                  aria-current={isActivePage ? 'page' : undefined}
                  className={`w-8 h-8 rounded-xl text-xs font-semibold tabular-nums transition-all cursor-pointer ${
                    isActivePage
                      ? 'bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-xs'
                      : 'bg-white/70 dark:bg-slate-800/70 border border-blue-100/80 dark:border-slate-700 text-black dark:text-white hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  {pageNum}
                </button>
              </React.Fragment>
            );
          })}

        <button
          type="button"
          disabled={currentPage >= safeTotalPages || disabled}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label="Next page"
          className="h-8 px-2.5 rounded-xl bg-white/70 dark:bg-slate-800/70 border border-blue-100/80 dark:border-slate-700 text-black dark:text-white inline-flex items-center gap-1 font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
