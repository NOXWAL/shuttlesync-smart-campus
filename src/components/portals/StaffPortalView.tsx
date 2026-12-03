import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSimulation } from '../../context/SimulationContext';
import { StaffTask } from '../../types';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Bus,
  MapPin,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';

interface StaffPortalViewProps {
  onNavigateTab: (tab: string) => void;
}

export const StaffPortalView: React.FC<StaffPortalViewProps> = ({ onNavigateTab }) => {
  const { user, getStaffTasks, updateStaffTaskStatus } = useAuth();
  const { shuttles } = useSimulation();
  const [refreshTick, setRefreshTick] = useState(0);

  if (!user || user.role !== 'staff') {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-6 text-center text-xs text-rose-700 font-bold">
        403 Forbidden: Staff role required.
      </div>
    );
  }

  const tasksRes = getStaffTasks();
  const tasks = tasksRes.tasks || [];

  const handleStatusChange = (taskId: string, nextStatus: StaffTask['status']) => {
    updateStaffTaskStatus(taskId, nextStatus);
    setRefreshTick(t => t + 1);
  };

  return (
    <div className="space-y-6" data-refresh={refreshTick}>
      {/* Staff Workspace Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-xs">
            <Briefcase className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black text-slate-900">Staff Operations Workspace</h2>
              <span className="text-[10px] font-bold bg-amber-50 text-amber-700 px-2 py-0.5 rounded border border-amber-200 uppercase">
                Role: Staff
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Signed in as <strong>{user.fullName}</strong> ({user.email}) • ID: <span className="font-mono">{user.studentId}</span> • {user.department}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigateTab('live-map')}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5"
          >
            <MapPin className="w-3.5 h-3.5" /> Live Map
          </button>
          <button
            onClick={() => onNavigateTab('drivers')}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5"
          >
            Driver Roster <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Operational Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Assigned Tasks</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{tasks.length}</div>
          <div className="text-xs text-amber-600 font-medium mt-0.5">
            {tasks.filter(t => t.status !== 'Completed').length} active operational items
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Active Fleet Monitored</div>
          <div className="text-2xl font-black text-blue-600 mt-1">{shuttles.length} Shuttles</div>
          <div className="text-xs text-slate-500 mt-0.5">LPU Campus Corridors</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Access Scope</div>
          <div className="text-sm font-black text-emerald-700 mt-2 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> Staff Operations Only
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Admin & private student records isolated</div>
        </div>
      </div>

      {/* Staff Operational Tasks Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Department Operations & Dispatch Requests</h3>
          <span className="text-xs text-slate-500">Scoped to Staff Workspace</span>
        </div>

        <div className="divide-y divide-slate-100">
          {tasks.map(task => (
            <div key={task.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono font-bold text-slate-400">{task.id.toUpperCase()}</span>
                  <h4 className="text-xs font-bold text-slate-900">{task.title}</h4>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      task.priority === 'High'
                        ? 'bg-rose-50 text-rose-700'
                        : task.priority === 'Medium'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {task.priority}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {task.department} • Assigned to: {task.assignedTo}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {(['Pending', 'In Progress', 'Completed'] as const).map(st => (
                  <button
                    key={st}
                    onClick={() => handleStatusChange(task.id, st)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors ${
                      task.status === st
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
