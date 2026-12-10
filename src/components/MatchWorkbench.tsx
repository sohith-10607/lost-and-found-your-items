import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  AgentTraceEntry,
  HandoverPlan,
  LostFoundItem,
  MatchCandidate,
} from '../types/items.ts';
import { workflowStageFromMatchStatus } from '../services/matchingAgent.ts';
import { getPublicItemDescription } from '../utils/security.ts';
import { ItemImage } from './ItemImage.tsx';
import { WorkflowTracker } from './WorkflowTracker.tsx';
import { HandoverPanel } from './HandoverPanel.tsx';
import { AgentActivityLog } from './AgentActivityLog.tsx';

interface MatchWorkbenchProps {
  items: LostFoundItem[];
  matches: MatchCandidate[];
  agentTrace: AgentTraceEntry[];
  focusItemId: string | null;
  onClearFocus: () => void;
  onStartVerification: (match: MatchCandidate) => void;
  onScheduleHandover: (matchId: string, plan: HandoverPlan) => void;
  onConfirmRecovered: (matchId: string) => void;
  onLoadSampleScenario: () => void;
  isGeneratingQuestionsFor: string | null;
}

type MatchFilter = 'all' | 'actionable' | 'verified';

const SCORE_METRICS: Array<{
  key: 'visual' | 'description' | 'location' | 'time';
  label: string;
}> = [
  { key: 'visual', label: 'Visual Match' },
  { key: 'description', label: 'Description & Metadata' },
  { key: 'location', label: 'Location Proximity' },
  { key: 'time', label: 'Time Window' },
];

