import React, { useEffect, useMemo, useState } from 'react';
import type {
  AgentTraceEntry,
  AppNotification,
  HandoverPlan,
  LostFoundItem,
  MatchCandidate,
  NewItemInput,
  VerificationQuestion,
} from './types/items.ts';
import { createSampleScenarioItems } from './data/sampleData.ts';
import { localStorageAdapter } from './services/storageService.ts';
import {
  analyzeItemMatches,
  evaluateVerificationAnswers,
  generateVerificationQuestions,
} from './services/geminiService.ts';
import { workflowStageFromMatchStatus } from './services/matchingAgent.ts';
import { useAuth } from './context/AuthContext.tsx';
import { Header, type WorkspaceView } from './components/Header.tsx';
import { IntakeForm } from './components/IntakeForm.tsx';
import { ItemCatalog } from './components/ItemCatalog.tsx';
import { MatchWorkbench } from './components/MatchWorkbench.tsx';
import { VerificationModal } from './components/VerificationModal.tsx';
import { NotificationCenter } from './components/NotificationCenter.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { ProfileModal } from './components/ProfileModal.tsx';
import { AppGuideChatbot } from './components/AppGuideChatbot.tsx';

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [items, setItems] = useState<LostFoundItem[]>(() => {
    const saved = localStorageAdapter.loadState();
    return saved.items;
  });
  const [matches, setMatches] = useState<MatchCandidate[]>(() => {
    const saved = localStorageAdapter.loadState();
    return saved.matches;
  });
  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    const saved = localStorageAdapter.loadState();
    return saved.notifications;
  });
  const [agentTrace, setAgentTrace] = useState<AgentTraceEntry[]>(() => {
    const saved = localStorageAdapter.loadState();
    return saved.agentTrace;
  });

  const [activeView, setActiveView] = useState<WorkspaceView>('catalog');
  const [focusItemId, setFocusItemId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [runningItemId, setRunningItemId] = useState<string | null>(null);

  // Verification modal state
  const [activeVerificationMatchId, setActiveVerificationMatchId] = useState<string | null>(null);
  const [activeQuestions, setActiveQuestions] = useState<VerificationQuestion[]>([]);
  const [activeQuestionEngine, setActiveQuestionEngine] = useState<
    'gemini-2.5-flash' | 'local-heuristic'
  >('gemini-2.5-flash');
  const [isGeneratingQuestionsFor, setIsGeneratingQuestionsFor] = useState<string | null>(null);
  const [isEvaluatingAnswers, setIsEvaluatingAnswers] = useState(false);

  const { user, authNotice, clearAuthNotice } = useAuth();
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Live status banner for non-intrusive feedback
  const [liveStatusMessage, setLiveStatusMessage] = useState<string>('');

  useEffect(() => {
    localStorageAdapter.saveState({ items, matches, notifications, agentTrace });
  }, [items, matches, notifications, agentTrace]);

  const appendAgentTrace = (
    entries: Array<Omit<AgentTraceEntry, 'id' | 'timestamp'>>
  ) => {
    const now = new Date().toISOString();
    setAgentTrace((prev) => [
      ...entries.map((entry, idx) => ({
        ...entry,
        id: `${createId('trace')}-${idx}`,
        timestamp: now,
      })),
      ...prev,
    ].slice(0, 40));
  };

  const pushNotification = (
    payload: Omit<AppNotification, 'id' | 'read' | 'createdAt'>,
    engineUsed: 'gemini-2.5-flash' | 'local-heuristic' = 'local-heuristic'
  ) => {
    setNotifications((prev) => [
      {
        ...payload,
        recipientUid: payload.recipientUid ?? user?.uid,
        id: createId('note'),
        read: false,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    appendAgentTrace([
      {
        agent: 'Notification Dispatcher',
        actionSummary: `${payload.title}: ${payload.message}`,
        engineUsed,
        status: engineUsed === 'gemini-2.5-flash' ? 'completed' : 'fallback',
      },
    ]);
  };

  const mergeMatchesAndStages = (newMatches: MatchCandidate[]) => {
    if (newMatches.length === 0) return;

    setMatches((prev) => {
      const map = new Map<string, MatchCandidate>();
      for (const m of prev) map.set(m.id, m);
      for (const nm of newMatches) {
        const existing = map.get(nm.id);
        if (existing && existing.status !== 'candidate') {
          map.set(nm.id, {
            ...existing,
            scores: nm.scores,
            reasoning: nm.reasoning,
            matchingTraits: nm.matchingTraits,
            discrepancies: nm.discrepancies,
          });
        } else {
          map.set(nm.id, nm);
        }
      }
      return Array.from(map.values());
    });

    const highConfidenceMatches = newMatches.filter((m) => m.scores.overall >= 55);
    if (highConfidenceMatches.length > 0) {
      const involvedIds = new Set<string>();
      for (const m of highConfidenceMatches) {
        involvedIds.add(m.lostItemId);
        involvedIds.add(m.foundItemId);
      }
      setItems((prev) =>
        prev.map((item) =>
          involvedIds.has(item.id) && item.workflowStage === 'Reported'
            ? { ...item, workflowStage: 'AI Matched' }
            : item
        )
      );
    }
  };

  const handleRunMatchForItem = async (targetItem: LostFoundItem, poolOverride?: LostFoundItem[]) => {
    setRunningItemId(targetItem.id);
    setLiveStatusMessage(`Running multimodal analysis for ${targetItem.title}...`);
    const startedAt = performance.now();

    try {
      const pool = poolOverride ?? items;
      const outcome = await analyzeItemMatches(targetItem, pool);
      const elapsedMs = Math.max(1, Math.round(performance.now() - startedAt));
      const qualified = outcome.candidates.filter((c) => c.scores.overall >= 45);
      mergeMatchesAndStages(qualified);

      const topScore = qualified[0]?.scores.overall ?? 0;
      const traceStatus =
        outcome.engineUsed === 'gemini-2.5-flash' ? 'completed' : 'fallback';

      appendAgentTrace([
        {
          agent: 'Metadata & Proximity Scorer',
          actionSummary:
            qualified.length > 0
              ? `Scored ${outcome.candidates.length} candidate(s) for ${targetItem.title}; top match ${topScore}%`
              : `Evaluated ${outcome.candidates.length} candidate(s) for ${targetItem.title}; none >= 45%`,
          engineUsed: outcome.engineUsed,
          status: traceStatus,
          durationMs: elapsedMs,
          caseTitle: targetItem.title,
        },
        {
          agent: 'Vision Analysis Agent',
          actionSummary: targetItem.imageUrl
            ? `Analyzed item photo & visual cues for ${targetItem.title}`
            : `Scanned category & visual attributes for ${targetItem.title}`,
          engineUsed: outcome.engineUsed,
          status: traceStatus,
          durationMs: elapsedMs,
          caseTitle: targetItem.title,
        },
      ]);

      if (qualified.length > 0) {
        const top = qualified[0];
        pushNotification(
          {
            title: `Candidate Match Detected (${top.scores.overall}%)`,
            message: `${targetItem.title} matched with a ${
              targetItem.type === 'lost' ? 'Found' : 'Lost'
            } submission via ${
              outcome.engineUsed === 'gemini-2.5-flash'
                ? 'Gemini 2.5 Flash'
                : 'Local Heuristic'
            }.`,
            severity: top.scores.overall >= 70 ? 'action' : 'info',
            matchId: top.id,
            itemId: targetItem.id,
          },
          outcome.engineUsed
        );
        setFocusItemId(targetItem.id);
        setActiveView('matches');
        setLiveStatusMessage(
          `Found ${qualified.length} candidate match(es) for ${targetItem.title}.`
        );
      } else {
        pushNotification(
          {
            title: 'Scan Complete — No Strong Match Yet',
            message: `No active opposite reports exceeded the 45% threshold for ${targetItem.title}. We will notify you when a matching item arrives.`,
            severity: 'info',
            itemId: targetItem.id,
          },
          outcome.engineUsed
        );
        setLiveStatusMessage(`No strong match found yet for ${targetItem.title}.`);
      }
    } finally {
      setRunningItemId(null);
    }
  };

  const handleSubmitItem = async (input: NewItemInput) => {
    setIsSubmitting(true);
    const now = new Date().toISOString();
    const newItem: LostFoundItem = {
      ...input,
      submittedByUid: input.submittedByUid ?? user?.uid,
      id: createId(input.type),
      workflowStage: 'Reported',
      createdAt: now,
    };

    const nextPool = [newItem, ...items];
    setItems(nextPool);

    pushNotification({
      title: `${input.type === 'lost' ? 'Lost Report' : 'Found Submission'} Logged`,
      message: `${newItem.title} at ${newItem.location} has been added to the registry.`,
      severity: 'info',
      itemId: newItem.id,
      recipientUid: user?.uid,
    });

    await handleRunMatchForItem(newItem, nextPool);
    setIsSubmitting(false);
  };

  const handleLoadSampleScenario = async () => {
    setIsLoadingSample(true);
    setLiveStatusMessage('Loading campus sample items and running AI matching...');
    const startedAt = performance.now();

    try {
      const sampleItems = createSampleScenarioItems();
      setItems(sampleItems);
      setMatches([]);
      setNotifications([]);
      setAgentTrace([]);
      setFocusItemId(null);

      // Run autonomous matching on each sample lost report in parallel
      const lostSamples = sampleItems.filter((i) => i.type === 'lost');
      const outcomes = await Promise.all(
        lostSamples.map((lost) => analyzeItemMatches(lost, sampleItems))
      );
      const elapsedMs = Math.max(1, Math.round(performance.now() - startedAt));

      const topPairs: MatchCandidate[] = [];
      for (const outcome of outcomes) {
        const best = outcome.candidates.filter((c) => c.scores.overall >= 60).slice(0, 1);
        topPairs.push(...best);
      }

      mergeMatchesAndStages(topPairs);

      const usedGemini = outcomes.some((o) => o.engineUsed === 'gemini-2.5-flash');
      const batchEngine: 'gemini-2.5-flash' | 'local-heuristic' = usedGemini
        ? 'gemini-2.5-flash'
        : 'local-heuristic';
      const fallbackNote = outcomes.find((o) => o.notice)?.notice;
      const noteTitle = `Campus Scenario Ready: ${topPairs.length} AI Matches Detected`;
      const noteMessage = usedGemini
        ? 'Gemini 2.5 Flash analyzed photos, descriptions, campus zones, and timestamps for 4 lost & found pairs.'
        : fallbackNote ||
          'Local deterministic engine matched 4 realistic campus pairs across ID Cards, Electronics, Wallets, and Books.';

      setNotifications([
        {
          id: createId('note'),
          title: noteTitle,
          message: noteMessage,
          severity: 'action',
          matchId: topPairs[0]?.id,
          read: false,
          createdAt: new Date().toISOString(),
        },
      ]);

      appendAgentTrace([
        {
          agent: 'Notification Dispatcher',
          actionSummary: `${noteTitle} — alerted ${topPairs.length} candidate pair(s)`,
          engineUsed: batchEngine,
          status: usedGemini ? 'completed' : 'fallback',
        },
        {
          agent: 'Metadata & Proximity Scorer',
          actionSummary: `Computed 4-signal confidence scores across ${lostSamples.length} campus pairs (avg ${
            topPairs.length > 0
              ? Math.round(
                  topPairs.reduce((acc, m) => acc + m.scores.overall, 0) /
                    topPairs.length
                )
              : 0
          }%)`,
          engineUsed: batchEngine,
          status: usedGemini ? 'completed' : 'fallback',
          durationMs: elapsedMs,
        },
        {
          agent: 'Vision Analysis Agent',
          actionSummary: `Inspected ${lostSamples.length} sample item photos across ID Cards, Electronics, Wallets, and Books`,
          engineUsed: batchEngine,
          status: usedGemini ? 'completed' : 'fallback',
          durationMs: elapsedMs,
        },
      ]);

      setActiveView('matches');
      setLiveStatusMessage(
        `Sample scenario loaded with ${sampleItems.length} reports and ${topPairs.length} candidate matches.`
      );
    } finally {
      setIsLoadingSample(false);
    }
  };

  const handleStartVerification = async (match: MatchCandidate) => {
    const lostItem = items.find((i) => i.id === match.lostItemId);
    const foundItem = items.find((i) => i.id === match.foundItemId);
    if (!lostItem || !foundItem) return;

    setIsGeneratingQuestionsFor(match.id);
    const startedAt = performance.now();
    try {
      const outcome = await generateVerificationQuestions(foundItem, lostItem);
      const elapsedMs = Math.max(1, Math.round(performance.now() - startedAt));
      setMatches((prev) =>
        prev.map((m) =>
          m.id === match.id
            ? {
                ...m,
                status: 'verification_pending',
                verificationQuestions: outcome.questions,
                updatedAt: new Date().toISOString(),
              }
            : m
        )
      );
      setItems((prev) =>
        prev.map((item) =>
          item.id === lostItem.id || item.id === foundItem.id
            ? { ...item, workflowStage: 'Verification Sent' }
            : item
        )
      );
      setActiveQuestions(outcome.questions);
      setActiveQuestionEngine(outcome.engineUsed);
      setActiveVerificationMatchId(match.id);

      appendAgentTrace([
        {
          agent: 'Verification Question Generator',
          actionSummary: `Generated ${outcome.questions.length} anti-fraud questions for ${foundItem.title}`,
          engineUsed: outcome.engineUsed,
          status: outcome.engineUsed === 'gemini-2.5-flash' ? 'completed' : 'fallback',
          durationMs: elapsedMs,
          caseTitle: foundItem.title,
        },
      ]);

      pushNotification(
        {
          title: 'Verification Questions Sent',
          message: `3 targeted ownership questions generated for ${foundItem.title}.`,
          severity: 'action',
          matchId: match.id,
        },
        outcome.engineUsed
      );
    } finally {
      setIsGeneratingQuestionsFor(null);
    }
  };

  const handleSubmitVerificationAnswers = async (
    matchId: string,
    answers: Record<string, string>
  ) => {
    const targetMatch = matches.find((m) => m.id === matchId);
    if (!targetMatch) return;
    const foundItem = items.find((i) => i.id === targetMatch.foundItemId);
    const lostItem = items.find((i) => i.id === targetMatch.lostItemId);
    if (!foundItem || !lostItem) return;

    setIsEvaluatingAnswers(true);
    try {
      const result = await evaluateVerificationAnswers(
        foundItem,
        activeQuestions,
        answers
      );

      const nextStatus = result.passed ? 'verified' : 'rejected';
      const nextStage = workflowStageFromMatchStatus(nextStatus);

      setMatches((prev) =>
        prev.map((m) =>
          m.id === matchId
            ? {
                ...m,
                status: nextStatus,
                verificationAnswers: answers,
                verificationResult: result,
                claimedByUid: user?.uid ?? m.claimedByUid,
                claimedByName: user?.displayName ?? m.claimedByName,
                claimedByEmail: user?.email ?? m.claimedByEmail,
                updatedAt: new Date().toISOString(),
              }
            : m
        )
      );

      setItems((prev) =>
        prev.map((item) =>
          item.id === lostItem.id || item.id === foundItem.id
            ? { ...item, workflowStage: nextStage }
            : item
        )
      );

      pushNotification(
        {
          title: result.passed
            ? `Ownership Verified (${result.confidence}%)`
            : 'Verification Inconclusive',
          message: result.passed
            ? `${lostItem.title} passed ownership checks. Ready to schedule desk pickup.`
            : `Verification for ${lostItem.title} did not meet the required match threshold.`,
          severity: result.passed ? 'success' : 'warning',
          matchId,
        },
        result.engineUsed
      );

      if (result.passed) {
        setActiveVerificationMatchId(null);
        setLiveStatusMessage('Ownership verified. Proceed to schedule campus desk handover.');
      }
    } finally {
      setIsEvaluatingAnswers(false);
    }
  };

  const handleScheduleHandover = (matchId: string, plan: HandoverPlan) => {
    const targetMatch = matches.find((m) => m.id === matchId);
    if (!targetMatch) return;

    setMatches((prev) =>
      prev.map((m) =>
        m.id === matchId
          ? {
              ...m,
              status: 'scheduled',
              handoverPlan: plan,
              updatedAt: new Date().toISOString(),
            }
          : m
      )
    );

    setItems((prev) =>
      prev.map((item) =>
        item.id === targetMatch.lostItemId || item.id === targetMatch.foundItemId
          ? { ...item, workflowStage: 'Pickup Scheduled' }
          : item
      )
    );

    pushNotification({
      title: `Pickup Scheduled · Code ${plan.confirmationCode}`,
      message: `Handover set at ${plan.deskLocation} (${plan.pickupWindow}).`,
      severity: 'action',
      matchId,
    });
  };

  const handleConfirmRecovered = (matchId: string) => {
    const targetMatch = matches.find((m) => m.id === matchId);
    if (!targetMatch) return;

    setMatches((prev) =>
      prev.map((m) =>
        m.id === matchId
          ? {
              ...m,
              status: 'recovered',
              handoverPlan: m.handoverPlan
                ? { ...m.handoverPlan, recoveredAt: new Date().toISOString() }
                : undefined,
              updatedAt: new Date().toISOString(),
            }
          : m
      )
    );

    setItems((prev) =>
      prev.map((item) =>
        item.id === targetMatch.lostItemId || item.id === targetMatch.foundItemId
          ? { ...item, workflowStage: 'Recovered' }
          : item
      )
    );

    pushNotification({
      title: 'Item Recovered & Case Closed',
      message: 'Handover confirmed at the campus desk. Thank you for using The Lost & Found Detective.',
      severity: 'success',
      matchId,
    });
  };

  const visibleNotifications = useMemo(() => {
    if (!user) return notifications;
    return notifications.filter(
      (n) => !n.recipientUid || n.recipientUid === user.uid
    );
  }, [notifications, user]);

  const unreadNotifications = visibleNotifications.filter((n) => !n.read).length;

  const stats = useMemo(() => {
    const lostCount = items.filter((i) => i.type === 'lost').length;
    const foundCount = items.filter((i) => i.type === 'found').length;
    const recoveredCount = matches.filter((m) => m.status === 'recovered').length;
    return {
      lostCount,
      foundCount,
      matchCount: matches.length,
      recoveredCount,
    };
  }, [items, matches]);

  const activeVerificationMatch =
    matches.find((m) => m.id === activeVerificationMatchId) ?? null;
  const activeVerificationLost = activeVerificationMatch
    ? items.find((i) => i.id === activeVerificationMatch.lostItemId) ?? null
    : null;
  const activeVerificationFound = activeVerificationMatch
    ? items.find((i) => i.id === activeVerificationMatch.foundItemId) ?? null
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view);
          if (view !== 'matches') setFocusItemId(null);
        }}
        unreadNotifications={unreadNotifications}
        matchCount={matches.length}
        onLoadSampleScenario={handleLoadSampleScenario}
        isLoadingSample={isLoadingSample}
        onOpenProfile={() => setIsProfileOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-6 py-8 space-y-8">
        {authNotice && (
          <div
            role="status"
            className="flex items-center justify-between gap-4 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-900"
          >
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={clearAuthNotice}
              className="font-semibold underline hover:text-blue-700 cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
        {/* Operational Context Bar */}
        <section
          aria-label="Campus recovery overview"
          className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 border-b border-slate-200 pb-6"
        >
          <div className="max-w-2xl">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Autonomous Lost &amp; Found Matching &amp; Recovery
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Connects campus and venue lost reports with found submissions using Gemini multimodal analysis, targeted anti-fraud verification, and desk handover coordination.
            </p>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-6 shrink-0">
            <div>
              <dt className="text-xs font-medium text-slate-500">Lost Reports</dt>
              <dd className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-slate-900">
                {stats.lostCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Found Items</dt>
              <dd className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-slate-900">
                {stats.foundCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">AI Matches</dt>
              <dd className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-blue-700">
                {stats.matchCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Recovered</dt>
              <dd className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-emerald-700">
                {stats.recoveredCount}
              </dd>
            </div>
          </dl>
        </section>

        {/* Screen-reader & visual agent feedback region */}
        <div aria-live="polite" className="sr-only">
          {liveStatusMessage}
        </div>

        {activeView === 'catalog' && (
          <ItemCatalog
            items={items}
            matches={matches}
            runningItemId={runningItemId}
            onRunMatchForItem={(item) => handleRunMatchForItem(item)}
            onOpenMatchesView={(itemId) => {
              setFocusItemId(itemId ?? null);
              setActiveView('matches');
            }}
            onGoToIntake={() => setActiveView('intake')}
            onLoadSampleScenario={handleLoadSampleScenario}
          />
        )}

        {activeView === 'intake' && (
          <IntakeForm onSubmitItem={handleSubmitItem} isSubmitting={isSubmitting} />
        )}

        {activeView === 'matches' && (
          <MatchWorkbench
            items={items}
            matches={matches}
            agentTrace={agentTrace}
            focusItemId={focusItemId}
            onClearFocus={() => setFocusItemId(null)}
            onStartVerification={handleStartVerification}
            onScheduleHandover={handleScheduleHandover}
            onConfirmRecovered={handleConfirmRecovered}
            onLoadSampleScenario={handleLoadSampleScenario}
            isGeneratingQuestionsFor={isGeneratingQuestionsFor}
          />
        )}

        {activeView === 'notifications' && (
          <NotificationCenter
            notifications={visibleNotifications}
            onMarkAllRead={() =>
              setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
            }
            onMarkRead={(id) =>
              setNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, read: true } : n))
              )
            }
            onInspectMatch={(matchId) => {
              if (matchId) {
                const match = matches.find((m) => m.id === matchId);
                if (match) setFocusItemId(match.lostItemId);
              }
              setActiveView('matches');
            }}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1360px] flex-col sm:flex-row items-center justify-between gap-2 px-6 py-4 text-xs text-slate-500">
          <span>The Lost &amp; Found Detective · Campus &amp; Venue Recovery Platform</span>
          <span>Found-item private traits remain redacted until ownership verification passes.</span>
        </div>
      </footer>

      <VerificationModal
        match={activeVerificationMatch}
        lostItem={activeVerificationLost}
        foundItem={activeVerificationFound}
        questions={activeQuestions}
        engineUsed={activeQuestionEngine}
        isEvaluating={isEvaluatingAnswers}
        onSubmitAnswers={handleSubmitVerificationAnswers}
        onClose={() => setActiveVerificationMatchId(null)}
      />

      <AuthModal />

      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        items={items}
        matches={matches}
        notifications={visibleNotifications}
      />

      <AppGuideChatbot
        context={{
          activeView,
          lostCount: stats.lostCount,
          foundCount: stats.foundCount,
          matchCount: stats.matchCount,
          recoveredCount: stats.recoveredCount,
        }}
        onNavigate={(view) => {
          setActiveView(view);
          if (view !== 'matches') setFocusItemId(null);
        }}
        onLoadSampleScenario={handleLoadSampleScenario}
      />
    </div>
  );
}
