import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../components/common/PageHeader';
import AddIconButton from '../components/common/AddIconButton';
import SearchInput from '../components/common/SearchInput';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import FilterDropdown from '../components/common/FilterDropdown';
import Pagination from '../components/common/Pagination';
import { ShimmerCards, useCappedShimmer } from '../components/common/Shimmer';
import VisitorCard from '../components/visitors/VisitorCard';
import VisitorDetailsModal from '../components/visitors/VisitorDetailsModal';
import PassCard from '../components/passes/PassCard';
import { submitVisitorDecision } from '../utils/visitorActions';
import CreatePassModal from '../components/passes/CreatePassModal';
import PassTicketModal from '../components/passes/PassTicketModal';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import { useToast } from '../context/ToastContext';
import { UserCheck, Filter, QrCode, Plus } from 'lucide-react';

const TABS = [
  { id: 'all', label: 'All Visitors' },
  { id: 'Pending', label: 'Pending Approval' },
  { id: 'Approved', label: 'Approved' },
  { id: 'pre-approved', label: 'Pre-Approved Visitors' },
  { id: 'Rejected', label: 'Rejected' },
  { id: 'Completed', label: 'Completed' }
];

const PASS_STATUS_TABS = [
  { id: 'all', label: 'All Passes' },
  { id: 'Active', label: 'Upcoming' },
  { id: 'Used', label: 'Used' },
  { id: 'Cancelled', label: 'Cancelled' }
];

const VISITORS_PER_PAGE = 10;

