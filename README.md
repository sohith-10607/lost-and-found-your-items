# The Lost & Found Detective

An AI-powered Lost & Found coordination platform for educational campuses, public spaces, and large events. It connects lost-item reports with found-item submissions through a coordinated, autonomous agentic workflow powered by Google Gemini (`gemini-2.5-flash` via `@google/genai`).

## Core Capabilities

- **Multimodal Matching Engine (`server.ts` + `src/services/geminiService.ts` + `src/services/matchingAgent.ts`)**: Analyzes uploaded item photos alongside descriptions, categories, campus zones, and timestamps to produce transparent `0–100%` confidence scores across **Visual Match**, **Description & Metadata**, **Location Proximity**, and **Time Window**. Includes a deterministic local heuristic fallback when `GEMINI_API_KEY` is unavailable or rate-limited.
- **Anti-Fraud Ownership Verification**: Redacts confidential traits on public Found submissions until ownership passes. Autonomously generates 3 item-specific verification questions and evaluates claimant answers with a pass/fail verdict.
- **Agentic Workflow Tracker & Handover Coordination**: Tracks each case through `Reported → AI Matched → Verification Sent → Ownership Verified → Pickup Scheduled → Recovered`, complete with a real-time Notification Center and campus desk pickup codes (`LFD-XXXX`).
- **One-Click Demo Mode**: Includes a **Load Sample Campus Scenario** action preloaded with realistic lost & found campus pairs (`ID Cards`, `Electronics`, `Wallets`, `Books`, `Personal Accessories`).

## Project Structure

- `server.ts` — Express server calling `@google/genai` (`gemini-2.5-flash`) with server-side `GEMINI_API_KEY` protection and Vite middleware.
- `src/types/items.ts` — Strict TypeScript interfaces for items, score breakdowns, verification, handover plans, and notifications.
- `src/utils/security.ts` — Input sanitization, image MIME/size validation (`<= 4 MB`), and public detail redaction.
- `src/services/matchingAgent.ts` — Deterministic scoring, heuristic verification fallback, and state machine transitions.
- `src/services/geminiService.ts` — Client API orchestration with seamless fallback handling.
- `src/services/storageService.ts` — Persistence adapter (`localStorage`, structured for drop-in Firebase/Firestore integration).
- `src/data/sampleData.ts` — Realistic Sample Campus Scenario dataset.
- `src/components/` — Modular accessible React components (`Header`, `IntakeForm`, `ItemCatalog`, `MatchWorkbench`, `VerificationModal`, `HandoverPanel`, `NotificationCenter`, `WorkflowTracker`, `ItemImage`).
- `src/__tests__/matchingAgent.test.ts` — Unit tests for matching, sanitization, and workflow transitions.

## Setup & Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `GEMINI_API_KEY` in your environment (or AI Studio **Settings > Secrets**). Without a key, the app runs seamlessly using the local heuristic fallback.
3. Start the full-stack server on port `3000`:
   ```bash
   npm run dev
   ```
4. Run TypeScript type-checking and unit tests:
   ```bash
   npm run lint
   npm test
   ```
5. Build for production:
   ```bash
   npm run build
   ```
