import type {
  LostFoundItem,
  MatchCandidate,
  VerificationQuestion,
  VerificationResult,
} from '../types/items.ts';
import {
  buildMatchCandidate,
  computeHeuristicMatch,
  evaluateHeuristicAnswers,
  generateHeuristicQuestions,
} from './matchingAgent.ts';

async function imageUrlToBase64(imageUrl?: string): Promise<string | undefined> {
  if (!imageUrl) return undefined;
  if (imageUrl.startsWith('data:image/')) {
    return imageUrl;
  }
  if (typeof window === 'undefined') return undefined;

  try {
    const resp = await fetch(imageUrl);
    if (!resp.ok) return undefined;
    const blob = await resp.blob();
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(blob.type)) {
      return undefined;
    }
    return await new Promise<string | undefined>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(typeof reader.result === 'string' ? reader.result : undefined);
      };
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

export interface MatchRunOutcome {
  candidates: MatchCandidate[];
  engineUsed: 'gemini-2.5-flash' | 'local-heuristic';
  notice?: string;
}

export async function analyzeItemMatches(
  targetItem: LostFoundItem,
  poolItems: LostFoundItem[]
): Promise<MatchRunOutcome> {
  const oppositeType = targetItem.type === 'lost' ? 'found' : 'lost';
  const candidatesPool = poolItems.filter(
    (item) => item.type === oppositeType && item.workflowStage !== 'Recovered'
  );

  if (candidatesPool.length === 0) {
    return {
      candidates: [],
      engineUsed: 'local-heuristic',
      notice: `No active ${oppositeType} items available to compare yet.`,
    };
  }

  // Pre-rank top 5 candidates locally so multimodal payload stays concise and fast
  const rankedPool = [...candidatesPool]
    .sort((a, b) => {
      const scoreA = computeHeuristicMatch(targetItem, a).scores.overall;
      const scoreB = computeHeuristicMatch(targetItem, b).scores.overall;
      return scoreB - scoreA;
    })
    .slice(0, 5);

  try {
    const targetImageBase64 = await imageUrlToBase64(targetItem.imageUrl);
    const candidatePayloads = await Promise.all(
      rankedPool.map(async (c) => ({
        id: c.id,
        type: c.type,
        title: c.title,
        category: c.category,
        description: c.description,
        location: c.location,
        campusZone: c.campusZone,
        timestamp: c.timestamp,
        imageBase64: await imageUrlToBase64(c.imageUrl),
      }))
    );

    const response = await fetch('/api/gemini/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetItem: {
          id: targetItem.id,
          type: targetItem.type,
          title: targetItem.title,
          category: targetItem.category,
          description: targetItem.description,
          location: targetItem.location,
          campusZone: targetItem.campusZone,
          timestamp: targetItem.timestamp,
          imageBase64: targetImageBase64,
        },
        candidateItems: candidatePayloads,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data.fallbackRequired && Array.isArray(data.results) && data.results.length > 0) {
      const matches: MatchCandidate[] = [];
      for (const candidate of rankedPool) {
        const aiRow = data.results.find(
          (r: { candidateId?: string }) => r.candidateId === candidate.id
        );
        if (!aiRow) continue;

        const lostItem = targetItem.type === 'lost' ? targetItem : candidate;
        const foundItem = targetItem.type === 'found' ? targetItem : candidate;

        matches.push(
          buildMatchCandidate(lostItem, foundItem, {
            scores: {
              overall: clampScore(aiRow.overall),
              visual: clampScore(aiRow.visual),
              description: clampScore(aiRow.description),
              location: clampScore(aiRow.location),
              time: clampScore(aiRow.time),
            },
            reasoning: String(aiRow.reasoning || 'Multimodal Gemini comparison completed.'),
            matchingTraits: Array.isArray(aiRow.matchingTraits)
              ? aiRow.matchingTraits.map(String).slice(0, 4)
              : [],
            discrepancies: Array.isArray(aiRow.discrepancies)
              ? aiRow.discrepancies.map(String).slice(0, 3)
              : [],
            engineUsed: 'gemini-2.5-flash',
          })
        );
      }

      if (matches.length > 0) {
        matches.sort((a, b) => b.scores.overall - a.scores.overall);
        return {
          candidates: matches,
          engineUsed: 'gemini-2.5-flash',
        };
      }
    }

    const fallbackReason =
      typeof data.reason === 'string'
        ? data.reason
        : 'Using local deterministic matching engine.';

    const heuristicMatches = rankedPool
      .map((candidate) => {
        const lostItem = targetItem.type === 'lost' ? targetItem : candidate;
        const foundItem = targetItem.type === 'found' ? targetItem : candidate;
        const analysis = computeHeuristicMatch(targetItem, candidate);
        return buildMatchCandidate(lostItem, foundItem, {
          ...analysis,
          engineUsed: 'local-heuristic',
          fallbackNotice: fallbackReason,
        });
      })
      .sort((a, b) => b.scores.overall - a.scores.overall);

    return {
      candidates: heuristicMatches,
      engineUsed: 'local-heuristic',
      notice: fallbackReason,
    };
  } catch {
    const notice = 'Server connection unavailable; completed matching via local heuristic engine.';
    const heuristicMatches = rankedPool
      .map((candidate) => {
        const lostItem = targetItem.type === 'lost' ? targetItem : candidate;
        const foundItem = targetItem.type === 'found' ? targetItem : candidate;
        const analysis = computeHeuristicMatch(targetItem, candidate);
        return buildMatchCandidate(lostItem, foundItem, {
          ...analysis,
          engineUsed: 'local-heuristic',
          fallbackNotice: notice,
        });
      })
      .sort((a, b) => b.scores.overall - a.scores.overall);

    return {
      candidates: heuristicMatches,
      engineUsed: 'local-heuristic',
      notice,
    };
  }
}