export default function VisitorsPage() {
  const { currentUser } = useAuth();
  const {
    visitors,
    pendingVisitorsCount,
    decideVisitor,
    preApprovedPasses,
    activePassesCount
  } = useHousehold();
  const { addToast } = useToast();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'pre-approved' ? 'pre-approved' : 'Pending';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [passStatusFilter, setPassStatusFilter] = useState('Active');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [isPageChanging, setIsPageChanging] = useState(false);
  const showPageShimmer = useCappedShimmer(isPageChanging, 3000);

  const [activeVisitorDetails, setActiveVisitorDetails] = useState(null);

  // Pre-approved pass modals
  const [isCreatePassOpen, setIsCreatePassOpen] = useState(false);
  const [selectedPass, setSelectedPass] = useState(null);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'pre-approved') {
      setActiveTab('pre-approved');
    }
  }, [searchParams]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    if (tabId === 'pre-approved') {
      setSearchParams({ tab: 'pre-approved' }, { replace: true });
    } else {
      searchParams.delete('tab');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleDecisionClick = (visitor, decision) => {
    return submitVisitorDecision({
      visitor,
      decision,
      currentUser,
      decideVisitor,
      addToast
    });
  };

  // Filtered visitor list
  const filteredVisitors = useMemo(() => {
    return visitors.filter((v) => {
      // Status filter
      if (activeTab !== 'all' && v.status !== activeTab) {
        return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchName = v.name.toLowerCase().includes(query);
        const matchCompany = (v.company || '').toLowerCase().includes(query);
        const matchPlate = (v.vehicleNumber || '').toLowerCase().includes(query);
        const matchPurpose = (v.purpose || '').toLowerCase().includes(query);
        if (!matchName && !matchCompany && !matchPlate && !matchPurpose) {
          return false;
        }
      }

      return true;
    });
  }, [visitors, activeTab, searchQuery]);

  // Filtered pre-approved passes list
  const filteredPasses = useMemo(() => {
    return preApprovedPasses.filter((p) => {
      if (passStatusFilter !== 'all' && p.status !== passStatusFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchName = p.guestName.toLowerCase().includes(query);
        const matchId = p.id.toLowerCase().includes(query);
        const matchOtp = p.otp.includes(query);
        const matchVehicle = (p.vehicleNumber || '').toLowerCase().includes(query);
        if (!matchName && !matchId && !matchOtp && !matchVehicle) {
          return false;
        }
      }
      return true;
    });
  }, [preApprovedPasses, passStatusFilter, searchQuery]);

  // Reset to page 1 when filters/tab/search change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, passStatusFilter, searchQuery]);

  const activeTotalItems = activeTab === 'pre-approved' ? filteredPasses.length : filteredVisitors.length;
  const totalPages = Math.max(1, Math.ceil(activeTotalItems / VISITORS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedVisitors = useMemo(() => {
    const start = (safeCurrentPage - 1) * VISITORS_PER_PAGE;
    return filteredVisitors.slice(start, start + VISITORS_PER_PAGE);
  }, [filteredVisitors, safeCurrentPage]);

  const paginatedPasses = useMemo(() => {
    const start = (safeCurrentPage - 1) * VISITORS_PER_PAGE;
    return filteredPasses.slice(start, start + VISITORS_PER_PAGE);
  }, [filteredPasses, safeCurrentPage]);

  const handlePageChange = (nextPage) => {
    const target = Math.max(1, Math.min(nextPage, totalPages));
    if (target === safeCurrentPage) return;
    setIsPageChanging(true);
    setCurrentPage(target);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setTimeout(() => setIsPageChanging(false), 220);
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Page Header */}
      <PageHeader
        title="My Visitors"
        badge={
          activeTab === 'pre-approved' ? (
            activePassesCount > 0 ? (
              <Badge variant="primary" size="sm">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-sky-400 animate-pulse" />
                {activePassesCount} Active
              </Badge>
            ) : null
          ) : pendingVisitorsCount > 0 ? (
            <Badge variant="primary" size="sm">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-sky-400 animate-pulse" />
              {pendingVisitorsCount} Pending
            </Badge>
          ) : null
        }
        inlineAction={
          <AddIconButton
            onClick={() => setIsCreatePassOpen(true)}
            label="Create Pre-Visitor Pass"
          />
        }
      />

      {/* Search & Status Filter Dropdown Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder={
            activeTab === 'pre-approved'
              ? 'Search by guest name, pass number, OTP, or vehicle plate...'
              : 'Search by visitor name, company, vehicle plate...'
          }
          className="w-full sm:max-w-md"
        />

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-2 flex-1 sm:flex-initial">
            <Filter className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" strokeWidth={1.5} />
            <FilterDropdown
              ariaLabel="Filter visitors by status"
              value={activeTab}
              onChange={handleTabChange}
              className="flex-1 sm:w-52"
              options={TABS.map((tab) => {
                const count =
                  tab.id === 'all'
                    ? visitors.length
                    : tab.id === 'pre-approved'
                      ? preApprovedPasses.length
                      : visitors.filter((v) => v.status === tab.id).length;
                return { value: tab.id, label: `${tab.label} (${count})` };
              })}
            />
          </div>

          {activeTab === 'pre-approved' && (
            <FilterDropdown
              ariaLabel="Filter pre-approved passes"
              value={passStatusFilter}
              onChange={setPassStatusFilter}
              className="w-36 sm:w-40"
              options={PASS_STATUS_TABS.map((tab) => {
                const count =
                  tab.id === 'all'
                    ? preApprovedPasses.length
                    : preApprovedPasses.filter((p) => p.status === tab.id).length;
                return { value: tab.id, label: `${tab.label} (${count})` };
              })}
            />
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {showPageShimmer ? (
        <ShimmerCards count={4} />
      ) : activeTab === 'pre-approved' ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {paginatedPasses.map((pass) => (
              <PassCard
                key={pass.id}
                pass={pass}
                onViewPass={(p) => setSelectedPass(p)}
              />
            ))}
          </div>

          <Pagination
            currentPage={safeCurrentPage}
            totalPages={totalPages}
            totalItems={filteredPasses.length}
            pageSize={VISITORS_PER_PAGE}
            visibleCount={paginatedPasses.length}
            onPageChange={handlePageChange}
          />

          {filteredPasses.length === 0 && (
            <EmptyState
              icon={QrCode}
              title={
                passStatusFilter === 'Active'
                  ? 'No Active Pre-Approved Passes'
                  : 'No Visitor Passes Found'
              }
              actionLabel="Generate Guest Pass"
              actionIcon={Plus}
              onAction={() => setIsCreatePassOpen(true)}
            />
          )}
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {paginatedVisitors.map((visitor) => (
              <VisitorCard
                key={visitor.id}
                visitor={visitor}
                onInspect={(v) => setActiveVisitorDetails(v)}
                onDecision={handleDecisionClick}
              />
            ))}
          </div>

          <Pagination
            currentPage={safeCurrentPage}
            totalPages={totalPages}
            totalItems={filteredVisitors.length}
            pageSize={VISITORS_PER_PAGE}
            visibleCount={paginatedVisitors.length}
            onPageChange={handlePageChange}
          />

          {filteredVisitors.length === 0 && (
            <EmptyState
              icon={UserCheck}
              title={
                activeTab === 'Pending'
                  ? 'No Pending Visitor Requests'
                  : 'No Visitors Found'
              }
              actionLabel="Create Pre-Visitor Pass"
              actionIcon={Plus}
              onAction={() => setIsCreatePassOpen(true)}
            />
          )}
        </>
      )}

      {/* Visitor Modals */}
      <VisitorDetailsModal
        isOpen={!!activeVisitorDetails}
        visitor={
          activeVisitorDetails
            ? visitors.find((v) => v.id === activeVisitorDetails.id) || activeVisitorDetails
            : null
        }
        onClose={() => setActiveVisitorDetails(null)}
        onActionClick={(dec) => {
          const v = activeVisitorDetails;
          setActiveVisitorDetails(null);
          handleDecisionClick(v, dec);
        }}
      />

      {/* Pre-Approved Pass Modals */}
      <CreatePassModal
        isOpen={isCreatePassOpen}
        onClose={() => setIsCreatePassOpen(false)}
        onPassCreated={(newPass) => setSelectedPass(newPass)}
      />

      <PassTicketModal
        isOpen={!!selectedPass}
        pass={selectedPass}
        onClose={() => setSelectedPass(null)}
      />
    </div>
  );
}
