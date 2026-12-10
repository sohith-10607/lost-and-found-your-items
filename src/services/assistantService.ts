import type { WorkspaceView } from '../components/Header.tsx';
import { sanitizeText } from '../utils/security.ts';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  engineUsed?: 'gemini-2.5-flash' | 'local-guide';
}

export interface AssistantContext {
  activeView: WorkspaceView;
  lostCount: number;
  foundCount: number;
  matchCount: number;
  recoveredCount: number;
}

export interface AssistantReplyOutcome {
  reply: string;
  engineUsed: 'gemini-2.5-flash' | 'local-guide';
  notice?: string;
}

export const ASSISTANT_STARTER_PROMPTS = [
  'How is this app useful?',
  'How does AI matching work?',
  'How do you prevent fake claims?',
  'Walk me through a quick demo',
];

export function buildLocalAssistantReply(
  question: string,
  context?: Partial<AssistantContext>
): string {
  const q = sanitizeText(question, 600).toLowerCase();
  const lostCount = context?.lostCount ?? 0;
  const foundCount = context?.foundCount ?? 0;
  const matchCount = context?.matchCount ?? 0;
  const recoveredCount = context?.recoveredCount ?? 0;

  if (
    q.includes('useful') ||
    q.includes('purpose') ||
    q.includes('why') ||
    q.includes('benefit') ||
    q.includes('what does') ||
    q.includes('about')
  ) {
    return (
      'The Lost & Found Detective replaces messy lost-and-found spreadsheets and manual desk lookups with an automated recovery pipeline:\n' +
      '• Saves time: AI compares photos, descriptions, campus zones, and timestamps automatically.\n' +
      '• Stops false claims: Private clues on Found items stay hidden until a claimant answers 3 verification questions.\n' +
      '• Smooth handover: Verified owners receive a campus desk pickup code (LFD-XXXX) and live notifications.'
    );
  }

  if (
    q.includes('match') ||
    q.includes('score') ||
    q.includes('photo') ||
    q.includes('image') ||
    q.includes('gemini')
  ) {
    return (
      'When you submit a Lost or Found item, the matching engine compares it against active opposite-type items across 4 weighted signals (0–100%): Visual Match (photo comparison), Description & Metadata, Location Proximity (campus zone & spot), and Time Window (found after lost). You can inspect every score breakdown and AI reasoning in the AI Matches tab.'
    );
  }

  if (
    q.includes('fake') ||
    q.includes('fraud') ||
    q.includes('verify') ||
    q.includes('verification') ||
    q.includes('privacy') ||
    q.includes('redact') ||
    q.includes('secret')
  ) {
    return (
      'To prevent fraudulent claims, private details entered on Found items (like card digits, stickers, or bag contents) are redacted in the public Case Catalog. When a match looks strong, the Verification Agent generates 3 targeted questions from those hidden traits—only after passing verification does the workflow unlock handover scheduling.'
    );
  }

  if (
    q.includes('demo') ||
    q.includes('start') ||
    q.includes('try') ||
    q.includes('sample') ||
    q.includes('how to use') ||
    q.includes('walk')
  ) {
    return (
      'Quickest way to explore:\n' +
      '1. Click "Load Sample Campus Scenario" in the header to load realistic lost & found pairs and trigger AI matching.\n' +
      '2. Open "AI Matches" to inspect confidence scores and click "Verify Ownership" on a top match.\n' +
      '3. Answer the 3 questions to unlock "Schedule Handover" and generate an LFD-XXXX pickup code.\n' +
      '4. Try "Report / Submit" to add your own item.'
    );
  }

  if (
    q.includes('handover') ||
    q.includes('pickup') ||
    q.includes('code') ||
    q.includes('workflow') ||
    q.includes('stage')
  ) {
    return (
      'Every case follows 6 transparent stages: Reported → AI Matched → Verification Sent → Ownership Verified → Pickup Scheduled → Recovered. Once ownership passes, you schedule a campus desk slot and get a confirmation code (LFD-XXXX) to complete safe recovery.'
    );
  }

  if (q.includes('status') || q.includes('count') || q.includes('current') || q.includes('stats')) {
    return `Right now your workspace has ${lostCount} lost report(s), ${foundCount} found item(s), ${matchCount} AI match pair(s), and ${recoveredCount} recovered item(s). ${
      lostCount === 0 && foundCount === 0
        ? 'Click "Load Sample Campus Scenario" in the top bar or open "Report / Submit" to get started!'
        : 'Open "AI Matches" to review candidates or verify ownership.'
    }`;
  }

  return (
    'I can help you navigate The Lost & Found Detective! This platform helps campuses and venues reunite people with lost belongings using multimodal AI matching, anti-fraud ownership questions, and desk pickup codes (LFD-XXXX). Ask me about how it is useful, how AI scoring works, anti-fraud checks, or click "Load Sample Campus Scenario" to try a full walkthrough.'
  );
}

export async function askAppAssistant(
  message: string,
  history: AssistantMessage[],
  context: AssistantContext
): Promise<AssistantReplyOutcome> {
  const cleanMessage = sanitizeText(message, 600);
  if (!cleanMessage) {
    return {
      reply: 'Please type a question about how The Lost & Found Detective works.',
      engineUsed: 'local-guide',
    };
  }

  try {
    const response = await fetch('/api/gemini/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: cleanMessage,
        history: history.slice(-8).map((m) => ({
          role: m.role,
          text: m.text,
        })),
        context,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data.fallbackRequired && typeof data.reply === 'string' && data.reply.trim()) {
      return {
        reply: data.reply.trim(),
        engineUsed: 'gemini-2.5-flash',
      };
    }

    return {
      reply: buildLocalAssistantReply(cleanMessage, context),
      engineUsed: 'local-guide',
      notice: typeof data.reason === 'string' ? data.reason : undefined,
    };
  } catch {
    return {
      reply: buildLocalAssistantReply(cleanMessage, context),
      engineUsed: 'local-guide',
    };
  }
}
