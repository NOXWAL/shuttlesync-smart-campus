import React from 'react';
import { ShieldAlert, ArrowLeft, Lock } from 'lucide-react';
import { UserRole } from '../../types';
import { getDashboardRouteForRole } from '../../lib/rbacCrypto';

interface ForbiddenViewProps {
  currentRole: UserRole | null;
  attemptedRoute: string;
  onNavigateTab: (tab: string) => void;
  onOpenLogin: () => void;
}

export const ForbiddenView: React.FC<ForbiddenViewProps> = ({
  currentRole,
  attemptedRoute,
  onNavigateTab,
  onOpenLogin,
}) => {
  const safeTarget = currentRole ? getDashboardRouteForRole(currentRole) : 'login';

  return (
    <div className="bg-white rounded-xl border border-rose-200 shadow-xs p-8 max-w-xl mx-auto my-8 text-center space-y-5">
      <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
        {currentRole ? <ShieldAlert className="w-7 h-7" /> : <Lock className="w-7 h-7" />}
      </div>

      <div className="space-y-2">
        <span className="inline-block px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-black tracking-wider uppercase">
          403 Forbidden — Access Denied
        </span>
        <h2 className="text-xl font-black text-slate-900">
          Unauthorized Role Access Blocked
        </h2>
        <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
          {currentRole ? (
            <>
              Your current authenticated role (<strong className="uppercase text-slate-900">{currentRole}</strong>) does not have permission to access <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-rose-700">#{attemptedRoute}</code>. Strict role isolation is enforced.
            </>
          ) : (
            <>
              You must be signed in with an authorized account to access <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-rose-700">#{attemptedRoute}</code>.
            </>
          )}
        </p>
      </div>

      <div className="flex items-center justify-center gap-3 pt-2">
        {currentRole ? (
          <button
            onClick={() => onNavigateTab(safeTarget)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to My {currentRole.toUpperCase()} Dashboard
          </button>
        ) : (
          <button
            onClick={onOpenLogin}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-xs transition-colors"
          >
            Sign In to Continue
          </button>
        )}
      </div>
    </div>
  );
};
