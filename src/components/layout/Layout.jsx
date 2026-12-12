import React, { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import MobileNav from './MobileNav';
import { useAuth } from '../../context/AuthContext';
import { ShieldAlert, Settings } from 'lucide-react';

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { currentUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isPrivacyRestricted = Boolean(currentUser?.isOwnerPrivacyRestricted) && location.pathname !== '/profile';

  return (
    <div className="min-h-screen relative overflow-x-hidden flex bg-gradient-to-br from-blue-50/70 via-slate-50/50 to-sky-50/60 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      {/* Decorative ambient glassmorphism light orbs */}
      <div className="fixed -top-32 -left-32 w-96 h-96 bg-blue-400/15 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="fixed top-1/3 -right-32 w-[30rem] h-[30rem] bg-sky-300/20 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="fixed -bottom-32 left-1/4 w-[28rem] h-[28rem] bg-indigo-300/15 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Sidebar for desktop & mobile drawer */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main app shell with fixed distance from sidebar across all resolutions & zoom levels */}
      <div className="flex-1 lg:pl-[276px] flex flex-col min-w-0">
        <Navbar />

        <main className="flex-1 px-3 sm:px-4 lg:pl-4 lg:pr-5 xl:pl-5 xl:pr-6 pt-2 sm:pt-2.5 pb-24 sm:pb-6 lg:pb-10 w-full">
          {isPrivacyRestricted ? (
            <div className="max-w-xl mx-auto mt-8 p-6 rounded-3xl glass-card border border-amber-200/80 shadow-glass text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Flat Currently Occupied by Approved Tenant
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                For tenant privacy, all service requests, visitor approvals, gate passes, vehicles, and household activity for{' '}
                <span className="font-semibold">Flat {currentUser?.flatNumber}</span> are temporarily managed exclusively by{' '}
                <span className="font-semibold text-blue-700 dark:text-sky-300">{currentUser?.activeTenantName || 'the approved tenant'}</span>.
              </p>
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm cursor-pointer transition-colors"
              >
                <Settings className="w-4 h-4" />
                <span>Manage Tenant in Profile &amp; Settings</span>
              </button>
            </div>
          ) : (
            <Outlet />
          )}
        </main>

        {/* Mobile bottom nav dock */}
        <MobileNav onOpenMenu={() => setSidebarOpen(true)} />
      </div>
    </div>
  );
}
