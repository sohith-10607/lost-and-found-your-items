import React, { useEffect } from 'react';
import { LogOut, ShieldCheck, User, X } from 'lucide-react';
import type {
  AppNotification,
  LostFoundItem,
  MatchCandidate,
} from '../types/items.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: LostFoundItem[];
  matches: MatchCandidate[];
  notifications: AppNotification[];
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  items,
  matches,
  notifications,
}) => {
  const { user, signOut } = useAuth();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !user) return null;

  const myItems = items.filter((i) => i.submittedByUid === user.uid);
  const myClaims = matches.filter((m) => m.claimedByUid === user.uid);
  const myNotifications = notifications.filter(
    (n) => !n.recipientUid || n.recipientUid === user.uid
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-700 border border-blue-200">
              <User className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="profile-modal-title"
                className="font-display text-base font-bold text-slate-900"
              >
                {user.displayName}
              </h2>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-slate-500">Account Role</p>
              <p className="mt-1 font-semibold text-slate-900">{user.role}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-slate-500">Authentication Method</p>
              <p className="mt-1 font-semibold text-slate-900 capitalize">
                {user.isDemo ? 'Demo Mode Session' : user.provider}
              </p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-xs font-semibold text-slate-700 mb-3 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-blue-700" aria-hidden="true" />
              Account Activity Linked to UID{' '}
              <span className="font-mono text-[11px] text-slate-500 truncate max-w-[180px]">
                {user.uid}
              </span>
            </h3>

            <dl className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg border border-slate-200 p-3">
                <dt className="text-[11px] text-slate-500">My Reports</dt>
                <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                  {myItems.length}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <dt className="text-[11px] text-slate-500">Verifications</dt>
                <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-blue-700">
                  {myClaims.length}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <dt className="text-[11px] text-slate-500">Alerts</dt>
                <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700">
                  {myNotifications.length}
                </dd>
              </div>
            </dl>
          </div>

          {myItems.length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Your Recent Submissions
              </p>
              <ul className="space-y-1.5 text-xs text-slate-600 max-h-32 overflow-y-auto">
                {myItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded border border-slate-100 px-2.5 py-1.5"
                  >
                    <span className="font-medium text-slate-800 truncate">
                      {item.title}
                    </span>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {item.workflowStage}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={async () => {
                await signOut();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
