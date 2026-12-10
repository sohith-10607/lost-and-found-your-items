import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  canTransitionStage,
  computeHeuristicMatch,
  computeLocationProximityScore,
  computeTimeWindowScore,
  evaluateHeuristicAnswers,
  generateConfirmationCode,
  generateHeuristicQuestions,
  workflowStageFromMatchStatus,
} from '../services/matchingAgent.ts';
import {
  getPublicItemDescription,
  isSafeImageSource,
  sanitizeText,
  validateAndSanitizeNewItem,
  validateAuthCredentials,
  validateImageFile,
} from '../utils/security.ts';
import {
  createDemoUser,
  isFirebaseConfigured,
  mapFirebaseAuthError,
} from '../services/authService.ts';
import { buildLocalAssistantReply } from '../services/assistantService.ts';
import {
  estimateWalkMinutes,
  getDeskByName,
  recommendDeskForItem,
} from '../data/pickupDesks.ts';
import type { LostFoundItem } from '../types/items.ts';

const baseLostWallet: LostFoundItem = {
  id: 'lost-1',
  type: 'lost',
  title: 'Cognac Brown Leather Bifold Wallet',
  category: 'Wallets',
  description:
    'Worn cognac brown leather bifold wallet with tan stitching left at HUB cafe table 4.',
  privateDetails: 'Contains Orca transit pass and bank card ending in 4118.',
  location: 'HUB Student Union Cafe Table 4',
  campusZone: 'East Campus',
  timestamp: '2026-12-09T10:00:00.000Z',
  imageUrl: '/src/assets/images/sample_leather_wallet_1796881725170.jpg',
  reporterName: 'Marcus Holloway',
  reporterContact: 'mholloway@campus.edu',
  workflowStage: 'Reported',
  createdAt: '2026-12-09T10:15:00.000Z',
};

const matchingFoundWallet: LostFoundItem = {
  id: 'found-1',
  type: 'found',
  title: 'Brown Stitched Leather Bifold Wallet',
  category: 'Wallets',
  description:
    'Brown leather bifold wallet with light stitching turned in from HUB Cafe Table 4.',
  privateDetails: 'Holds Orca transit card, debit card ending 4118, bookstore receipt.',
  location: 'HUB Cafe Slate Table 4',
  campusZone: 'East Campus',
  timestamp: '2026-12-09T11:30:00.000Z',
  imageUrl: '/src/assets/images/sample_leather_wallet_1796881725170.jpg',
  reporterName: 'HUB Front Desk',
  reporterContact: 'hub@campus.edu',
  workflowStage: 'Reported',
  createdAt: '2026-12-09T11:45:00.000Z',
};

const mismatchedFoundFlask: LostFoundItem = {
  id: 'found-2',
  type: 'found',
  title: 'Matte Navy Insulated Water Bottle',
  category: 'Personal Accessories',
  description: 'Navy stainless steel water bottle left at gym bleachers.',
  privateDetails: 'White compass decal near base.',
  location: 'IMA Gymnasium Bleachers',
  campusZone: 'South Athletics',
  timestamp: '2026-12-12T18:00:00.000Z',
  reporterName: 'IMA Desk',
  reporterContact: 'ima@campus.edu',
  workflowStage: 'Reported',
  createdAt: '2026-12-12T18:10:00.000Z',
};

describe('Match scoring logic', () => {
  it('assigns high confidence score for matching category, traits, zone, and time window', () => {
    const result = computeHeuristicMatch(baseLostWallet, matchingFoundWallet);
    assert.ok(result.scores.overall >= 80, `Expected >= 80, got ${result.scores.overall}`);
    assert.ok(result.scores.location >= 85);
    assert.ok(result.scores.time >= 90);
    assert.equal(result.discrepancies.length, 0);
  });

  it('assigns low confidence score for mismatched category, zone, and distant time', () => {
    const result = computeHeuristicMatch(baseLostWallet, mismatchedFoundFlask);
    assert.ok(result.scores.overall < 35, `Expected < 35, got ${result.scores.overall}`);
    assert.ok(result.discrepancies.length >= 2);
  });

  it('computes higher time window score when found occurs shortly after lost', () => {
    const nearScore = computeTimeWindowScore(
      { timestamp: '2026-12-09T10:00:00.000Z' },
      { timestamp: '2026-12-09T12:00:00.000Z' }
    );
    const farScore = computeTimeWindowScore(
      { timestamp: '2026-12-09T10:00:00.000Z' },
      { timestamp: '2026-12-15T10:00:00.000Z' }
    );
    assert.ok(nearScore > farScore);
  });

  it('scores same campus zone and overlapping location higher than separate zones', () => {
    const close = computeLocationProximityScore(baseLostWallet, matchingFoundWallet);
    const far = computeLocationProximityScore(baseLostWallet, mismatchedFoundFlask);
    assert.ok(close > far);
  });
});

