import type {
  LostFoundItem,
  MatchCandidate,
  MatchStatus,
  ScoreBreakdown,
  VerificationQuestion,
  VerificationResult,
  WorkflowStage,
} from '../types/items.ts';
import { WORKFLOW_STAGES } from '../types/items.ts';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'near',
  'from',
  'that',
  'this',
  'was',
  'were',
  'left',
  'found',
  'lost',
  'item',
  'table',
  'campus',
  'inside',
  'into',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

function jaccardSimilarity(tokensA: string[], tokensB: string[]): number {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

export function computeLocationProximityScore(
  itemA: Pick<LostFoundItem, 'location' | 'campusZone'>,
  itemB: Pick<LostFoundItem, 'location' | 'campusZone'>
): number {
  const tokensA = tokenize(itemA.location);
  const tokensB = tokenize(itemB.location);
  const locOverlap = jaccardSimilarity(tokensA, tokensB);
  const sameZone =
    itemA.campusZone.trim().toLowerCase() ===
    itemB.campusZone.trim().toLowerCase();

  let score = Math.round(locOverlap * 75) + (sameZone ? 25 : 0);
  if (locOverlap > 0.35 && sameZone) {
    score = Math.max(score, 85);
  }
  return Math.max(5, Math.min(100, score));
}

export function computeTimeWindowScore(
  lostItem: Pick<LostFoundItem, 'timestamp'>,
  foundItem: Pick<LostFoundItem, 'timestamp'>
): number {
  const lostMs = Date.parse(lostItem.timestamp);
  const foundMs = Date.parse(foundItem.timestamp);
  if (Number.isNaN(lostMs) || Number.isNaN(foundMs)) return 50;

  const diffHours = (foundMs - lostMs) / (1000 * 60 * 60);
  // Ideal: Found happens 0 to 12 hours after Lost
  if (diffHours >= -1 && diffHours <= 4) return 96;
  if (diffHours > 4 && diffHours <= 12) return 88;
  if (diffHours > 12 && diffHours <= 36) return 72;
  if (diffHours > 36 && diffHours <= 96) return 52;
  if (diffHours < -1 && diffHours >= -6) return 48;
  return 20;
}

export function computeHeuristicMatch(
  targetItem: LostFoundItem,
  candidateItem: LostFoundItem
): {
  scores: ScoreBreakdown;
  reasoning: string;
  matchingTraits: string[];
  discrepancies: string[];
} {
  const lostItem = targetItem.type === 'lost' ? targetItem : candidateItem;
  const foundItem = targetItem.type === 'found' ? targetItem : candidateItem;

  const sameCategory = targetItem.category === candidateItem.category;
  const descTokensA = tokenize(`${targetItem.title} ${targetItem.description}`);
  const descTokensB = tokenize(`${candidateItem.title} ${candidateItem.description}`);

  const overlapTokens = descTokensA.filter((t) => descTokensB.includes(t));
  const uniqueOverlap = Array.from(new Set(overlapTokens));
  const descSimilarity = jaccardSimilarity(descTokensA, descTokensB);

  const descriptionScore = Math.min(
    100,
    Math.round((sameCategory ? 34 : 5) + descSimilarity * 72 + Math.min(uniqueOverlap.length * 4, 16))
  );

  // Visual heuristic checks image availability, matching sample/color descriptors, and category alignment
  const colorKeywords = [
    'navy',
    'blue',
    'white',
    'brown',
    'cognac',
    'black',
    'yellow',
    'mint',
    'green',
    'orange',
    'silver',
    'leather',
    'hardcover',
    'sticker',
    'lanyard',
  ];
  const sharedVisualTraits = colorKeywords.filter(
    (kw) =>
      `${targetItem.title} ${targetItem.description}`.toLowerCase().includes(kw) &&
      `${candidateItem.title} ${candidateItem.description}`.toLowerCase().includes(kw)
  );
  const bothHaveImages = Boolean(targetItem.imageUrl && candidateItem.imageUrl);
  const identicalAsset =
    bothHaveImages && targetItem.imageUrl === candidateItem.imageUrl;

  let visualScore = sameCategory ? 42 : 12;
  if (bothHaveImages) visualScore += 15;
  if (identicalAsset) visualScore += 32;
  visualScore += Math.min(sharedVisualTraits.length * 10, 26);
  visualScore = Math.min(100, visualScore);

  const locationScore = computeLocationProximityScore(lostItem, foundItem);
  const timeScore = computeTimeWindowScore(lostItem, foundItem);

  const overall = Math.round(
    visualScore * 0.35 +
      descriptionScore * 0.3 +
      locationScore * 0.2 +
      timeScore * 0.15
  );

  const matchingTraits: string[] = [];
  if (sameCategory) matchingTraits.push(`Same category (${targetItem.category})`);
  if (sharedVisualTraits.length > 0) {
    matchingTraits.push(`Shared visual cues: ${sharedVisualTraits.slice(0, 3).join(', ')}`);
  }
  if (locationScore >= 75) {
    matchingTraits.push(`Close proximity in ${lostItem.campusZone}`);
  }
  if (timeScore >= 80) {
    matchingTraits.push('Consistent lost-to-found timeline');
  }

  const discrepancies: string[] = [];
  if (!sameCategory) {
    discrepancies.push(`Category mismatch (${targetItem.category} vs ${candidateItem.category})`);
  }
  if (locationScore < 45) {
    discrepancies.push('Reported in different campus zones');
  }
  if (timeScore < 45) {
    discrepancies.push('Timestamps fall outside expected recovery window');
  }

  const reasoning =
    overall >= 75
      ? `Strong multi-signal alignment across ${targetItem.category.toLowerCase()} traits, ${lostItem.campusZone} proximity, and recovery window.`
      : overall >= 50
        ? 'Moderate overlap in metadata and timing; manual photo comparison or verification recommended.'
        : 'Low overall correspondence across category, visual descriptors, or campus zone.';

  return {
    scores: {
      overall: Math.max(0, Math.min(100, overall)),
      visual: visualScore,
      description: descriptionScore,
      location: locationScore,
      time: timeScore,
    },
    reasoning,
    matchingTraits: matchingTraits.slice(0, 4),
    discrepancies: discrepancies.slice(0, 3),
  };
}

export function generateHeuristicQuestions(
  foundItem: LostFoundItem
): VerificationQuestion[] {
  switch (foundItem.category) {
    case 'ID Cards':
      return [
        {
          id: 'q1',
          prompt: 'What is the full name printed on the front of the ID card?',
          hint: 'Include middle initial if printed.',
        },
        {
          id: 'q2',
          prompt: 'What are the last 4 digits of the student or venue ID number?',
          hint: 'Digits appear beneath the photo.',
        },
        {
          id: 'q3',
          prompt: 'Which academic major, department, or term year is listed on the card?',
          hint: 'Check the bottom lines of the front card face.',
        },
      ];
    case 'Electronics':
      return [
        {
          id: 'q1',
          prompt: 'Describe any custom sticker, decal, or engraving on the device or case.',
          hint: 'Mention color, shape, and placement.',
        },
        {
          id: 'q2',
          prompt: 'Are there any subtle wear marks, scratches, or custom ear tips/accessories?',
          hint: 'Think about lid scuffs or internal parts.',
        },
        {
          id: 'q3',
          prompt: 'Roughly where and what time did you last have the device before noticing it missing?',
          hint: 'Specify the building, bench, or room.',
        },
      ];
    case 'Wallets':
      return [
        {
          id: 'q1',
          prompt: 'Name at least two specific cards, passes, or receipts kept inside the wallet.',
          hint: 'Mention transit cards, bank card last digits, or receipts.',
        },
        {
          id: 'q2',
          prompt: 'Which specific table, counter, or area did you leave the wallet at?',
          hint: 'Think of the seating area or intake spot.',
        },
        {
          id: 'q3',
          prompt: 'Describe the stitching color or leather wear pattern on the exterior.',
          hint: 'Note contrast thread or corners.',
        },
      ];
    case 'Books':
      return [
        {
          id: 'q1',
          prompt: 'What exact edition number and author names appear on the cover?',
          hint: 'Include at least two author surnames or the edition.',
        },
        {
          id: 'q2',
          prompt: 'What handwritten labels appear on the sticky note page tabs?',
          hint: 'Recall chapter titles or exam labels.',
        },
        {
          id: 'q3',
          prompt: 'Which lecture hall row or desk section was the book left on?',
          hint: 'Mention the room number and approximate seating row.',
        },
      ];
    default:
      return [
        {
          id: 'q1',
          prompt: 'What distinctive decal, monogram, or marking appears near the base or clasp?',
          hint: 'Describe the graphic or symbol.',
        },
        {
          id: 'q2',
          prompt: 'Where on the item are any scratches, dents, or wear marks located?',
          hint: 'Note side, cap, or bottom rim.',
        },
        {
          id: 'q3',
          prompt: 'What specific section of the venue or gym did you leave the item in?',
          hint: 'Name the bleachers, locker bank, or room.',
        },
      ];
  }
}

export function evaluateHeuristicAnswers(
  foundItem: LostFoundItem,
  questions: VerificationQuestion[],
  answers: Record<string, string>
): VerificationResult {
  const groundTruth = `${foundItem.title} ${foundItem.description} ${foundItem.privateDetails} ${foundItem.location}`.toLowerCase();
  const truthTokens = new Set(tokenize(groundTruth));

  // Extract numeric sequences (like last 4 digits 9073 or 4118 or table 4 or 130)
  const truthNumbers = groundTruth.match(/\b\d{2,6}\b/g) ?? [];

  const evaluations = questions.map((q) => {
    const rawAnswer = (answers[q.id] ?? '').trim();
    const answerLower = rawAnswer.toLowerCase();
    if (rawAnswer.length < 2) {
      return {
        questionId: q.id,
        passed: false,
        feedback: 'Answer was too brief to verify ownership.',
      };
    }

    const answerTokens = tokenize(rawAnswer);
    const matchedTokens = answerTokens.filter((t) => truthTokens.has(t));
    const matchedNumber = truthNumbers.some((num) => answerLower.includes(num));

    const passed = matchedNumber || matchedTokens.length >= 1;
    return {
      questionId: q.id,
      passed,
      feedback: passed
        ? 'Response aligns with recorded intake characteristics.'
        : 'Response did not match recorded distinguishing details.',
    };
  });

  const passedCount = evaluations.filter((e) => e.passed).length;
  const passed = passedCount >= 2;
  const confidence = Math.round((passedCount / Math.max(1, questions.length)) * 92 + (passed ? 6 : 0));

  return {
    passed,
    confidence: Math.min(98, Math.max(15, confidence)),
    verdictSummary: passed
      ? `Ownership verified (${passedCount}/${questions.length} checks matched confidential intake traits). Ready for secure campus desk handover.`
      : `Verification inconclusive (${passedCount}/${questions.length} checks matched). Please review details or visit the campus desk with photo ID.`,
    evaluations,
    evaluatedAt: new Date().toISOString(),
    engineUsed: 'local-heuristic',
  };
}

const VALID_STAGE_TRANSITIONS: Record<WorkflowStage, WorkflowStage[]> = {
  Reported: ['AI Matched'],
  'AI Matched': ['Verification Sent', 'AI Matched'],
  'Verification Sent': ['Ownership Verified', 'AI Matched'],
  'Ownership Verified': ['Pickup Scheduled'],
  'Pickup Scheduled': ['Recovered'],
  Recovered: [],
};

export function canTransitionStage(
  from: WorkflowStage,
  to: WorkflowStage
): boolean {
  if (from === to) return true;
  return VALID_STAGE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function workflowStageFromMatchStatus(status: MatchStatus): WorkflowStage {
  switch (status) {
    case 'candidate':
    case 'rejected':
      return 'AI Matched';
    case 'verification_pending':
      return 'Verification Sent';
    case 'verified':
      return 'Ownership Verified';
    case 'scheduled':
      return 'Pickup Scheduled';
    case 'recovered':
      return 'Recovered';
  }
}

export function getStageIndex(stage: WorkflowStage): number {
  return WORKFLOW_STAGES.indexOf(stage);
}

export function generateConfirmationCode(seedId: string): string {
  let hash = 0;
  for (let i = 0; i < seedId.length; i += 1) {
    hash = (hash * 31 + seedId.charCodeAt(i)) % 9000;
  }
  const codeNum = 1000 + Math.abs(hash);
  return `LFD-${codeNum}`;
}

export function buildMatchCandidate(
  lostItem: LostFoundItem,
  foundItem: LostFoundItem,
  analysis: {
    scores: ScoreBreakdown;
    reasoning: string;
    matchingTraits: string[];
    discrepancies: string[];
    engineUsed: MatchCandidate['engineUsed'];
    fallbackNotice?: string;
  }
): MatchCandidate {
  const now = new Date().toISOString();
  return {
    id: `match-${lostItem.id}-${foundItem.id}`,
    lostItemId: lostItem.id,
    foundItemId: foundItem.id,
    scores: analysis.scores,
    reasoning: analysis.reasoning,
    matchingTraits: analysis.matchingTraits,
    discrepancies: analysis.discrepancies,
    engineUsed: analysis.engineUsed,
    fallbackNotice: analysis.fallbackNotice,
    status: 'candidate',
    createdAt: now,
    updatedAt: now,
  };
}
