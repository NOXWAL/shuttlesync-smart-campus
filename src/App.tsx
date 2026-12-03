import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SimulationProvider, useSimulation } from './context/SimulationContext';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { ShuttleCursor } from './components/common/ShuttleCursor';
import { FleetDashboardView } from './components/fleet/FleetDashboardView';
import { VehicleManagementView } from './components/fleet/VehicleManagementView';
import { DriverManagementView } from './components/drivers/DriverManagementView';
import { RouteManagementView } from './components/routes/RouteManagementView';
import { StudentManagementView } from './components/students/StudentManagementView';
import { PassengerOccupancyView } from './components/occupancy/PassengerOccupancyView';
import { NotificationListView } from './components/notifications/NotificationListView';
import { AnalyticsDashboardView } from './components/analytics/AnalyticsDashboardView';
import { SimulationSettingsView } from './components/settings/SimulationSettingsView';
import { RoutePlannerView } from './components/planner/RoutePlannerView';
import { DesignThinkingDocView } from './components/designThinking/DesignThinkingDocView';
import { AdminPortalView } from './components/portals/AdminPortalView';
import { StaffPortalView } from './components/portals/StaffPortalView';
import { StudentPortalView } from './components/portals/StudentPortalView';
import { GuestPortalView } from './components/portals/GuestPortalView';
import { LoginPage } from './components/auth/LoginPage';
import { RegisterPage } from './components/auth/RegisterPage';
import { ForgotPasswordModal } from './components/auth/ForgotPasswordModal';
import { ProfileModal } from './components/auth/ProfileModal';
import { ForbiddenView } from './components/auth/ForbiddenView';
import { getDashboardRouteForRole, isTabAllowedForRole } from './lib/rbacCrypto';
import { UserRole } from './types';
import { Bus } from 'lucide-react';

