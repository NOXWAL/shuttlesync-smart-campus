import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSimulation } from '../../context/SimulationContext';
import { UserRole } from '../../types';
import {
  ShieldCheck,
  Users,
  UserPlus,
  Activity,
  Bus,
  CheckCircle2,
  XCircle,
  FileText,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';

interface AdminPortalViewProps {
  onNavigateTab: (tab: string) => void;
}

export const AdminPortalView: React.FC<AdminPortalViewProps> = ({ onNavigateTab }) => {
  const { user, listAllUsers, adminCreateUser, adminToggleUserStatus, getAuditLogs } = useAuth();
  const { shuttles } = useSimulation();

  const [refreshTick, setRefreshTick] = useState(0);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('staff');
  const [newDept, setNewDept] = useState('LPU Transport Operations');
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!user || user.role !== 'admin') {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-6 text-center text-xs text-rose-700 font-bold">
        403 Forbidden: Administrator privileges required.
      </div>
    );
  }

  const usersRes = listAllUsers();
  const auditRes = getAuditLogs();
  const allUsers = usersRes.users || [];
  const auditLogs = auditRes.logs || [];

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg(null);
    if (!newEmail.trim() || !newName.trim() || !newCode.trim()) {
      setFormMsg({ type: 'err', text: 'Email, Full Name, and User ID are required.' });
      return;
    }

    const res = await adminCreateUser({
      email: newEmail,
      fullName: newName,
      userCode: newCode,
      role: newRole,
      department: newDept,
      password: 'password123',
    });

    if (res.success) {
      setFormMsg({ type: 'ok', text: `Created ${newRole.toUpperCase()} account for ${newEmail} (default password: password123)` });
      setNewEmail('');
      setNewName('');
      setNewCode('');
      setRefreshTick(t => t + 1);
    } else {
      setFormMsg({ type: 'err', text: res.error || 'Failed to create user.' });
    }
  };

  const handleToggleStatus = (targetId: string, currentActive: boolean) => {
    adminToggleUserStatus(targetId, !currentActive);
    setRefreshTick(t => t + 1);
  };

  return (
    <div className="space-y-6" data-refresh={refreshTick}>
      {/* Admin Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-xs">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black text-slate-900">Admin Control Portal</h2>
              <span className="text-[10px] font-bold bg-rose-50 text-rose-700 px-2 py-0.5 rounded border border-rose-200 uppercase">
                Role: Admin
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Signed in as <strong>{user.fullName}</strong> ({user.email}) • Full user, role, and audit governance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigateTab('fleet')}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5"
          >
            <Bus className="w-3.5 h-3.5" /> Fleet ({shuttles.length})
          </button>
          <button
            onClick={() => onNavigateTab('analytics')}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5"
          >
            Analytics <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Provision New Staff / Student Account */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <UserPlus className="w-4 h-4 text-blue-600" />
          <h3 className="text-sm font-bold text-slate-900">Provision Staff, Student, or Guest Account</h3>
        </div>

        {formMsg && (
          <div
            className={`p-3 rounded-lg text-xs font-medium border ${
              formMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {formMsg.text}
          </div>
        )}

        <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            placeholder="Full Name"
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="email"
            value={newEmail}
            onChange={e => setNewEmail(e.target.value)}
            placeholder="Email (e.g. staff2@project.com)"
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="text"
            value={newCode}
            onChange={e => setNewCode(e.target.value)}
            placeholder="ID (e.g. STF-205)"
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <select
            value={newRole}
            onChange={e => setNewRole(e.target.value as UserRole)}
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="staff">Staff</option>
            <option value="student">Student</option>
            <option value="guest">Guest</option>
            <option value="admin">Admin</option>
          </select>
          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors"
          >
            + Create User
          </button>
        </form>
      </div>

      {/* User & Role Management Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">Registered Accounts & Role Isolation</h3>
          </div>
          <span className="text-xs font-semibold text-slate-500">{allUsers.length} Total Users</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-5">User</th>
                <th className="py-3 px-4">ID / Code</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allUsers.map(u => {
                const isActive = u.active !== false;
                const isSelf = u.id === user.id;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-5">
                      <div className="font-bold text-slate-900">{u.fullName}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{u.email}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">{u.studentId}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                          u.role === 'admin'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : u.role === 'staff'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : u.role === 'student'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{u.department || 'LPU Campus'}</td>
                    <td className="py-3 px-4">
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                          <XCircle className="w-3.5 h-3.5" /> Deactivated
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-5 text-right">
                      {isSelf ? (
                        <span className="text-[10px] text-slate-400 font-semibold">Current Admin</span>
                      ) : (
                        <button
                          onClick={() => handleToggleStatus(u.id, isActive)}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors ${
                            isActive
                              ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          }`}
                        >
                          {isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Audit Logs */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-700" />
            <h3 className="text-sm font-bold text-slate-900">RBAC Security & Role Audit Logs</h3>
          </div>
          <span className="text-[11px] text-slate-500">Latest {Math.min(auditLogs.length, 15)} events</span>
        </div>

        <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto text-xs">
          {auditLogs.slice(0, 15).map(log => (
            <div key={log.id} className="px-5 py-2.5 flex items-center justify-between gap-4 hover:bg-slate-50">
              <div className="flex items-center gap-2.5 min-w-0">
                {log.status.includes('403') ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                ) : (
                  <Activity className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
                <span className="font-mono font-bold text-slate-800">{log.action}</span>
                <span className="text-slate-500 truncate">
                  {log.actorEmail} ({log.actorRole}) → {log.target}
                </span>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                  log.status.includes('403')
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {log.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
