import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { SHUTTLE_ROUTES } from '../../data/campusData';
import {
  Globe,
  MapPin,
  Send,
  CheckCircle2,
  ArrowRight,
  Lock,
  UserPlus,
} from 'lucide-react';

interface GuestPortalViewProps {
  onNavigateTab: (tab: string) => void;
  onUpgradeToStudent: () => void;
}

export const GuestPortalView: React.FC<GuestPortalViewProps> = ({
  onNavigateTab,
  onUpgradeToStudent,
}) => {
  const { user, getGuestInquiries, submitGuestInquiry } = useAuth();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sentMsg, setSentMsg] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  if (!user || user.role !== 'guest') {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-6 text-center text-xs text-rose-700 font-bold">
        403 Forbidden: Guest session required.
      </div>
    );
  }

  const inquiriesRes = getGuestInquiries();
  const inquiries = inquiriesRes.inquiries || [];

  const handleInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    const res = submitGuestInquiry(subject, message);
    if (res.success) {
      setSentMsg('Your campus visitor inquiry has been submitted.');
      setSubject('');
      setMessage('');
      setRefreshTick(t => t + 1);
    }
  };

  return (
    <div className="space-y-6" data-refresh={refreshTick}>
      {/* Guest Welcome Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
            <Globe className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black text-slate-900">Guest Visitor Portal</h2>
              <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-200 uppercase">
                Role: Guest (Read-Only Preview)
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Signed in as <strong>{user.fullName}</strong> ({user.email}) • Limited public campus transit access
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigateTab('live-map')}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5"
          >
            <MapPin className="w-3.5 h-3.5" /> Public Map
          </button>
          <button
            onClick={onUpgradeToStudent}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5" /> Register Student Account
          </button>
        </div>
      </div>

      {/* Public Route Directory Preview */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-bold text-slate-900">Public LPU Shuttle Corridors</h3>
          <span className="text-[11px] text-slate-500 flex items-center gap-1">
            <Lock className="w-3 h-3" /> Internal Admin/Staff/Student data blocked
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SHUTTLE_ROUTES.map(route => (
            <div key={route.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <span
                className="inline-block px-2 py-0.5 rounded text-white font-bold text-[10px]"
                style={{ backgroundColor: route.color }}
              >
                {route.code}
              </span>
              <div className="font-bold text-slate-900">{route.name}</div>
              <div className="text-slate-500">Every {route.frequencyMinutes} mins • {route.operatingHours}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Guest Inquiry Form */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Submit Visitor Transit Inquiry</h3>

        {sentMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{sentMsg}</span>
          </div>
        )}

        <form onSubmit={handleInquiry} className="space-y-3">
          <input
            type="text"
            value={subject}
            onChange={e => setSubject(e.target.value)}
            placeholder="Inquiry Subject (e.g. Visitor Shuttle Pass for Campus Tour)"
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
          <textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Describe your question or visitor pass request..."
            rows={3}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
          <button
            type="submit"
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" /> Submit Inquiry
          </button>
        </form>

        {inquiries.length > 0 && (
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <div className="text-xs font-bold text-slate-700">Your Submitted Inquiries</div>
            {inquiries.map(inq => (
              <div key={inq.id} className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                <div className="font-bold text-slate-900">{inq.subject}</div>
                <div className="text-slate-600 mt-0.5">{inq.message}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
