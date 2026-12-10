import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import type {
  LostFoundItem,
  MatchCandidate,
  VerificationQuestion,
} from '../types/items.ts';

interface VerificationModalProps {
  match: MatchCandidate | null;
  lostItem: LostFoundItem | null;
  foundItem: LostFoundItem | null;
  questions: VerificationQuestion[];
  engineUsed: 'gemini-2.5-flash' | 'local-heuristic';
  isEvaluating: boolean;
  onSubmitAnswers: (matchId: string, answers: Record<string, string>) => Promise<void>;
  onClose: () => void;
}

export const VerificationModal: React.FC<VerificationModalProps> = ({
  match,
  lostItem,
  foundItem,
  questions,
  engineUsed,
  isEvaluating,
  onSubmitAnswers,
  onClose,
}) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showLostReference, setShowLostReference] = useState(false);

  useEffect(() => {
    if (match?.verificationAnswers) {
      setAnswers(match.verificationAnswers);
    } else {
      setAnswers({});
    }
    setShowLostReference(false);
  }, [match?.id]);

  useEffect(() => {
    if (!match) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [match, onClose]);

  if (!match || !lostItem || !foundItem) return null;

  const allAnswered = questions.every(
    (q) => (answers[q.id] ?? '').trim().length >= 2
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allAnswered || isEvaluating) return;
    await onSubmitAnswers(match.id, answers);
  };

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
        aria-labelledby="verification-modal-title"
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-blue-700">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>
                Ownership Verification Agent ·{' '}
                {engineUsed === 'gemini-2.5-flash'
                  ? 'Gemini 2.5 Flash'
                  : 'Security Template'}
              </span>
            </div>
            <h2
              id="verification-modal-title"
              className="mt-1 font-display text-lg font-bold text-slate-900"
            >
              Verify Ownership for {foundItem.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verification dialog"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          <p className="text-sm text-slate-600">
            To protect against fraudulent claims, confidential traits from the Found submission are withheld. Answer these 3 targeted verification questions generated for this item.
          </p>

          {lostItem.privateDetails && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">
                  Claimant Reference (From Your Lost Report)
                </span>
                <button
                  type="button"
                  onClick={() => setShowLostReference((prev) => !prev)}
                  className="text-blue-700 font-medium underline cursor-pointer"
                >
                  {showLostReference ? 'Hide Notes' : 'View Your Lost Notes'}
                </button>
              </div>
              {showLostReference && (
                <p className="mt-2 text-slate-600">{lostItem.privateDetails}</p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {questions.map((q, index) => (
              <div key={q.id} className="space-y-1.5">
                <label
                  htmlFor={`verify-q-${q.id}`}
                  className="block text-sm font-semibold text-slate-900"
                >
                  {index + 1}. {q.prompt}
                </label>
                {q.hint && (
                  <p className="text-xs text-slate-500">Hint: {q.hint}</p>
                )}
                <input
                  id={`verify-q-${q.id}`}
                  type="text"
                  required
                  maxLength={300}
                  value={answers[q.id] ?? ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder="Enter specific details you remember..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>
            ))}

            {match.verificationResult && (
              <div
                className={`rounded-lg border p-4 text-xs space-y-2 ${
                  match.verificationResult.passed
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                    : 'border-red-200 bg-red-50 text-red-950'
                }`}
              >
                <p className="font-semibold">
                  Previous Attempt:{' '}
                  {match.verificationResult.passed ? 'Passed' : 'Failed'} (
                  {match.verificationResult.confidence}% confidence)
                </p>
                <p>{match.verificationResult.verdictSummary}</p>
                <ul className="space-y-1 pt-1">
                  {match.verificationResult.evaluations.map((ev, i) => (
                    <li key={ev.questionId}>
                      Q{i + 1}: {ev.passed ? 'Matched' : 'Did not match'} —{' '}
                      {ev.feedback}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!allAnswered || isEvaluating}
                className="rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isEvaluating
                  ? 'Evaluating Responses...'
                  : 'Submit Verification Answers'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
