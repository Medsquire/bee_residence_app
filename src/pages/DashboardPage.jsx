import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import { useToast } from '../context/ToastContext';
import VisitorCard from '../components/visitors/VisitorCard';
import VisitorDetailsModal from '../components/visitors/VisitorDetailsModal';
import { submitVisitorDecision } from '../utils/visitorActions';
import { getTimeGreeting } from '../utils/formatters';
import {
  UserCheck,
  Wrench,
  QrCode,
  Car,
  Users,
  Bell,
  ArrowRight,
  ChevronRight,
  Building2,
  Home
} from 'lucide-react';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const {
    household,
    members,
    visitors,
    pendingVisitorsCount,
    activeServicesCount,
    activePassesCount,
    vehiclesCount,
    unreadNotificationsCount,
    isDashboardCoreLoading,
    isDashboardSecondaryLoading,
    decideVisitor
  } = useHousehold();
  const { addToast } = useToast();

  // Modals state
  const [activeVisitorDetails, setActiveVisitorDetails] = useState(null);

  const handleDecisionClick = (visitor, decision) => {
    return submitVisitorDecision({
      visitor,
      decision,
      currentUser,
      decideVisitor,
      addToast
    });
  };

  const recentVisitors = visitors.slice(0, 5);

  const overviewCards = [
    {
      id: 'visitors',
      label: 'Pending Visitors',
      value: pendingVisitorsCount,
      icon: UserCheck,
      to: '/visitors',
      variant: 'blue',
      hasPulse: pendingVisitorsCount > 0,
      loading: isDashboardCoreLoading
    },

    {
      id: 'passes',
      label: 'Upcoming Passes',
      value: activePassesCount,
      icon: QrCode,
      to: '/visitors?tab=pre-approved',
      variant: 'blue',
      loading: isDashboardCoreLoading
    },
    {
      id: 'services',
      label: 'Active Services',
      value: activeServicesCount,
      icon: Wrench,
      to: '/services',
      variant: 'white',
      loading: isDashboardCoreLoading
    },
    {
      id: 'vehicles',
      label: 'Vehicles',
      value: vehiclesCount,
      icon: Car,
      to: '/vehicles',
      variant: 'white',
      loading: isDashboardSecondaryLoading
    },
    {
      id: 'family',
      label: 'Family Members',
      value: members.length,
      icon: Users,
      to: '/family',
      variant: 'blue',
      loading: isDashboardSecondaryLoading
    },
    {
      id: 'notifications',
      label: 'Notifications',
      value: unreadNotificationsCount,
      icon: Bell,
      to: '/notifications',
      variant: 'white',
      hasPulse: unreadNotificationsCount > 0,
      loading: isDashboardSecondaryLoading
    }
  ];

  return (
    <div className="space-y-2.5 sm:space-y-3">
      {/* Top Greeting & Flat Card */}
      <div className="glass-greeting-card rounded-2xl p-3.5 sm:p-4 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-blue-400/15 dark:bg-blue-500/20 blur-2xl pointer-events-none"
        />

        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-normal text-black dark:text-white tracking-tight truncate">
              {getTimeGreeting()},{' '}
              <span className="text-blue-600 dark:text-sky-400 font-medium">
                {currentUser?.name?.split(' ')[0]}
              </span>
            </h2>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-normal text-black dark:text-white bg-blue-50/90 dark:bg-slate-800/90 px-2.5 py-0.5 rounded-full border border-blue-200/80 dark:border-slate-700">
              <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" strokeWidth={1.6} />
              <span>
                {household?.tower || currentUser?.tower || 'Tower A'} • Flat {household?.flatNumber || currentUser?.flatNumber || 'Unit'}
              </span>
            </p>
          </div>

          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-md shadow-blue-500/20 flex items-center justify-center shrink-0">
            <Home className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={1.5} />
          </div>
        </div>
      </div>

      {/* Exactly Two Rows of Small Compact Overview Cards (3 cols x 2 rows) */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {overviewCards.map((card) => {
          const Icon = card.icon;
          const isBlueCard = card.variant === 'blue';

          return (
            <button
              key={card.id}
              type="button"
              onClick={() => navigate(card.to)}
              className={`relative overflow-hidden rounded-xl sm:rounded-2xl p-2 sm:p-2.5 text-left flex flex-col justify-between cursor-pointer group hover:-translate-y-0.5 active:scale-[0.98] transition-all shadow-xs ${isBlueCard ? 'glass-stat-blue' : 'glass-stat-white'
                }`}
            >
              {/* Subtle glass ambient glow */}
              <div
                className={`absolute -top-8 -right-8 w-16 h-16 rounded-full blur-2xl pointer-events-none transition-colors duration-300 ${isBlueCard
                    ? 'bg-blue-400/20 group-hover:bg-blue-400/30'
                    : 'bg-sky-300/20 group-hover:bg-blue-400/25'
                  }`}
              />

              {/* Top row: [Icon chip] on left, [Count Number + Pulse dot + arrow] on right */}
              <div className="relative z-10 w-full flex items-center justify-between mb-1 sm:mb-1.5">
                <div
                  className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all duration-300 group-hover:scale-105 shrink-0 ${isBlueCard
                      ? 'bg-white/95 dark:bg-slate-800 text-blue-600 dark:text-sky-400 border border-blue-100 dark:border-slate-700 shadow-2xs'
                      : 'bg-gradient-to-br from-blue-600 to-sky-500 text-white border border-blue-400/30 shadow-2xs'
                    }`}
                >
                  <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5" strokeWidth={1.6} />
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {card.loading ? (
                    <span className="inline-block w-6 h-4 rounded-md bg-slate-200/80 dark:bg-slate-700 animate-pulse" />
                  ) : (
                    <span className="text-sm sm:text-base font-bold text-black dark:text-white tracking-tight leading-none tabular-nums">
                      {card.value}
                    </span>
                  )}
                  {card.hasPulse && (
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-500 opacity-75" />
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-blue-600" />
                    </span>
                  )}
                  <ChevronRight
                    className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 group-hover:text-blue-600 dark:group-hover:text-sky-400 group-hover:translate-x-0.5 transition-all"
                    strokeWidth={1.8}
                  />
                </div>
              </div>

              {/* Title / Label below */}
              <div className="relative z-10 min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-black dark:text-white leading-tight truncate">
                  {card.label}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Recent Visitor Activity */}
      <div className="glass-stat-white rounded-2xl p-3 sm:p-4">
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-sm sm:text-base font-medium text-black dark:text-white">Recent Visitor Activity</h3>
          <Link
            to="/visitors"
            className="text-xs font-medium text-blue-600 dark:text-sky-400 hover:text-blue-800 inline-flex items-center gap-1 transition-colors shrink-0"
          >
            <span>View all</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {isDashboardCoreLoading && recentVisitors.length === 0 && (
            <>
              <div className="h-24 rounded-2xl bg-white/60 dark:bg-slate-800/60 border border-white/80 animate-pulse" />
              <div className="h-24 rounded-2xl bg-white/60 dark:bg-slate-800/60 border border-white/80 animate-pulse" />
            </>
          )}
          {recentVisitors.map((visitor) => (
            <VisitorCard
              key={visitor.id}
              visitor={visitor}
              onInspect={(v) => setActiveVisitorDetails(v)}
              onDecision={handleDecisionClick}
            />
          ))}

          {!isDashboardCoreLoading && recentVisitors.length === 0 && (
            <p className="text-xs text-slate-800 dark:text-slate-200 text-center py-6 col-span-full">
              No recent visitor logs.
            </p>
          )}
        </div>
      </div>

      {/* Modal Dialogs */}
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
    </div>
  );
}
