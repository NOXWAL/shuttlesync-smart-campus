import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSimulation } from '../../context/SimulationContext';
import { CAMPUS_STOPS, SHUTTLE_ROUTES } from '../../data/campusData';
import {
  Search,
  Bell,
  Shield,
  Menu,
  Bus,
  MapPin,
  Route,
} from 'lucide-react';

interface TopHeaderProps {
  activeTab: string;
  onSelectTab: (tab: string) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenProfile: () => void;
  onOpenMobileMenu: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  activeTab,
  onSelectTab,
  onOpenAuth,
  onOpenProfile,
  onOpenMobileMenu,
  searchQuery,
  onSearchChange,
}) => {
  const { user, isAuthenticated } = useAuth();
  const { shuttles, setSelectedShuttleId, setSelectedStopId } = useSimulation();
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Ctrl+K shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const getBreadcrumbTitle = (tab: string) => {
    switch (tab) {
      case 'admin':
        return 'Admin Control Portal';
      case 'staff':
        return 'Staff Operations Workspace';
      case 'student':
        return 'Student Commuter Portal';
      case 'guest':
        return 'Guest Visitor Portal';
      case 'login':
        return 'Sign In';
      case 'register':
        return 'Create Account';
      case 'overview':
        return 'Fleet Operations Center';
      case 'live-map':
      case 'tracking':
        return 'LPU Real-Time Live Radar';
      case 'routes':
        return 'Campus Route Management';
      case 'fleet':
        return 'Vehicle Fleet Directory';
      case 'drivers':
        return 'Driver Roster & Telemetry';
      case 'students':
        return 'Student Directory';
      case 'occupancy':
        return 'Passenger Occupancy & Crowd Radar';
      case 'notifications':
        return 'System Dispatch & Announcements';
      case 'analytics':
        return 'Performance Analytics & Carbon Metrics';
      case 'settings':
        return 'Fleet Simulation & API Config';
      case 'planner':
        return 'Campus Journey Planner';
      case 'design-thinking':
        return 'INT335 Design Thinking Dossier (P05)';
      default:
        return 'Fleet Management';
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const matchingShuttles = q
    ? shuttles.filter(s => s.name.toLowerCase().includes(q) || s.driverName.toLowerCase().includes(q)).slice(0, 3)
    : [];
  const matchingStops = q
    ? CAMPUS_STOPS.filter(st => st.name.toLowerCase().includes(q) || st.code.toLowerCase().includes(q)).slice(0, 3)
    : [];
  const matchingRoutes = q
    ? SHUTTLE_ROUTES.filter(r => r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)).slice(0, 2)
    : [];

  const hasResults = matchingShuttles.length > 0 || matchingStops.length > 0 || matchingRoutes.length > 0;

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 shadow-xs">
      {/* Left: Mobile Menu + Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider hidden sm:block">
          ShuttleSync
        </div>
        <span className="text-slate-300 hidden sm:block">/</span>
        <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
          {getBreadcrumbTitle(activeTab)}
        </h1>
      </div>

      {/* Center: Interactive Search Bar */}
      <div className="flex-1 max-w-md mx-4 hidden md:block relative">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            placeholder="Search shuttles, routes, stops... (Ctrl+K)"
            className="w-full pl-9 pr-4 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
          />
        </div>

        {searchFocused && q && (
          <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl border border-slate-200 shadow-xl p-2 z-50 space-y-1 text-xs">
            {!hasResults ? (
              <div className="px-3 py-2 text-slate-400">No shuttles, stops, or routes matched "{searchQuery}"</div>
            ) : (
              <>
                {matchingShuttles.map(s => (
                  <button
                    key={s.id}
                    onMouseDown={() => {
                      setSelectedShuttleId(s.id);
                      onSelectTab('live-map');
                      onSearchChange('');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-blue-50 flex items-center justify-between"
                  >
                    <span className="font-bold text-slate-900 flex items-center gap-2">
                      <Bus className="w-3.5 h-3.5 text-blue-600" /> {s.name}
                    </span>
                    <span className="text-[10px] text-slate-500">{s.status}</span>
                  </button>
                ))}
                {matchingStops.map(st => (
                  <button
                    key={st.id}
                    onMouseDown={() => {
                      setSelectedStopId(st.id);
                      onSelectTab('live-map');
                      onSearchChange('');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-blue-50 flex items-center justify-between"
                  >
                    <span className="font-semibold text-slate-800 flex items-center gap-2 truncate">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> {st.name}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">{st.code}</span>
                  </button>
                ))}
                {matchingRoutes.map(r => (
                  <button
                    key={r.id}
                    onMouseDown={() => {
                      onSelectTab('live-map');
                      onSearchChange('');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-blue-50 flex items-center justify-between"
                  >
                    <span className="font-semibold text-slate-800 flex items-center gap-2">
                      <Route className="w-3.5 h-3.5 text-purple-600" /> {r.name}
                    </span>
                    <span className="text-[10px] font-bold text-blue-600">{r.code}</span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {/* Right: Operational Status, Role, Notifications, Profile */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        <div className="hidden xl:flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md text-[11px] font-semibold text-emerald-700">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>{shuttles.length} Vehicles Online</span>
        </div>

        {/* Authenticated Role Pill */}
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 capitalize">
          <Shield className="w-3.5 h-3.5 text-blue-600" />
          <span>{user ? `${user.role}` : 'Guest Preview'}</span>
        </div>

        {/* Notification Bell */}
        <button
          onClick={() => onSelectTab('notifications')}
          className="relative p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors focus:outline-none"
          title="View Notifications"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-blue-600" />
        </button>

        <div className="w-px h-6 bg-slate-200" />

        {isAuthenticated && user ? (
          <button
            onClick={onOpenProfile}
            className="flex items-center gap-2.5 p-1 pl-2 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-all focus:outline-none"
          >
            <div className="text-right hidden sm:block leading-tight">
              <div className="text-xs font-bold text-slate-900">{user.fullName}</div>
              <div className="text-[10px] text-slate-500 font-mono uppercase">
                {user.role} • {user.studentId}
              </div>
            </div>
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold text-xs flex items-center justify-center shadow-xs">
              {user.fullName.charAt(0).toUpperCase()}
            </div>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={() => onOpenAuth('login')}
              className="text-xs font-semibold text-slate-700 hover:text-blue-600 px-2.5 py-1.5 rounded-md hover:bg-slate-50 transition-colors"
            >
              Sign In
            </button>
            <button
              onClick={() => onOpenAuth('register')}
              className="text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-md shadow-xs transition-colors"
            >
              Register
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