describe('Input sanitization and security redaction', () => {
  it('strips HTML tags and control characters from text inputs', () => {
    const dirty = '<script>alert(1)</script> Blue   ID\u0007 Card';
    assert.equal(sanitizeText(dirty, 100), 'alert(1) Blue ID Card');
  });

  it('rejects unsafe javascript: or external image URLs', () => {
    assert.equal(isSafeImageSource('javascript:alert(1)'), false);
    assert.equal(isSafeImageSource('https://evil.example/a.jpg'), false);
    assert.equal(
      isSafeImageSource('/src/assets/images/sample_student_id_1796881725315.jpg'),
      true
    );
  });

  it('validates allowed image file types and rejects oversized uploads', () => {
    assert.equal(
      validateImageFile({ type: 'image/png', size: 1024 }).valid,
      true
    );
    assert.equal(
      validateImageFile({ type: 'image/svg+xml', size: 1024 }).valid,
      false
    );
    assert.equal(
      validateImageFile({ type: 'image/jpeg', size: 6 * 1024 * 1024 }).valid,
      false
    );
  });

  it('validates and sanitizes new item intake submissions', () => {
    const valid = validateAndSanitizeNewItem({
      type: 'lost',
      title: '<b>Wireless Earbuds</b>',
      category: 'Electronics',
      description: 'White wireless earbuds charging case with blue mountain sticker.',
      privateDetails: 'Amber LED, small left ear tip',
      location: 'Red Square Courtyard',
      campusZone: 'Central Quad',
      timestamp: '2026-12-09T12:00:00.000Z',
      reporterName: 'Liam',
      reporterContact: 'liam@campus.edu',
    });
    assert.equal(valid.ok, true);
    if (valid.ok) {
      assert.equal(valid.data.title, 'Wireless Earbuds');
    }

    const invalid = validateAndSanitizeNewItem({
      type: 'lost',
      title: 'ID',
      category: 'Electronics',
      description: 'short',
      privateDetails: '',
      location: '',
      campusZone: 'Central Quad',
      timestamp: 'invalid',
      reporterName: '',
      reporterContact: '',
    });
    assert.equal(invalid.ok, false);
  });

  it('redacts sensitive details on Found items until ownership is verified', () => {
    const publicView = getPublicItemDescription(matchingFoundWallet, false);
    assert.ok(publicView.privateRedactedNotice !== null);

    const verifiedView = getPublicItemDescription(matchingFoundWallet, true);
    assert.equal(verifiedView.privateRedactedNotice, null);
  });
});

describe('Verification and workflow state transitions', () => {
  it('enforces valid sequential stage transitions', () => {
    assert.equal(canTransitionStage('Reported', 'AI Matched'), true);
    assert.equal(canTransitionStage('Reported', 'Recovered'), false);
    assert.equal(canTransitionStage('Verification Sent', 'Ownership Verified'), true);
    assert.equal(canTransitionStage('Ownership Verified', 'Pickup Scheduled'), true);
    assert.equal(canTransitionStage('Pickup Scheduled', 'Recovered'), true);
    assert.equal(canTransitionStage('Recovered', 'Reported'), false);
  });

  it('maps match statuses to accurate workflow stages', () => {
    assert.equal(workflowStageFromMatchStatus('candidate'), 'AI Matched');
    assert.equal(
      workflowStageFromMatchStatus('verification_pending'),
      'Verification Sent'
    );
    assert.equal(workflowStageFromMatchStatus('verified'), 'Ownership Verified');
    assert.equal(workflowStageFromMatchStatus('scheduled'), 'Pickup Scheduled');
    assert.equal(workflowStageFromMatchStatus('recovered'), 'Recovered');
  });

  it('generates 3 targeted questions and evaluates claimant answers accurately', () => {
    const questions = generateHeuristicQuestions(matchingFoundWallet);
    assert.equal(questions.length, 3);

    const passingResult = evaluateHeuristicAnswers(
      matchingFoundWallet,
      questions,
      {
        q1: 'Orca transit card and debit card ending in 4118',
        q2: 'HUB Cafe Table 4',
        q3: 'Light contrast stitching on brown leather',
      }
    );
    assert.equal(passingResult.passed, true);
    assert.ok(passingResult.confidence >= 70);

    const failingResult = evaluateHeuristicAnswers(
      matchingFoundWallet,
      questions,
      {
        q1: 'No idea',
        q2: 'Gymnasium',
        q3: 'Blue plastic',
      }
    );
    assert.equal(failingResult.passed, false);
  });

  it('produces deterministic LFD confirmation codes for handover', () => {
    const codeA = generateConfirmationCode('match-lost-1-found-1');
    const codeB = generateConfirmationCode('match-lost-1-found-1');
    assert.equal(codeA, codeB);
    assert.match(codeA, /^LFD-\d{4}$/);
  });
});

