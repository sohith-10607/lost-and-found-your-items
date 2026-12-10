import React, { useEffect, useMemo, useState } from 'react';
import { Lock, Search, Sparkles } from 'lucide-react';
import type {
  ItemCategory,
  ItemType,
  LostFoundItem,
  MatchCandidate,
} from '../types/items.ts';
import { ITEM_CATEGORIES } from '../types/items.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { getPublicItemDescription } from '../utils/security.ts';
import { ItemImage } from './ItemImage.tsx';
import { WorkflowTracker } from './WorkflowTracker.tsx';

interface ItemCatalogProps {
  items: LostFoundItem[];
  matches: MatchCandidate[];
  runningItemId: string | null;
  onRunMatchForItem: (item: LostFoundItem) => void;
  onOpenMatchesView: (itemId?: string) => void;
  onGoToIntake: () => void;
  onLoadSampleScenario: () => void;
}

function formatRelativeTimestamp(iso: string): string {
  const diffMs = Date.now() - Date.parse(iso);
  if (Number.isNaN(diffMs)) return 'Recently';
  const hours = Math.round(diffMs / (1000 * 60 * 60));
  if (hours < 1) return 'Just now';
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

export const ItemCatalog: React.FC<ItemCatalogProps> = ({
  items,
  matches,
  runningItemId,
  onRunMatchForItem,
  onOpenMatchesView,
  onGoToIntake,
  onLoadSampleScenario,
}) => {
  const { user } = useAuth();
  const [typeFilter, setTypeFilter] = useState<'all' | ItemType | 'mine'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ItemCategory>('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim().toLowerCase());
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const verifiedFoundIds = useMemo(() => {
    const set = new Set<string>();
    for (const m of matches) {
      if (
        m.status === 'verified' ||
        m.status === 'scheduled' ||
        m.status === 'recovered'
      ) {
        set.add(m.foundItemId);
      }
    }
    return set;
  }, [matches]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (typeFilter === 'mine') {
        if (!user || item.submittedByUid !== user.uid) return false;
      } else if (typeFilter !== 'all' && item.type !== typeFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (!debouncedQuery) return true;
      const haystack = `${item.title} ${item.category} ${item.description} ${item.location} ${item.campusZone}`.toLowerCase();
      return haystack.includes(debouncedQuery);
    });
  }, [items, typeFilter, categoryFilter, debouncedQuery, user]);

  if (items.length === 0) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <h2 className="font-display text-xl font-bold text-slate-900">
          No Lost or Found Reports Yet
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
          Submit a new lost or found item report, or load the prebuilt campus scenario with realistic photo pairs to run the end-to-end multimodal detective workflow.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onLoadSampleScenario}
            className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer"
          >
            Load Sample Campus Scenario
          </button>
          <button
            type="button"
            onClick={onGoToIntake}
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Submit New Report
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="catalog-heading" className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2
            id="catalog-heading"
            className="font-display text-xl font-bold text-slate-900"
          >
            Active Lost &amp; Found Registry
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Confidential details on Found submissions remain redacted until ownership verification passes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Filter by report type"
            className="inline-flex rounded-lg bg-slate-100 p-1"
          >
            {(['all', 'lost', 'found', ...(user ? (['mine'] as const) : [])] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  typeFilter === t
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t === 'all' ? 'All Items' : t === 'mine' ? 'My Reports' : t}
              </button>
            ))}
          </div>

          <label htmlFor="catalog-category-filter" className="sr-only">
            Filter by category
          </label>
          <select
            id="catalog-category-filter"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'all' | ItemCategory)
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">All Categories</option>
            {ITEM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="catalog-search" className="sr-only">
              Search items by title, location, or description
            </label>
            <input
              id="catalog-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search items or locations..."
              className="w-56 rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">
            No items match your current search or category filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredItems.map((item) => {
            const isVerified = verifiedFoundIds.has(item.id);
            const { publicDescription, privateRedactedNotice } =
              getPublicItemDescription(item, isVerified);

            const itemMatches = matches.filter(
              (m) => m.lostItemId === item.id || m.foundItemId === item.id
            );
            const topMatch = [...itemMatches].sort(
              (a, b) => b.scores.overall - a.scores.overall
            )[0];
            const isRunning = runningItemId === item.id;

            return (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <ItemImage
                  src={item.imageUrl}
                  alt={`${item.type === 'lost' ? 'Lost' : 'Found'} item: ${item.title}`}
                  category={item.category}
                  className="h-44 w-full"
                />

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex items-center gap-1.5 truncate">
                      <span
                        className={`font-semibold uppercase tracking-wide ${
                          item.type === 'lost'
                            ? 'text-red-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {item.type}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.category}</span>
                      {user && item.submittedByUid === user.uid && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-blue-700 shrink-0">
                            Yours
                          </span>
                        </>
                      )}
                    </div>
                    <span className="font-mono tabular-nums shrink-0">
                      {formatRelativeTimestamp(item.timestamp)}
                    </span>
                  </div>

                  <h3 className="mt-1.5 font-display text-base font-semibold text-slate-900 line-clamp-1">
                    {item.title}
                  </h3>

                  <p className="mt-1 text-xs font-medium text-slate-600 truncate">
                    {item.location} · {item.campusZone}
                  </p>

                  <p className="mt-2.5 text-sm text-slate-600 line-clamp-3 flex-1">
                    {publicDescription}
                  </p>

                  {privateRedactedNotice && (
                    <div className="mt-3 flex items-start gap-2 rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs text-slate-600">
                      <Lock
                        className="h-3.5 w-3.5 mt-0.5 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{privateRedactedNotice}</span>
                    </div>
                  )}

                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <WorkflowTracker currentStage={item.workflowStage} compact />
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3">
                    {topMatch ? (
                      <button
                        type="button"
                        onClick={() => onOpenMatchesView(item.id)}
                        className="text-xs font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-2 cursor-pointer tabular-nums"
                      >
                        Top Match: {topMatch.scores.overall}% · Inspect
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">
                        {item.workflowStage}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => onRunMatchForItem(item)}
                      disabled={isRunning}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                      {isRunning ? 'Analyzing...' : 'Run AI Match'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