const AppContent: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { setUserRole } = useSimulation();

  // Collapsible sidebar state on desktop + drawer state on mobile
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Hash-based navigation for single-page app robustness
  const [activeTab, setActiveTab] = useState<string>(() => {
    const hash = window.location.hash.replace('#', '').replace(/^\//, '');
    return hash || 'overview';
  });

  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Keep simulation role synced strictly with authenticated user role
  useEffect(() => {
    if (user?.role) {
      setUserRole(user.role);
    } else {
      setUserRole('guest');
    }
  }, [user?.role, setUserRole]);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '').replace(/^\//, '');
      if (hash) setActiveTab(hash);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleSelectTab = (tab: string) => {
    const cleanTab = tab.replace(/^\//, '');
    setActiveTab(cleanTab);
    window.location.hash = cleanTab;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccess = (role: UserRole) => {
    setAuthModalMode(null);
    handleSelectTab(getDashboardRouteForRole(role));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-200">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center mx-auto shadow-lg animate-spin">
            <Bus className="w-6 h-6" />
          </div>
          <p className="text-xs font-bold text-slate-300 tracking-wider uppercase">Loading ShuttleSync Fleet Control...</p>
        </div>
      </div>
    );
  }

  const currentRole = user?.role || null;
  const isRouteAllowed = isTabAllowedForRole(activeTab, currentRole);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex font-sans antialiased selection:bg-blue-600 selection:text-white">
      {/* Desktop Animated Shuttle Cursor */}
      <ShuttleCursor />

      {/* Fixed Collapsible Left Sidebar + Mobile Drawer */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onOpenProfile={() => {
          if (isAuthenticated) setProfileModalOpen(true);
          else setAuthModalMode('login');
        }}
      />

      {/* Main Content Area (Responsive offset on lg+) */}
      <div
        className={`flex-1 flex flex-col min-h-screen min-w-0 transition-all duration-300 ${
          isSidebarCollapsed ? 'lg:ml-18' : 'lg:ml-64'
        }`}
      >
        {/* Top Header */}
        <TopHeader
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          onOpenAuth={mode => setAuthModalMode(mode)}
          onOpenProfile={() => {
            if (isAuthenticated) setProfileModalOpen(true);
            else setAuthModalMode('login');
          }}
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        {/* Viewport Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* STANDALONE LOGIN & REGISTER ROUTES */}
          {activeTab === 'login' && (
            <LoginPage
              isStandalone
              onSuccess={handleAuthSuccess}
              onSwitchToRegister={() => handleSelectTab('register')}
              onForgotPassword={() => setForgotPasswordOpen(true)}
            />
          )}

          {activeTab === 'register' && (
            <RegisterPage
              isStandalone
              onSuccess={handleAuthSuccess}
              onSwitchToLogin={() => handleSelectTab('login')}
            />
          )}

          {/* STRICT RBAC ROUTE GUARD */}
          {activeTab !== 'login' && activeTab !== 'register' && !isRouteAllowed && (
            <ForbiddenView
              currentRole={currentRole}
              attemptedRoute={activeTab}
              onNavigateTab={handleSelectTab}
              onOpenLogin={() => setAuthModalMode('login')}
            />
          )}

          {/* AUTHORIZED PORTALS & MODULES */}
          {activeTab !== 'login' && activeTab !== 'register' && isRouteAllowed && (
            <>
              {activeTab === 'admin' && <AdminPortalView onNavigateTab={handleSelectTab} />}
              {activeTab === 'staff' && <StaffPortalView onNavigateTab={handleSelectTab} />}
              {activeTab === 'student' && <StudentPortalView onNavigateTab={handleSelectTab} />}
              {activeTab === 'guest' && (
                <GuestPortalView
                  onNavigateTab={handleSelectTab}
                  onUpgradeToStudent={() => setAuthModalMode('register')}
                />
              )}

              {(activeTab === 'overview' || activeTab === 'live-map' || activeTab === 'tracking') && (
                <FleetDashboardView onNavigateTab={handleSelectTab} />
              )}

              {activeTab === 'fleet' && <VehicleManagementView onNavigateTab={handleSelectTab} />}
              {activeTab === 'drivers' && <DriverManagementView />}
              {activeTab === 'routes' && <RouteManagementView onNavigateTab={handleSelectTab} />}
              {(activeTab === 'students' || activeTab === 'dashboard') && (
                <StudentManagementView
                  onNavigateTab={handleSelectTab}
                  onOpenProfile={() => setProfileModalOpen(true)}
                />
              )}
              {activeTab === 'occupancy' && <PassengerOccupancyView />}
              {activeTab === 'notifications' && <NotificationListView />}
              {activeTab === 'analytics' && <AnalyticsDashboardView />}
              {activeTab === 'settings' && <SimulationSettingsView />}
              {activeTab === 'planner' && <RoutePlannerView />}
              {activeTab === 'design-thinking' && <DesignThinkingDocView />}
            </>
          )}
        </main>

        {/* Footer */}
        <footer className="py-4 px-6 border-t border-slate-200 bg-white text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2 mt-auto">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-800">ShuttleSync 2.0</span>
            <span>•</span>
            <span>Lovely Professional University, Phagwara, Punjab</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => handleSelectTab('design-thinking')}
              className="text-blue-600 hover:underline font-semibold"
            >
              INT335 Design Thinking (P05)
            </button>
            <span>•</span>
            <span>Team: Maanas Pandey (manas0306-ops) & Ujjwal Tyagi (NOXWAL)</span>
          </div>
        </footer>
      </div>

      {/* AUTHENTICATION MODALS */}
      {authModalMode === 'login' && (
        <LoginPage
          onSuccess={handleAuthSuccess}
          onSwitchToRegister={() => setAuthModalMode('register')}
          onForgotPassword={() => {
            setAuthModalMode(null);
            setForgotPasswordOpen(true);
          }}
          onClose={() => setAuthModalMode(null)}
        />
      )}

      {authModalMode === 'register' && (
        <RegisterPage
          onSuccess={handleAuthSuccess}
          onSwitchToLogin={() => setAuthModalMode('login')}
          onClose={() => setAuthModalMode(null)}
        />
      )}

      {forgotPasswordOpen && (
        <ForgotPasswordModal
          isOpen={forgotPasswordOpen}
          onClose={() => setForgotPasswordOpen(false)}
          onBackToLogin={() => {
            setForgotPasswordOpen(false);
            setAuthModalMode('login');
          }}
        />
      )}

      {profileModalOpen && (
        <ProfileModal
          isOpen={profileModalOpen}
          onClose={() => setProfileModalOpen(false)}
        />
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <SimulationProvider>
        <AppContent />
      </SimulationProvider>
    </AuthProvider>
  );
};

export default App;