export async function generateVerificationQuestions(
  foundItem: LostFoundItem,
  lostItem: LostFoundItem
): Promise<{
  questions: VerificationQuestion[];
  engineUsed: 'gemini-2.5-flash' | 'local-heuristic';
  notice?: string;
}> {
  try {
    const imageBase64 = await imageUrlToBase64(foundItem.imageUrl);
    const response = await fetch('/api/gemini/verify-questions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        foundItem: {
          title: foundItem.title,
          category: foundItem.category,
          description: foundItem.description,
          privateDetails: foundItem.privateDetails,
          location: foundItem.location,
          imageBase64,
        },
        lostItem: {
          title: lostItem.title,
          description: lostItem.description,
          location: lostItem.location,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data.fallbackRequired && Array.isArray(data.questions) && data.questions.length === 3) {
      return {
        questions: data.questions,
        engineUsed: 'gemini-2.5-flash',
      };
    }

    return {
      questions: generateHeuristicQuestions(foundItem),
      engineUsed: 'local-heuristic',
      notice: data.reason,
    };
  } catch {
    return {
      questions: generateHeuristicQuestions(foundItem),
      engineUsed: 'local-heuristic',
      notice: 'Generated targeted verification questions using local security templates.',
    };
  }
}

export async function evaluateVerificationAnswers(
  foundItem: LostFoundItem,
  questions: VerificationQuestion[],
  answers: Record<string, string>
): Promise<VerificationResult> {
  try {
    const imageBase64 = await imageUrlToBase64(foundItem.imageUrl);
    const response = await fetch('/api/gemini/evaluate-answers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        foundItem: {
          title: foundItem.title,
          category: foundItem.category,
          description: foundItem.description,
          privateDetails: foundItem.privateDetails,
          location: foundItem.location,
          imageBase64,
        },
        questions,
        answers,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data.fallbackRequired && data.evaluation) {
      return {
        passed: Boolean(data.evaluation.passed),
        confidence: clampScore(data.evaluation.confidence),
        verdictSummary: String(data.evaluation.verdictSummary || ''),
        evaluations: Array.isArray(data.evaluation.evaluations)
          ? data.evaluation.evaluations
          : [],
        evaluatedAt: new Date().toISOString(),
        engineUsed: 'gemini-2.5-flash',
      };
    }

    return evaluateHeuristicAnswers(foundItem, questions, answers);
  } catch {
    return evaluateHeuristicAnswers(foundItem, questions, answers);
  }
}

function clampScore(value: unknown): number {
  const num = Number(value);
  if (Number.isNaN(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}