describe('Authentication and session helpers', () => {
  it('validates email, password, and display name for sign-in and sign-up', () => {
    const badEmail = validateAuthCredentials({
      email: 'not-an-email',
      password: 'password123',
      mode: 'signin',
    });
    assert.equal(badEmail.ok, false);

    const shortPw = validateAuthCredentials({
      email: 'student@campus.edu',
      password: '123',
      mode: 'signin',
    });
    assert.equal(shortPw.ok, false);

    const missingName = validateAuthCredentials({
      email: 'student@campus.edu',
      password: 'password123',
      mode: 'signup',
      displayName: 'A',
    });
    assert.equal(missingName.ok, false);

    const validSignup = validateAuthCredentials({
      email: '  Jordan@Campus.Edu ',
      password: 'password123',
      mode: 'signup',
      displayName: '<b>Jordan</b> Taylor',
    });
    assert.equal(validSignup.ok, true);
    if (validSignup.ok) {
      assert.equal(validSignup.email, 'jordan@campus.edu');
      assert.equal(validSignup.displayName, 'Jordan Taylor');
    }
  });

  it('detects missing vs complete Firebase web configuration safely', () => {
    assert.equal(isFirebaseConfigured({}), false);
    assert.equal(
      isFirebaseConfigured({ apiKey: 'abc', projectId: 'proj' }),
      false
    );
    assert.equal(
      isFirebaseConfigured({
        apiKey: 'AIzaTestKey',
        authDomain: 'proj.firebaseapp.com',
        projectId: 'proj',
        appId: '1:123:web:abc',
      }),
      true
    );
  });

  it('creates clean demo sessions for Campus Member and Demo Reviewer roles', () => {
    const reviewer = createDemoUser('Demo Reviewer');
    assert.equal(reviewer.isDemo, true);
    assert.equal(reviewer.role, 'Demo Reviewer');
    assert.equal(reviewer.provider, 'demo');

    const customMember = createDemoUser('Campus Member', {
      email: 'priya.nair@campus.edu',
    });
    assert.equal(customMember.email, 'priya.nair@campus.edu');
    assert.equal(customMember.displayName, 'Priya Nair');
    assert.equal(customMember.role, 'Campus Member');
  });

  it('maps Firebase Auth error codes to user-friendly messages', () => {
    const invalidMsg = mapFirebaseAuthError({ code: 'auth/invalid-credential' });
    assert.ok(invalidMsg.includes('Invalid email or password'));

    const popupMsg = mapFirebaseAuthError({ code: 'auth/popup-blocked' });
    assert.ok(popupMsg.includes('Demo Session'));
  });
});

describe('App Guide AI assistant fallback', () => {
  it('explains how the app is useful and covers core safeguards', () => {
    const reply = buildLocalAssistantReply('How is this app useful?');
    assert.ok(reply.includes('AI'));
    assert.ok(reply.includes('LFD-XXXX'));
  });

  it('reports live workspace counts when asked for current status', () => {
    const reply = buildLocalAssistantReply('What is the current status?', {
      activeView: 'catalog',
      lostCount: 3,
      foundCount: 2,
      matchCount: 1,
      recoveredCount: 1,
    });
    assert.ok(reply.includes('3 lost report(s)'));
    assert.ok(reply.includes('2 found item(s)'));
    assert.ok(reply.includes('1 AI match pair(s)'));
  });
});

describe('Pickup desk recommendation and map helpers', () => {
  it('recommends the nearest pickup desk based on found item location and zone', () => {
    const libraryDesk = recommendDeskForItem({
      location: 'Suzzallo Library Window Table',
      campusZone: 'Central Quad',
    });
    assert.equal(libraryDesk.id, 'desk-suzzallo');

    const imaDesk = recommendDeskForItem({
      location: 'IMA Gymnasium Bleachers',
      campusZone: 'South Athletics',
    });
    assert.equal(imaDesk.id, 'desk-ima');

    const fallbackHub = recommendDeskForItem({
      location: 'Outdoor Patio',
      campusZone: 'East Campus',
    });
    assert.equal(fallbackHub.id, 'desk-hub');
  });

  it('resolves desk metadata and estimates positive walking time', () => {
    const desk = getDeskByName('Suzzallo Library Circulation & Security Counter');
    assert.equal(desk.shortName, 'Suzzallo Library');
    const minutes = estimateWalkMinutes(115, 145, desk.mapX, desk.mapY);
    assert.ok(minutes >= 2 && minutes <= 14);
  });
});
