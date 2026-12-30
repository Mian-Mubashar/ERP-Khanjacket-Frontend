import React, { useState, useRef, useEffect } from 'react';
import { Ban, Check, ChevronDown, RotateCcw, Search, X } from 'lucide-react';

/**
 * Multi-select dropdown allowing users to exclude specific cities from lists and PDF exports,
 * and re-include them with one click.
 */
export const ExcludeCitiesSelect = ({
  options = [],
  excludedCities = [],
  onChange
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const excludedSet = new Set(excludedCities.map(c => String(c).trim().toLowerCase()));

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setSearch('');
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setSearch('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 40);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const toggleOpen = () => {
    setIsOpen(prev => {
      const next = !prev;
      if (!next) setSearch('');
      return next;
    });
  };

  const toggleCity = (cityName) => {
    const normalized = String(cityName).trim().toLowerCase();
    const isAlreadyExcluded = excludedSet.has(normalized);
    const next = isAlreadyExcluded
      ? excludedCities.filter(c => String(c).trim().toLowerCase() !== normalized)
      : [...excludedCities, cityName];
    onChange(next);
  };

  const handleClearAll = (e) => {
    e.stopPropagation();
    onChange([]);
  };

  const filteredOptions = options.filter(city => {
    if (!search.trim()) return true;
    return String(city).toLowerCase().includes(search.trim().toLowerCase());
  });

  const hasExcluded = excludedCities.length > 0;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={toggleOpen}
        aria-expanded={isOpen}
        className={`px-3 py-2 text-xs font-medium rounded-xl border transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
          hasExcluded
            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold shadow-2xs'
            : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
        title="Select cities to exclude from list and PDF"
      >
        <Ban className={`w-3.5 h-3.5 shrink-0 ${hasExcluded ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}`} />
        <span>
          {!hasExcluded
            ? 'Exclude Cities'
            : excludedCities.length === 1
            ? `Excluded: ${excludedCities[0]}`
            : `Excluded (${excludedCities.length})`}
        </span>
        {hasExcluded && (
          <span
            role="button"
            tabIndex={0}
            onClick={handleClearAll}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleClearAll(e);
              }
            }}
            className="ml-0.5 p-0.5 rounded-full hover:bg-rose-200/70 dark:hover:bg-rose-900/70 text-rose-600 dark:text-rose-300 transition-colors"
            title="Clear all excluded cities"
          >
            <X className="w-3 h-3" />
          </span>
        )}
        <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 sm:right-0 sm:left-auto mt-2 w-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-40 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
          {/* Header */}
          <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Exclude Cities
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                Checked cities are hidden from list & PDF
              </div>
            </div>
            {hasExcluded && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="px-2 py-1 text-[11px] font-semibold rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Include All</span>
              </button>
            )}
          </div>

          {/* Search input */}
          <div className="p-2.5 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search city to exclude..."
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:border-blue-500"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* City Options */}
          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {filteredOptions.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                No matching city found.
              </div>
            ) : (
              filteredOptions.map((city) => {
                const isExcluded = excludedSet.has(String(city).trim().toLowerCase());
                return (
                  <button
                    key={city}
                    type="button"
                    onClick={() => toggleCity(city)}
                    className={`w-full px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer text-left ${
                      isExcluded
                        ? 'bg-rose-50/80 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                          isExcluded
                            ? 'bg-rose-600 border-rose-600 text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                        }`}
                      >
                        {isExcluded && <Check className="w-3 h-3 stroke-[2.5]" />}
                      </span>
                      <span className="truncate">{city}</span>
                    </div>
                    {isExcluded && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 shrink-0">
                        Excluded
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Footer summary */}
          <div className="px-3.5 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              {excludedCities.length} of {options.length} excluded
            </span>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setSearch('');
              }}
              className="font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
