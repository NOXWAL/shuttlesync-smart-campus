import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import {
  Bus,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Sparkles,
  UserCog,
  Briefcase,
  GraduationCap,
  Globe,
} from 'lucide-react';

interface LoginPageProps {
  onSwitchToRegister: () => void;
  onForgotPassword: () => void;
  onSuccess?: (role: UserRole) => void;
  onClose?: () => void;
  isStandalone?: boolean;
}

const DEMO_ACCOUNTS: Array<{
  role: UserRole;
  label: string;
  email: string;
  password: string;
  icon: React.FC<{ className?: string }>;
  badgeClass: string;
}> = [
  {
    role: 'admin',
    label: 'Admin',
    email: 'admin@project.com',
    password: 'password123',
    icon: UserCog,
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100',
  },
  {
    role: 'staff',
    label: 'Staff',
    email: 'staff@project.com',
    password: 'password123',
    icon: Briefcase,
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100',
  },
  {
    role: 'student',
    label: 'Student',
    email: 'student@project.com',
    password: 'password123',
    icon: GraduationCap,
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100',
  },
  {
    role: 'guest',
    label: 'Guest',
    email: 'guest@project.com',
    password: 'password123',
    icon: Globe,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
  },
];

export const LoginPage: React.FC<LoginPageProps> = ({
  onSwitchToRegister,
  onForgotPassword,
  onSuccess,
  onClose,
  isStandalone = false,
}) => {
  const { signIn, isLiveSupabase } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!identifier.trim()) {
      setErrorMsg('Please enter your Email or User ID.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setLoading(true);
    const result = await signIn(identifier, password, rememberMe);
    setLoading(false);

    if (result.success && result.role) {
      if (onSuccess) onSuccess(result.role);
    } else {
      setErrorMsg(result.error || 'Authentication failed.');
    }
  };

  const handleDemoLogin = async (email: string, pass: string) => {
    setIdentifier(email);
    setPassword(pass);
    setErrorMsg('');
    setLoading(true);
    const result = await signIn(email, pass, true);
    setLoading(false);
    if (result.success && result.role && onSuccess) {
      onSuccess(result.role);
    } else if (!result.success) {
      setErrorMsg(result.error || 'Demo login failed.');
    }
  };

  const cardContent = (
    <div className="w-full max-w-md mx-auto bg-white rounded-2xl p-7 md:p-8 border border-slate-200 shadow-xl text-slate-900 relative">
      {onClose && !isStandalone && (
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 text-xs font-bold transition-colors"
          aria-label="Close login modal"
        >
          ✕
        </button>
      )}

      {/* Brand Header */}
      <div className="text-center space-y-2 mb-5">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-600 text-white shadow-sm mb-1">
          <Bus className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-black tracking-tight text-slate-900">Sign In to ShuttleSync</h2>
        <p className="text-xs text-slate-500 font-medium">
          Role-Based Campus Transit Control • Strict RBAC Isolation
        </p>
      </div>

      {/* Backend Status Pill */}
      <div className="mb-4 flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
        <span className="text-slate-600 flex items-center gap-1.5 font-medium">
          <span className={`w-2 h-2 rounded-full ${isLiveSupabase ? 'bg-emerald-500 animate-pulse' : 'bg-blue-600'}`} />
          {isLiveSupabase ? 'Supabase Auth: Live' : 'PBKDF2-SHA256 RBAC Active'}
        </span>
        <span className="text-[10px] font-mono text-slate-400">4 Isolated Roles</span>
      </div>

      {/* 1-Click Demo Logins for All 4 Roles */}
      <div className="mb-5 space-y-2">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-blue-600" />
          1-Click Demo Role Login (password: <code className="font-mono text-slate-700">password123</code>)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {DEMO_ACCOUNTS.map(acc => {
            const Icon = acc.icon;
            return (
              <button
                key={acc.role}
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin(acc.email, acc.password)}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-2 rounded-lg border text-[11px] font-bold transition-all ${acc.badgeClass}`}
                title={`Sign in as ${acc.email}`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{acc.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 block">
            Email Address or User ID
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={identifier}
              onChange={e => setIdentifier(e.target.value)}
              placeholder="e.g. admin@project.com or 12214589"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 transition-all"
              autoComplete="username"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-700">Password</label>
            <button
              type="button"
              onClick={onForgotPassword}
              className="text-[11px] text-blue-600 hover:text-blue-700 font-semibold transition-colors"
            >
              Forgot Password?
            </button>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 transition-all"
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(p => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={e => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Keep me signed in</span>
          </label>
          <span className="text-[11px] text-emerald-700 flex items-center gap-1 font-medium">
            <ShieldCheck className="w-3.5 h-3.5" /> Strict RBAC
          </span>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading ? 'Verifying Credentials...' : 'Sign In to Role Dashboard'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <div className="mt-5 pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
        <span>Need a Student or Guest account? </span>
        <button
          type="button"
          onClick={onSwitchToRegister}
          className="text-blue-600 hover:text-blue-700 font-bold transition-colors ml-1"
        >
          Create Account
        </button>
      </div>
    </div>
  );

  if (isStandalone) {
    return <div className="py-6">{cardContent}</div>;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      {cardContent}
    </div>
  );
};
