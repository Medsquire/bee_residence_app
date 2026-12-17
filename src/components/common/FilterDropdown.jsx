import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';

/**
 * Frosted-glass dropdown selector with bounded scrollable options list.
 */
export default function FilterDropdown({
  value,
  onChange,
  options = [],
  placeholder = 'Select...',
  ariaLabel = 'Filter options',
  className = '',
  menuMaxHeightClass = 'max-h-56'
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const normalizedOptions = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );

  const selectedOption = normalizedOptions.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        className="w-full px-3 py-2.5 glass-input rounded-xl text-xs font-medium text-black dark:text-white flex items-center justify-between gap-2 focus:outline-none cursor-pointer"
      >
        <span className="truncate text-left">
          {selectedOption?.label || placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-black/60 dark:text-slate-300 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-blue-600 dark:text-sky-400' : ''
          }`}
          strokeWidth={1.8}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute left-0 right-0 sm:left-auto sm:right-0 sm:min-w-[230px] top-full mt-1.5 z-40 glass-popover rounded-2xl p-1.5 ${menuMaxHeightClass} overflow-y-auto overscroll-contain`}
        >
          {normalizedOptions.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full px-2.5 py-2 rounded-xl text-xs text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white font-semibold shadow-xs'
                    : 'text-black dark:text-slate-100 hover:bg-blue-50/85 dark:hover:bg-slate-800/80 font-medium'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
