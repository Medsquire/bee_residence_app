import React, { useState, useMemo, useEffect } from 'react';
import residentApi from '../services/residentApi';
import PageHeader from '../components/common/PageHeader';
import AddIconButton from '../components/common/AddIconButton';
import SearchInput from '../components/common/SearchInput';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import ServiceCard from '../components/services/ServiceCard';
import ServiceRequestModal from '../components/services/ServiceRequestModal';
import ServiceDetailsModal from '../components/services/ServiceDetailsModal';
import { useHousehold } from '../context/HouseholdContext';
import {
  LayoutGrid,
  Wrench,
  Plus,
  Filter,
  CheckCircle2,
  Clock,
  Calendar,
  CheckCheck,
  PauseCircle,
  XCircle,
  Archive,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

const SERVICES_PER_PAGE = 10;

const SUMMARY_CARDS = [
  {
    id: 'all',
    label: 'Total Requests',
    shortLabel: 'Total',
    icon: LayoutGrid,
    chipClass: 'bg-blue-500/12 dark:bg-sky-400/15 text-blue-600 dark:text-sky-400'
  },
  {
    id: 'Submitted',
    label: 'Submitted',
    shortLabel: 'Submitted',
    icon: Clock,
    chipClass: 'bg-blue-500/12 dark:bg-sky-400/15 text-blue-600 dark:text-sky-400'
  },
  {
    id: 'Assigned',
    label: 'Assigned',
    shortLabel: 'Assigned',
    icon: Calendar,
    chipClass: 'bg-indigo-500/12 dark:bg-indigo-400/15 text-indigo-600 dark:text-indigo-400'
  },
  {
    id: 'In Progress',
    label: 'In Progress',
    shortLabel: 'In Progress',
    icon: Wrench,
    chipClass: 'bg-sky-500/12 dark:bg-cyan-400/15 text-sky-700 dark:text-cyan-400'
  },
  {
    id: 'Completed',
    label: 'Completed',
    shortLabel: 'Completed',
    icon: CheckCheck,
    chipClass: 'bg-emerald-500/12 dark:bg-emerald-400/15 text-emerald-600 dark:text-emerald-400'
  },
  {
    id: 'Closed',
    label: 'Closed',
    shortLabel: 'Closed',
    icon: Archive,
    chipClass: 'bg-slate-500/12 dark:bg-slate-400/15 text-slate-700 dark:text-slate-300'
  },
  {
    id: 'On Hold',
    label: 'On Hold',
    shortLabel: 'On Hold',
    icon: PauseCircle,
    chipClass: 'bg-amber-500/12 dark:bg-amber-400/15 text-amber-600 dark:text-amber-400'
  },
  {
    id: 'Cancelled',
    label: 'Cancelled',
    shortLabel: 'Cancelled',
    icon: XCircle,
    chipClass: 'bg-rose-500/12 dark:bg-rose-400/15 text-rose-600 dark:text-rose-400'
  }
];

export default function ServicesPage() {
  const {
    serviceRequests,
    servicePagination,
    serviceStatusCounts,
    serviceDataVersion,
    fetchServiceRequestsPage,
    activeServicesCount
  } = useHousehold();
  const [categories, setCategories] = useState(['All Categories']);

  useEffect(() => {
    let cancelled = false;
    residentApi.getIssueCategories('Active')
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        const names = rows.flatMap((main) =>
          (Array.isArray(main.subCategories) ? main.subCategories : [])
            .map((s) => s.name)
            .filter(Boolean)
        );
        if (names.length > 0) setCategories(['All Categories', ...names]);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Mandatory PRD Requirement: Service request form MUST BE HIDDEN BY DEFAULT!
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [inspectTicket, setInspectTicket] = useState(null);
  const [inspectAction, setInspectAction] = useState(null);

  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [currentPage, setCurrentPage] = useState(1);
  const [pagedItems, setPagedItems] = useState(null);
  const [pagedMeta, setPagedMeta] = useState(null);
  const [isPageLoading, setIsPageLoading] = useState(false);

  // Debounce search so API pagination doesn't fire on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset to page 1 whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, selectedCategory, debouncedSearch]);

  const hasAdditionalLocalRows =
    serviceRequests.length > (servicePagination?.total || 0) &&
    (servicePagination?.total || 0) <= SERVICES_PER_PAGE;

  const isDefaultUnfilteredPage1 =
    currentPage === 1 &&
    activeTab === 'all' &&
    selectedCategory === 'All Categories' &&
    !debouncedSearch;

  useEffect(() => {
    let cancelled = false;

    if (isDefaultUnfilteredPage1 || hasAdditionalLocalRows) {
      setPagedItems(null);
      setPagedMeta(null);
      setIsPageLoading(false);
      return () => {
        cancelled = true;
      };
    }

    setIsPageLoading(true);
    fetchServiceRequestsPage({
      page: currentPage,
      limit: SERVICES_PER_PAGE,
      status: activeTab,
      category: selectedCategory,
      search: debouncedSearch
    })
      .then((res) => {
        if (cancelled) return;
        setPagedItems(res.items || []);
        setPagedMeta(res.pagination || null);
      })
      .catch(() => {
        if (cancelled) return;
        setPagedItems(null);
        setPagedMeta(null);
      })
      .finally(() => {
        if (!cancelled) setIsPageLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    isDefaultUnfilteredPage1,
    currentPage,
    activeTab,
    selectedCategory,
    debouncedSearch,
    serviceDataVersion,
    hasAdditionalLocalRows,
    fetchServiceRequestsPage
  ]);

  // Summary counts: prefer server-wide statusCounts across all pages unless local SQL-only tickets are also merged
  const statusCounts = useMemo(() => {
    if (!hasAdditionalLocalRows && serviceStatusCounts && typeof serviceStatusCounts.all === 'number') {
      return serviceStatusCounts;
    }
    const counts = { all: serviceRequests.length };
    for (const req of serviceRequests) {
      let st = req.status;
      if (st === 'Pending') st = 'Submitted';
      if (st === 'Scheduled' || st === 'Approved') st = 'Assigned';
      counts[st] = (counts[st] || 0) + 1;
    }
    return counts;
  }, [hasAdditionalLocalRows, serviceStatusCounts, serviceRequests]);

  const clientFilteredFallback = useMemo(() => {
    return serviceRequests.filter((s) => {
      let st = s.status;
      if (st === 'Pending') st = 'Submitted';
      if (st === 'Scheduled' || st === 'Approved') st = 'Assigned';

      if (activeTab !== 'all' && st !== activeTab) return false;
      if (selectedCategory !== 'All Categories' && s.category !== selectedCategory) return false;

      if (debouncedSearch) {
        const query = debouncedSearch.toLowerCase();
        const matchTitle = (s.title || '').toLowerCase().includes(query);
        const matchDesc = (s.description || '').toLowerCase().includes(query);
        const matchId = (s.id || '').toLowerCase().includes(query);
        const matchCat = (s.category || '').toLowerCase().includes(query);
        if (!matchTitle && !matchDesc && !matchId && !matchCat) return false;
      }

      return true;
    });
  }, [serviceRequests, activeTab, selectedCategory, debouncedSearch]);

  const usingServerPage = !isDefaultUnfilteredPage1 && !hasAdditionalLocalRows && Array.isArray(pagedItems);
  const rawSourceList = usingServerPage
    ? pagedItems
    : isDefaultUnfilteredPage1 && !hasAdditionalLocalRows
      ? serviceRequests
      : clientFilteredFallback;

  const effectiveMeta = useMemo(() => {
    if (usingServerPage && pagedMeta) return pagedMeta;
    if (isDefaultUnfilteredPage1 && !hasAdditionalLocalRows && servicePagination && servicePagination.total > 0) {
      const localTotal = Math.max(servicePagination.total, serviceRequests.length);
      return {
        ...servicePagination,
        page: 1,
        limit: SERVICES_PER_PAGE,
        total: localTotal,
        totalPages: Math.max(1, Math.ceil(localTotal / SERVICES_PER_PAGE)),
        hasNext: localTotal > SERVICES_PER_PAGE,
        hasPrev: false
      };
    }
    const total = rawSourceList.length;
    return {
      page: currentPage,
      limit: SERVICES_PER_PAGE,
      total,
      totalPages: Math.max(1, Math.ceil(total / SERVICES_PER_PAGE)),
      hasNext: currentPage * SERVICES_PER_PAGE < total,
      hasPrev: currentPage > 1
    };
  }, [usingServerPage, pagedMeta, isDefaultUnfilteredPage1, hasAdditionalLocalRows, servicePagination, serviceRequests.length, rawSourceList.length, currentPage]);

  // Ensure no more than 10 rows are ever shown on a single page
  const filteredServices = useMemo(() => {
    if (usingServerPage || (isDefaultUnfilteredPage1 && !hasAdditionalLocalRows)) {
      return rawSourceList.slice(0, SERVICES_PER_PAGE);
    }
    const start = (currentPage - 1) * SERVICES_PER_PAGE;
    return rawSourceList.slice(start, start + SERVICES_PER_PAGE);
  }, [usingServerPage, isDefaultUnfilteredPage1, hasAdditionalLocalRows, rawSourceList, currentPage]);

  const handlePageChange = (nextPage) => {
    const safeTotalPages = Math.max(1, effectiveMeta.totalPages || 1);
    const target = Math.max(1, Math.min(nextPage, safeTotalPages));
    if (target === currentPage) return;
    setCurrentPage(target);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Page Header */}
      <PageHeader
        title="Services"
        badge={
          activeServicesCount > 0 ? (
            <Badge variant="primary" size="md">
              {activeServicesCount} Active Tickets
            </Badge>
          ) : null
        }
        inlineAction={
          <AddIconButton
            onClick={() => setIsFormOpen(true)}
            label="Add Service Request"
          />
        }
      />

      {/* Summary Cards Grid - 2x4 on mobile/tablet, single row of 8 on desktop */}
      <div className="grid grid-cols-4 lg:grid-cols-8 gap-1.5 sm:gap-2.5">
        {SUMMARY_CARDS.map((card) => {
          const Icon = card.icon;
          const count = statusCounts[card.id] || 0;
          const isActive = activeTab === card.id;

          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setActiveTab(card.id)}
              title={`${card.label}: ${count}`}
              aria-label={`${card.label}: ${count}`}
              aria-pressed={isActive}
              className={`rounded-xl sm:rounded-2xl py-2 px-1 sm:py-2.5 sm:px-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer active:scale-95 ${
                isActive
                  ? 'bg-gradient-to-br from-blue-600/90 via-blue-500/85 to-sky-500/90 dark:from-blue-600/85 dark:to-sky-500/80 backdrop-blur-md border border-white/75 dark:border-sky-300/45 text-white shadow-[0_8px_18px_-4px_rgba(37,99,235,0.32),inset_0_1px_0_rgba(255,255,255,0.55)]'
                  : 'glass-stat-white text-black dark:text-white hover:-translate-y-0.5'
              }`}
            >
              <div className="flex items-center justify-center gap-1 sm:gap-1.5">
                <span
                  className={`w-5 h-5 sm:w-7 sm:h-7 rounded-md sm:rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white border border-white/35'
                      : card.chipClass
                  }`}
                >
                  <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5" strokeWidth={1.6} />
                </span>
                <span className="text-xs sm:text-base font-medium leading-none tabular-nums">
                  {count}
                </span>
              </div>
              <span
                className={`text-[9.5px] sm:text-[11px] font-normal leading-none tracking-tight whitespace-nowrap ${
                  isActive
                    ? 'text-white/90'
                    : 'text-black/55 dark:text-slate-300/85'
                }`}
              >
                {card.shortLabel || card.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search by ticket ID, title, problem description..."
          className="w-full sm:max-w-md"
        />

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-blue-500 dark:text-sky-400 shrink-0" />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full sm:w-auto px-3 py-2.5 glass-input rounded-xl text-xs font-medium text-black dark:text-white focus:outline-none"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Services Grid */}
      <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 transition-opacity ${isPageLoading ? 'opacity-60' : 'opacity-100'}`}>
        {filteredServices.map((ticket) => (
          <ServiceCard
            key={ticket.id}
            ticket={ticket}
            onInspect={(t) => {
              setInspectAction(null);
              setInspectTicket(t);
            }}
            onDoneClick={(t) => {
              setInspectAction('done');
              setInspectTicket(t);
            }}
            onNotDoneClick={(t) => {
              setInspectAction('not_done');
              setInspectTicket(t);
            }}
          />
        ))}
      </div>

      {/* Pagination Bar (shown when more than 10 services exist) */}
      {(effectiveMeta.total > SERVICES_PER_PAGE || effectiveMeta.totalPages > 1) && (
        <div className="glass-stat-white rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <span className="text-black/70 dark:text-slate-300 font-medium tabular-nums">
            Showing {(currentPage - 1) * SERVICES_PER_PAGE + (filteredServices.length > 0 ? 1 : 0)}
            –{(currentPage - 1) * SERVICES_PER_PAGE + filteredServices.length} of {effectiveMeta.total}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1 || isPageLoading}
              onClick={() => handlePageChange(currentPage - 1)}
              aria-label="Previous page"
              className="h-8 px-2.5 rounded-xl bg-white/70 dark:bg-slate-800/70 border border-blue-100/80 dark:border-slate-700 text-black dark:text-white inline-flex items-center gap-1 font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>

            {Array.from({ length: effectiveMeta.totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === effectiveMeta.totalPages || Math.abs(p - currentPage) <= 1)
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
                      disabled={isPageLoading}
                      onClick={() => handlePageChange(pageNum)}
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
              disabled={currentPage >= effectiveMeta.totalPages || isPageLoading}
              onClick={() => handlePageChange(currentPage + 1)}
              aria-label="Next page"
              className="h-8 px-2.5 rounded-xl bg-white/70 dark:bg-slate-800/70 border border-blue-100/80 dark:border-slate-700 text-black dark:text-white inline-flex items-center gap-1 font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {!isPageLoading && filteredServices.length === 0 && (
        <EmptyState
          icon={Wrench}
          title="No Service Requests Found"
          actionLabel="Add Service Request"
          actionIcon={Plus}
          onAction={() => setIsFormOpen(true)}
        />
      )}

      {/* The Request Form Modal — Opened strictly on user click */}
      <ServiceRequestModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
      />

      {/* Inspection Modal — Allows reviewing live tracking without opening request form */}
      <ServiceDetailsModal
        isOpen={!!inspectTicket}
        initialAction={inspectAction}
        ticket={
          inspectTicket
            ? (rawSourceList.find((s) => s.id === inspectTicket.id) ||
               serviceRequests.find((s) => s.id === inspectTicket.id) ||
               inspectTicket)
            : null
        }
        onClose={() => {
          setInspectTicket(null);
          setInspectAction(null);
        }}
      />
    </div>
  );
}