export const MatchWorkbench: React.FC<MatchWorkbenchProps> = ({
  items,
  matches,
  agentTrace,
  focusItemId,
  onClearFocus,
  onStartVerification,
  onScheduleHandover,
  onConfirmRecovered,
  onLoadSampleScenario,
  isGeneratingQuestionsFor,
}) => {
  const [filter, setFilter] = useState<MatchFilter>('all');

  const itemsById = useMemo(() => {
    const map = new Map<string, LostFoundItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  const filteredMatches = useMemo(() => {
    return [...matches]
      .filter((m) => {
        if (
          focusItemId &&
          m.lostItemId !== focusItemId &&
          m.foundItemId !== focusItemId
        ) {
          return false;
        }
        if (filter === 'actionable') {
          return (
            m.status === 'candidate' || m.status === 'verification_pending'
          );
        }
        if (filter === 'verified') {
          return (
            m.status === 'verified' ||
            m.status === 'scheduled' ||
            m.status === 'recovered'
          );
        }
        return true;
      })
      .sort((a, b) => b.scores.overall - a.scores.overall);
  }, [matches, focusItemId, filter]);

  const activeEngine: 'gemini-2.5-flash' | 'local-heuristic' = useMemo(() => {
    if (matches.some((m) => m.engineUsed === 'gemini-2.5-flash')) {
      return 'gemini-2.5-flash';
    }
    if (agentTrace.some((t) => t.engineUsed === 'gemini-2.5-flash')) {
      return 'gemini-2.5-flash';
    }
    return 'local-heuristic';
  }, [matches, agentTrace]);

  if (matches.length === 0) {
    return (
      <section className="space-y-6">
        {agentTrace.length > 0 && (
          <AgentActivityLog traceEntries={agentTrace} activeEngine={activeEngine} />
        )}
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <h2 className="font-display text-xl font-bold text-slate-900">
            No Candidate Matches Analyzed Yet
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
            Run AI matching from any item in the Case Catalog, submit a new Lost or Found report, or load the Sample Campus Scenario to evaluate multimodal pairs.
          </p>
          <button
            type="button"
            onClick={onLoadSampleScenario}
            className="mt-6 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer"
          >
            Load Sample Campus Scenario
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="matches-heading" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2
            id="matches-heading"
            className="font-display text-xl font-bold text-slate-900"
          >
            Multimodal AI Match Workbench
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Transparent confidence scoring across visual traits, metadata, proximity, and recovery window.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {focusItemId && (
            <button
              type="button"
              onClick={onClearFocus}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Show All Cases
            </button>
          )}
          <div
            role="group"
            aria-label="Filter matches by workflow status"
            className="inline-flex rounded-lg bg-slate-100 p-1"
          >
            {(
              [
                { id: 'all', label: 'All Matches' },
                { id: 'actionable', label: 'Needs Verification' },
                { id: 'verified', label: 'Verified & Handover' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <AgentActivityLog traceEntries={agentTrace} activeEngine={activeEngine} />

      {filteredMatches.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">
            No matches found in this filter view.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredMatches.map((match) => {
            const lostItem = itemsById.get(match.lostItemId);
            const foundItem = itemsById.get(match.foundItemId);
            if (!lostItem || !foundItem) return null;

            const isVerified =
              match.status === 'verified' ||
              match.status === 'scheduled' ||
              match.status === 'recovered';
            const foundPublic = getPublicItemDescription(foundItem, isVerified);
            const stage = workflowStageFromMatchStatus(match.status);
            const isGenerating = isGeneratingQuestionsFor === match.id;

            const confidenceColor =
              match.scores.overall >= 75
                ? 'text-emerald-700'
                : match.scores.overall >= 50
                  ? 'text-amber-700'
                  : 'text-red-700';

            return (
              <article
                key={match.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                {/* Top Summary Header */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 px-6 py-4 bg-slate-50/70">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">
                        {lostItem.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Engine:{' '}
                        {match.engineUsed === 'gemini-2.5-flash'
                          ? 'Gemini 2.5 Flash Multimodal'
                          : 'Local Deterministic Heuristic'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Status: {stage}</span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                      {lostItem.title} ↔ {foundItem.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <p className="text-xs font-medium text-slate-500">
                        Match Confidence
                      </p>
                      <p
                        className={`font-mono text-2xl font-bold tabular-nums ${confidenceColor}`}
                      >
                        {match.scores.overall}%
                      </p>
                    </div>

                    {match.status === 'candidate' ||
                    match.status === 'verification_pending' ||
                    match.status === 'rejected' ? (
                      <button
                        type="button"
                        onClick={() => onStartVerification(match)}
                        disabled={isGenerating}
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        {isGenerating
                          ? 'Generating 3 Questions...'
                          : match.status === 'rejected'
                            ? 'Retry Verification'
                            : 'Verify Ownership (3 Questions)'}
                      </button>
                    ) : null}
                  </div>
                </div>

                {match.fallbackNotice && (
                  <div className="border-b border-amber-200 bg-amber-50/70 px-6 py-2 text-xs text-amber-900 flex items-center gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{match.fallbackNotice}</span>
                  </div>
                )}

                {/* Side-by-side Lost & Found Comparison */}
                <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
                  {/* Lost Report Column */}
                  <div className="lg:col-span-4 p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold uppercase tracking-wide text-red-700">
                        Lost Report
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {new Date(lostItem.timestamp).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <ItemImage
                      src={lostItem.imageUrl}
                      alt={`Lost item: ${lostItem.title}`}
                      category={lostItem.category}
                      className="h-36 w-full rounded-lg border border-slate-200"
                    />
                    <p className="text-xs font-medium text-slate-700">
                      {lostItem.location} · {lostItem.campusZone}
                    </p>
                    <p className="text-sm text-slate-600">{lostItem.description}</p>
                    <p className="text-xs text-slate-500">
                      Reporter: {lostItem.reporterName}
                    </p>
                  </div>

                  {/* Found Submission Column */}
                  <div className="lg:col-span-4 p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold uppercase tracking-wide text-emerald-700">
                        Found Submission
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {new Date(foundItem.timestamp).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <ItemImage
                      src={foundItem.imageUrl}
                      alt={`Found item: ${foundItem.title}`}
                      category={foundItem.category}
                      className="h-36 w-full rounded-lg border border-slate-200"
                    />
                    <p className="text-xs font-medium text-slate-700">
                      {foundItem.location} · {foundItem.campusZone}
                    </p>
                    <p className="text-sm text-slate-600">
                      {foundPublic.publicDescription}
                    </p>
                    {isVerified && foundItem.privateDetails ? (
                      <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-1.5">
                        Verified Traits: {foundItem.privateDetails}
                      </p>
                    ) : foundPublic.privateRedactedNotice ? (
                      <p className="text-xs text-slate-500 italic">
                        {foundPublic.privateRedactedNotice}
                      </p>
                    ) : null}
                  </div>

                  {/* Score Breakdown & AI Analysis Column */}
                  <div className="lg:col-span-4 p-5 space-y-4">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <Sparkles
                        className="h-3.5 w-3.5 text-blue-700"
                        aria-hidden="true"
                      />
                      <span>Confidence Breakdown</span>
                    </div>

                    <div className="space-y-2.5">
                      {SCORE_METRICS.map((metric) => {
                        const val = match.scores[metric.key];
                        const barColor =
                          val >= 75
                            ? 'bg-emerald-600'
                            : val >= 50
                              ? 'bg-amber-500'
                              : 'bg-red-500';
                        return (
                          <div key={metric.key}>
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="text-slate-700 font-medium">
                                {metric.label}
                              </span>
                              <span className="font-mono tabular-nums font-semibold text-slate-900">
                                {val}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{ width: `${val}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-slate-100">
                      <p className="text-xs font-semibold text-slate-800">
                        Detective Assessment
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {match.reasoning}
                      </p>
                    </div>

                    {match.matchingTraits.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-emerald-800">
                          Matching Signals
                        </p>
                        <ul className="mt-1 space-y-0.5 text-xs text-slate-600">
                          {match.matchingTraits.map((trait) => (
                            <li key={trait} className="flex items-start gap-1.5">
                              <CheckCircle2
                                className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{trait}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {match.discrepancies.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-amber-800">
                          Notes / Discrepancies
                        </p>
                        <ul className="mt-1 list-disc pl-4 space-y-0.5 text-xs text-slate-600">
                          {match.discrepancies.map((d) => (
                            <li key={d}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

                {/* Agentic Workflow Tracker */}
                <div className="border-t border-slate-200 px-6 py-4 bg-white">
                  <WorkflowTracker currentStage={stage} />
                </div>

                {/* Verification Verdict & Handover Coordination */}
                {match.verificationResult && (
                  <div
                    className={`border-t px-6 py-4 text-sm ${
                      match.verificationResult.passed
                        ? 'border-emerald-200 bg-emerald-50/50 text-emerald-950'
                        : 'border-red-200 bg-red-50/50 text-red-950'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        Ownership Verification{' '}
                        {match.verificationResult.passed ? 'Passed' : 'Failed'}
                        {match.claimedByName ? ` · Claimant: ${match.claimedByName}` : ''}
                      </span>
                      <span className="font-mono text-xs tabular-nums">
                        Verdict Confidence: {match.verificationResult.confidence}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed">
                      {match.verificationResult.verdictSummary}
                    </p>
                  </div>
                )}

                {isVerified && (
                  <HandoverPanel
                    match={match}
                    lostItem={lostItem}
                    foundItem={foundItem}
                    onScheduleHandover={onScheduleHandover}
                    onConfirmRecovered={onConfirmRecovered}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
