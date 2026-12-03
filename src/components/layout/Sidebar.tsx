import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { isTabAllowedForRole } from '../../lib/rbacCrypto';
import {
  LayoutDashboard,
  MapPin,
  Route,
  Bus,
  Users,
  GraduationCap,
  PieChart,
  Bell,
  BarChart3,
  Settings,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Shield,
  ShieldCheck,
  Briefcase,
  Globe,
  Compass,
  X,
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  onSelectTab: (tab: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenProfile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  isCollapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenProfile,
}) => {
  const { user, isAuthenticated, signOut } = useAuth();
  const role = user?.role || null;

  const allNavItems = [
    { id: 'admin', label: 'Admin Portal', icon: ShieldCheck },
    { id: 'staff', label: 'Staff Workspace', icon: Briefcase },
    { id: 'student', label: 'Student Portal', icon: GraduationCap },
    { id: 'guest', label: 'Guest Portal', icon: Globe },
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'live-map', label: 'Live Map', icon: MapPin },
    { id: 'planner', label: 'Route Planner', icon: Compass },
    { id: 'routes', label: 'Route Management', icon: Route },
    { id: 'fleet', label: 'Shuttle Fleet', icon: Bus },
    { id: 'drivers', label: 'Drivers', icon: Users },
    { id: 'students', label: 'Student Directory', icon: GraduationCap },
    { id: 'occupancy', label: 'Passenger Occupancy', icon: PieChart },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: '2' },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const visibleNavItems = allNavItems.filter(item => isTabAllowedForRole(item.id, role));

  const handleNavClick = (tabId: string) => {
    onSelectTab(tabId);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed top-0 left-0 bottom-0 z-50 bg-[#0f172a] text-slate-300 flex flex-col border-r border-slate-800 transition-all duration-300 ${
          isCollapsed ? 'lg:w-18' : 'lg:w-64'
        } w-64 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Top Branding Section */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800/80">
          <button
            onClick={() => handleNavClick(role || 'overview')}
            className="flex items-center gap-3 text-left focus:outline-none overflow-hidden"
          >
            <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center text-white shrink-0 shadow-sm">
              <Bus className="w-5 h-5" />
            </div>
            {(!isCollapsed || mobileOpen) && (
              <div className="truncate">
                <span className="text-sm font-black text-white tracking-tight flex items-center gap-1.5">
                  ShuttleSync
                  <span className="text-[10px] font-bold text-blue-400 bg-blue-900/50 px-1.5 py-0.5 rounded border border-blue-700/50">2.0</span>
                </span>
                <span className="text-[10px] text-slate-400 block tracking-tight truncate">
                  LPU Transit Control
                </span>
              </div>
            )}
          </button>

          <button
            onClick={onToggleCollapse}
            className="hidden lg:block text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-800 transition-colors focus:outline-none"
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          <button
            onClick={onCloseMobile}
            className="lg:hidden text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-800"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Authenticated Role Badge (Read-only — cannot be spoofed) */}
        {(!isCollapsed || mobileOpen) && (
          <div className="px-4 py-3 border-b border-slate-800/60 bg-slate-900/60">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
              Authenticated Access Role
            </div>
            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-xs font-bold text-white capitalize flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-blue-400" />
                {role ? `${role} Role` : 'Not Signed In'}
              </span>
              <span className="text-[10px] font-mono text-emerald-400">
                {role ? 'Verified' : 'Public'}
              </span>
            </div>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
          {visibleNavItems.map(item => {
            const Icon = item.icon;
            const isActive =
              activeTab === item.id ||
              (item.id === 'live-map' && activeTab === 'tracking');

            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all group relative ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'
                  }`}
                />

                {(!isCollapsed || mobileOpen) && (
                  <span className="flex-1 text-left truncate">{item.label}</span>
                )}

                {(!isCollapsed || mobileOpen) && item.badge && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                      isActive
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-800 text-blue-400 border border-slate-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          {/* Design Thinking Link */}
          <div className="pt-3 mt-3 border-t border-slate-800/60">
            <button
              onClick={() => handleNavClick('design-thinking')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all group ${
                activeTab === 'design-thinking'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-emerald-400 hover:text-emerald-300 hover:bg-slate-800/70'
              }`}
              title={isCollapsed ? 'INT335 Design Thinking' : undefined}
            >
              <BookOpen className="w-4 h-4 shrink-0 text-emerald-400" />
              {(!isCollapsed || mobileOpen) && (
                <span className="flex-1 text-left truncate">Design Thinking P05</span>
              )}
            </button>
          </div>
        </nav>

        {/* User / Session Footer */}
        <div className="p-3 border-t border-slate-800 bg-slate-950/60">
          {isAuthenticated && user ? (
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={onOpenProfile}
                className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-80 transition-opacity"
                title="View Account Profile"
              >
                <div className="w-8 h-8 rounded-full bg-blue-600/30 border border-blue-500/50 flex items-center justify-center text-xs font-bold text-blue-300 shrink-0">
                  {user.fullName
                    .split(' ')
                    .map(n => n[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2)}
                </div>
                {(!isCollapsed || mobileOpen) && (
                  <div className="truncate">
                    <div className="text-xs font-bold text-white truncate">{user.fullName}</div>
                    <div className="text-[10px] text-slate-400 truncate uppercase font-mono">
                      {user.role} • {user.studentId}
                    </div>
                  </div>
                )}
              </button>

              {(!isCollapsed || mobileOpen) && (
                <button
                  onClick={signOut}
                  className="text-slate-400 hover:text-rose-400 p-1.5 rounded hover:bg-slate-800 transition-colors"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            <button
              onClick={() => handleNavClick('login')}
              className="w-full py-2 px-3 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Shield className="w-3.5 h-3.5" />
              {(!isCollapsed || mobileOpen) && <span>Sign In</span>}
            </button>
          )}
        </div>
      </aside>
    </>
  );
};
