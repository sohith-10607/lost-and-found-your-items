import React from 'react';
import { LogIn, LogOut, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

export type WorkspaceView = 'catalog' | 'intake' | 'matches' | 'notifications';

interface HeaderProps {
  activeView: WorkspaceView;
  onNavigate: (view: WorkspaceView) => void;
  unreadNotifications: number;
  matchCount: number;
  onLoadSampleScenario: () => void;
  isLoadingSample: boolean;
  onOpenProfile: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigate,
  unreadNotifications,
  matchCount,
  onLoadSampleScenario,
  isLoadingSample,
  onOpenProfile,
}) => {
  const { user, openAuthModal, signOut } = useAuth();

  const navItems: Array<{ id: WorkspaceView; label: string }> = [
    { id: 'catalog', label: 'Case Catalog' },
    { id: 'intake', label: 'Report / Submit' },
    {
      id: 'matches',
      label: matchCount > 0 ? `AI Matches (${matchCount})` : 'AI Matches',
    },
    {
      id: 'notifications',
      label:
        unreadNotifications > 0
          ? `Notifications (${unreadNotifications})`
          : 'Notifications',
    },
  ];

  const handleBrandClick = () => {
    onNavigate('catalog');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-6 px-6 py-3.5">
        <button
          type="button"
          onClick={handleBrandClick}
          title="Back to Case Catalog"
          className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left hover:text-blue-700 transition-colors cursor-pointer"
        >
          <img
            src="/favicon.svg"
            alt=""
            aria-hidden="true"
            className="h-8 w-8 rounded-lg shrink-0 shadow-xs"
          />
          <span>The Lost &amp; Found Detective</span>
        </button>

        <nav
          aria-label="Primary workspace navigation"
          className="hidden lg:flex items-center gap-6"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-blue-700'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-blue-700"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onLoadSampleScenario}
            disabled={isLoadingSample}
            className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isLoadingSample ? 'Running AI Matching...' : 'Load Sample Campus Scenario'}
          </button>

          {!user ? (
            <button
              type="button"
              onClick={openAuthModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
              <span>Sign In / Log In</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenProfile}
                aria-label={`View profile for ${user.displayName}`}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                <span className="font-semibold text-slate-900 max-w-[120px] truncate">
                  {user.displayName}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    user.role === 'Demo Reviewer'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {user.role}
                </span>
              </button>
              <button
                type="button"
                onClick={() => signOut()}
                aria-label="Sign out"
                title="Sign Out"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile / Tablet navigation strip */}
      <nav
        aria-label="Mobile workspace navigation"
        className="flex lg:hidden items-center gap-4 overflow-x-auto border-t border-slate-100 px-4 py-2"
      >
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`text-xs font-medium whitespace-nowrap shrink-0 px-2 py-1 rounded ${
                isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
