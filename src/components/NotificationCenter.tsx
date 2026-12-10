import React from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import type { AppNotification } from '../types/items.ts';

interface NotificationCenterProps {
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
  onInspectMatch: (matchId?: string) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  notifications,
  onMarkAllRead,
  onMarkRead,
  onInspectMatch,
}) => {
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <section
      aria-labelledby="notifications-heading"
      aria-live="polite"
      className="mx-auto max-w-4xl space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2
            id="notifications-heading"
            className="font-display text-xl font-bold text-slate-900"
          >
            Notification Center
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Real-time alerts when candidate matches are detected, verification is requested, or handover codes are issued.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
          >
            <CheckCheck className="h-4 w-4 text-blue-700" aria-hidden="true" />
            Mark All Read ({unreadCount})
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Bell className="mx-auto h-8 w-8 text-slate-300 mb-2" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-700">
            No notifications yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Submit an item or load the Sample Campus Scenario to receive live agentic workflow updates.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {notifications.map((note) => {
            const severityLabel =
              note.severity === 'success'
                ? 'Verified / Recovered'
                : note.severity === 'action'
                  ? 'Action Needed'
                  : note.severity === 'warning'
                    ? 'Review'
                    : 'Update';

            const severityColor =
              note.severity === 'success'
                ? 'text-emerald-700'
                : note.severity === 'action'
                  ? 'text-blue-700'
                  : note.severity === 'warning'
                    ? 'text-amber-700'
                    : 'text-slate-600';

            return (
              <div
                key={note.id}
                className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-6 py-4 transition-colors ${
                  note.read ? 'bg-white' : 'bg-blue-50/35'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className={`font-semibold ${severityColor}`}>
                      {severityLabel}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {new Date(note.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {!note.read && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-semibold text-blue-700">Unread</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-sm font-semibold text-slate-900">
                    {note.title}
                  </h3>
                  <p className="text-sm text-slate-600">{note.message}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {!note.read && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(note.id)}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer"
                    >
                      Mark Read
                    </button>
                  )}
                  {note.matchId && (
                    <button
                      type="button"
                      onClick={() => {
                        onMarkRead(note.id);
                        onInspectMatch(note.matchId);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      Open Case
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
