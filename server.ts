import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-2.5-flash';
const MAX_INLINE_IMAGE_BYTES = 4 * 1024 * 1024;

function sanitizeServerText(value: unknown, maxLen = 600): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

interface InlineImagePayload {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  data: string;
}

function parseSafeInlineImage(imageDataUrl: unknown): InlineImagePayload | null {
  if (typeof imageDataUrl !== 'string' || !imageDataUrl) return null;
  const match = imageDataUrl.match(
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
  );
  if (!match) return null;
  const mimeType = match[1] as InlineImagePayload['mimeType'];
  const base64Data = match[2];
  const approxBytes = Math.floor((base64Data.length * 3) / 4);
  if (approxBytes <= 0 || approxBytes > MAX_INLINE_IMAGE_BYTES) {
    return null;
  }
  return { mimeType, data: base64Data };
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function classifyGeminiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return 'Gemini API rate limit reached; switched to local deterministic heuristic.';
  }
  if (msg.includes('403') || msg.includes('400') || msg.includes('API_KEY_INVALID')) {
    return 'Gemini API key unavailable or invalid in Settings > Secrets; using local heuristic.';
  }
  return 'Gemini API temporarily unreachable; using local deterministic heuristic.';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({ ok: true, geminiConfigured: hasKey, model: MODEL_NAME });
  });

  app.post('/api/gemini/match', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.json({
        fallbackRequired: true,
        reason: 'GEMINI_API_KEY is not configured; using local matching engine.',
      });
    }

    try {
      const { targetItem, candidateItems } = req.body ?? {};
      if (!targetItem || !Array.isArray(candidateItems) || candidateItems.length === 0) {
        return res.status(400).json({ error: 'Invalid match request payload.' });
      }

      const boundedCandidates = candidateItems.slice(0, 6);
      const parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];

      const targetSummary = {
        id: sanitizeServerText(targetItem.id, 64),
        type: targetItem.type === 'found' ? 'found' : 'lost',
        title: sanitizeServerText(targetItem.title, 100),
        category: sanitizeServerText(targetItem.category, 60),
        description: sanitizeServerText(targetItem.description, 800),
        location: sanitizeServerText(targetItem.location, 120),
        campusZone: sanitizeServerText(targetItem.campusZone, 80),
        timestamp: sanitizeServerText(targetItem.timestamp, 40),
      };

      const targetImage = parseSafeInlineImage(targetItem.imageBase64);
      if (targetImage) {
        parts.push({
          text: `Target ${targetSummary.type.toUpperCase()} item image (${targetSummary.title}):`,
        });
        parts.push({ inlineData: targetImage });
      }

      const sanitizedCandidates = boundedCandidates.map((c: Record<string, unknown>, idx: number) => {
        const candImage = parseSafeInlineImage(c.imageBase64);
        const id = sanitizeServerText(c.id, 64);
        const title = sanitizeServerText(c.title, 100);
        if (candImage) {
          parts.push({
            text: `Candidate #${idx + 1} (${id} - ${title}) image:`,
          });
          parts.push({ inlineData: candImage });
        }
        return {
          id,
          type: c.type === 'found' ? 'found' : 'lost',
          title,
          category: sanitizeServerText(c.category, 60),
          description: sanitizeServerText(c.description, 800),
          location: sanitizeServerText(c.location, 120),
          campusZone: sanitizeServerText(c.campusZone, 80),
          timestamp: sanitizeServerText(c.timestamp, 40),
        };
      });

      parts.push({
        text: `You are The Lost & Found Detective multimodal matching agent.
Compare the TARGET item against each CANDIDATE item using images (when attached), title, category, description, campus location/zone, and timestamps.
Note: A Lost report timestamp is normally BEFORE or close to a Found submission timestamp. Same category and matching visual traits (color, stickers, brand, material, lanyard, tabs) should score high. Different categories or incompatible objects should score low (<35).

TARGET ITEM:
${JSON.stringify(targetSummary, null, 2)}

CANDIDATE ITEMS:
${JSON.stringify(sanitizedCandidates, null, 2)}

Return a JSON array scoring every candidate with integer 0-100 scores for overall, visual, description, location, and time, plus concise reasoning, matchingTraits (max 4 short phrases), and discrepancies (max 3 short phrases).`,
      });

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                candidateId: { type: Type.STRING },
                overall: { type: Type.INTEGER },
                visual: { type: Type.INTEGER },
                description: { type: Type.INTEGER },
                location: { type: Type.INTEGER },
                time: { type: Type.INTEGER },
                reasoning: { type: Type.STRING },
                matchingTraits: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                discrepancies: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'candidateId',
                'overall',
                'visual',
                'description',
                'location',
                'time',
                'reasoning',
                'matchingTraits',
                'discrepancies',
              ],
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '[]').trim());
      return res.json({
        fallbackRequired: false,
        engineUsed: MODEL_NAME,
        results: parsed,
      });
    } catch (err) {
      return res.json({
        fallbackRequired: true,
        reason: classifyGeminiError(err),
      });
    }
  });

  app.post('/api/gemini/verify-questions', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.json({
        fallbackRequired: true,
        reason: 'GEMINI_API_KEY is not configured; using local verification templates.',
      });
    }

    try {
      const { foundItem, lostItem } = req.body ?? {};
      if (!foundItem || !lostItem) {
        return res.status(400).json({ error: 'Both foundItem and lostItem are required.' });
      }

      const parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];
      const foundImage = parseSafeInlineImage(foundItem.imageBase64);
      if (foundImage) {
        parts.push({ text: 'Found item intake photo (for question grounding only):' });
        parts.push({ inlineData: foundImage });
      }

      const foundContext = {
        title: sanitizeServerText(foundItem.title, 100),
        category: sanitizeServerText(foundItem.category, 60),
        description: sanitizeServerText(foundItem.description, 800),
        privateDetails: sanitizeServerText(foundItem.privateDetails, 400),
        location: sanitizeServerText(foundItem.location, 120),
      };

      const lostContext = {
        title: sanitizeServerText(lostItem.title, 100),
        description: sanitizeServerText(lostItem.description, 800),
        location: sanitizeServerText(lostItem.location, 120),
      };

      parts.push({
        text: `You are an anti-fraud Ownership Verification Agent for a campus Lost & Found desk.
Generate EXACTLY 3 targeted verification questions to confirm the claimant truly owns the FOUND item.
CRITICAL SECURITY RULE: Never reveal or give away the secret details in your question prompts! Ask open-ended specific questions (e.g., asking for hidden contents, last 4 digits, sticker placement, handwritten notes, or internal markings visible in privateDetails or photo).

FOUND ITEM (confidential details included for your grounding only):
${JSON.stringify(foundContext, null, 2)}

LOST REPORT CONTEXT:
${JSON.stringify(lostContext, null, 2)}

Return 3 questions with id ("q1", "q2", "q3"), prompt, and a short non-spoiling hint.`,
      });

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                prompt: { type: Type.STRING },
                hint: { type: Type.STRING },
              },
              required: ['id', 'prompt', 'hint'],
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '[]').trim());
      return res.json({
        fallbackRequired: false,
        engineUsed: MODEL_NAME,
        questions: Array.isArray(parsed) ? parsed.slice(0, 3) : [],
      });
    } catch (err) {
      return res.json({
        fallbackRequired: true,
        reason: classifyGeminiError(err),
      });
    }
  });

  app.post('/api/gemini/evaluate-answers', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.json({
        fallbackRequired: true,
        reason: 'GEMINI_API_KEY is not configured; using local verification evaluator.',
      });
    }

    try {
      const { foundItem, questions, answers } = req.body ?? {};
      if (!foundItem || !Array.isArray(questions) || !answers) {
        return res.status(400).json({ error: 'Invalid verification evaluation payload.' });
      }

      const parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];
      const foundImage = parseSafeInlineImage(foundItem.imageBase64);
      if (foundImage) {
        parts.push({ text: 'Found item intake photo:' });
        parts.push({ inlineData: foundImage });
      }

      const sanitizedFound = {
        title: sanitizeServerText(foundItem.title, 100),
        category: sanitizeServerText(foundItem.category, 60),
        description: sanitizeServerText(foundItem.description, 800),
        privateDetails: sanitizeServerText(foundItem.privateDetails, 400),
        location: sanitizeServerText(foundItem.location, 120),
      };

      const qaPairs = questions.slice(0, 3).map((q: Record<string, unknown>) => {
        const qId = sanitizeServerText(q.id, 16);
        return {
          questionId: qId,
          question: sanitizeServerText(q.prompt, 300),
          claimantAnswer: sanitizeServerText(answers[qId], 300),
        };
      });

      parts.push({
        text: `You are an Ownership Verification Judge for a campus Lost & Found desk.
Compare the claimant's answers against the confidential found item details and photo.
Pass the claimant if at least 2 of 3 answers demonstrate accurate, specific ownership knowledge (and none directly contradict critical identifiers like wrong ID digits or completely wrong contents).

FOUND ITEM GROUND TRUTH:
${JSON.stringify(sanitizedFound, null, 2)}

CLAIMANT RESPONSES:
${JSON.stringify(qaPairs, null, 2)}

Return JSON with passed (boolean), confidence (0-100 integer), verdictSummary (1-2 clear sentences), and evaluations (array of { questionId, passed, feedback }).`,
      });

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              passed: { type: Type.BOOLEAN },
              confidence: { type: Type.INTEGER },
              verdictSummary: { type: Type.STRING },
              evaluations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    questionId: { type: Type.STRING },
                    passed: { type: Type.BOOLEAN },
                    feedback: { type: Type.STRING },
                  },
                  required: ['questionId', 'passed', 'feedback'],
                },
              },
            },
            required: ['passed', 'confidence', 'verdictSummary', 'evaluations'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({
        fallbackRequired: false,
        engineUsed: MODEL_NAME,
        evaluation: parsed,
      });
    } catch (err) {
      return res.json({
        fallbackRequired: true,
        reason: classifyGeminiError(err),
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`The Lost & Found Detective server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
