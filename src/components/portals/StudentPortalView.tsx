import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSimulation } from '../../context/SimulationContext';
import { SHUTTLE_ROUTES } from '../../data/campusData';
import {
  GraduationCap,
  Clock,
  Leaf,
  Compass,
  ArrowRight,
  CheckCircle2,
  User,
  Lock,
} from 'lucide-react';

interface StudentPortalViewProps {
  onNavigateTab: (tab: string) => void;
}

export const StudentPortalView: React.FC<StudentPortalViewProps> = ({ onNavigateTab }) => {
  const { user, updateProfile, updatePassword } = useAuth();
  const { shuttles } = useSimulation();

  const [displayName, setDisplayName] = useState(user?.fullName || '');
  const [newPassword, setNewPassword] = useState('');
  const [saveMsg, setSaveMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!user || user.role !== 'student') {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-6 text-center text-xs text-rose-700 font-bold">
        403 Forbidden: Student role required.
      </div>
    );
  }

  const nextShuttle = shuttles[0];
  const nextRoute = SHUTTLE_ROUTES.find(r => r.id === nextShuttle?.routeId);

  const handleSaveOwnProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMsg(null);

    const res = await updateProfile({ fullName: displayName }, user.id);
    if (!res.success) {
      setSaveMsg({ type: 'err', text: res.error || 'Failed to update profile.' });
      return;
    }

    if (newPassword.trim()) {
      const pwdRes = await updatePassword(newPassword.trim());
      if (!pwdRes.success) {
        setSaveMsg({ type: 'err', text: pwdRes.error || 'Failed to update password.' });
        return;
      }
      setNewPassword('');
    }

    setSaveMsg({ type: 'ok', text: 'Your student profile & credentials have been updated.' });
  };

  return (
    <div className="space-y-6">
      {/* Student Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-600 text-white font-black text-lg flex items-center justify-center shadow-xs">
            {user.fullName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black text-slate-900">Student Commuter Portal</h2>
              <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200 uppercase">
                Role: Student
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              <strong>{user.fullName}</strong> • ID: <span className="font-mono">{user.studentId}</span> • {user.email}
            </p>
          </div>
        </div>

        <button
          onClick={() => onNavigateTab('planner')}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 self-start md:self-auto"
        >
          <Compass className="w-4 h-4" /> Plan Campus Journey
        </button>
      </div>

      {/* Next Arrival & Eco Savings */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">Next Arriving Shuttle</h3>
            </div>
            <span
              className="px-2.5 py-0.5 rounded text-xs font-bold text-white"
              style={{ backgroundColor: nextRoute?.color || '#2563eb' }}
            >
              {nextRoute?.code || 'R-101'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <div className="text-[10px] text-slate-400 uppercase font-bold">ETA</div>
              <div className="text-xl font-black text-blue-600 mt-1">2 mins</div>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <div className="text-[10px] text-slate-400 uppercase font-bold">Occupancy</div>
              <div className="text-xl font-black text-slate-900 mt-1">
                {nextShuttle?.passengerCount}/{nextShuttle?.capacity}
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <div className="text-[10px] text-slate-400 uppercase font-bold">Status</div>
              <div className="text-sm font-black text-emerald-600 mt-2">{nextShuttle?.status}</div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => onNavigateTab('live-map')}
              className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1"
            >
              Open Live LPU Map <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white rounded-xl p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-emerald-100 text-xs font-semibold">
              <Leaf className="w-4 h-4" /> Sustainability Impact
            </div>
            <h4 className="text-lg font-black mt-2">18.4 kg CO₂ Saved</h4>
            <p className="text-xs text-emerald-100 mt-1">
              Scoped strictly to your personal student transit record ({user.studentId}).
            </p>
          </div>
          <div className="text-xs font-bold bg-emerald-800/40 px-3 py-1.5 rounded-lg mt-4 text-center">
            Semester Pass Active
          </div>
        </div>
      </div>

      {/* Self-Service Profile & Password Update (Scoped to current_user.id) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <GraduationCap className="w-4 h-4 text-blue-600" />
          <h3 className="text-sm font-bold text-slate-900">My Student Profile & Credentials</h3>
        </div>

        {saveMsg && (
          <div
            className={`p-3 rounded-lg text-xs font-medium border flex items-center gap-2 ${
              saveMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{saveMsg.text}</span>
          </div>
        )}

        <form onSubmit={handleSaveOwnProfile} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 block">Display Name</label>
            <div className="relative">
              <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 block">New Password (Optional)</label>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="Leave blank to keep current"
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors"
          >
            Update My Profile
          </button>
        </form>
      </div>
    </div>
  );
};
