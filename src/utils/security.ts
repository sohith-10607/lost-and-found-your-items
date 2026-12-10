import type { ItemCategory, LostFoundItem, NewItemInput } from '../types/items.ts';
import { ITEM_CATEGORIES } from '../types/items.ts';

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

/**
 * Strips HTML tags, control characters, and normalizes whitespace to prevent injection/XSS.
 */
export function sanitizeText(input: unknown, maxLength = 500): string {
  if (typeof input !== 'string') {
    return '';
  }
  const withoutTags = input
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return withoutTags.slice(0, maxLength);
}

/**
 * Validates that an image URL is either a safe local asset path or a validated base64 image data URI.
 */
export function isSafeImageSource(url: unknown): url is string {
  if (typeof url !== 'string' || url.length === 0) {
    return false;
  }
  if (url.startsWith('/src/assets/images/') || url.startsWith('/assets/')) {
    return !url.includes('..');
  }
  const dataUriMatch = /^data:(image\/(?:jpeg|png|webp));base64,[A-Za-z0-9+/=]+$/.test(
    url
  );
  return dataUriMatch;
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateImageFile(file: {
  type: string;
  size: number;
  name?: string;
}): FileValidationResult {
  if (
    !ALLOWED_IMAGE_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
    )
  ) {
    return {
      valid: false,
      error: 'Unsupported file format. Please upload a JPEG, PNG, or WebP image.',
    };
  }
  if (file.size <= 0) {
    return {
      valid: false,
      error: 'Selected image file is empty.',
    };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: 'Image exceeds the 4 MB maximum upload limit.',
    };
  }
  return { valid: true };
}

export function validateAndSanitizeNewItem(
  raw: NewItemInput
): { ok: true; data: NewItemInput } | { ok: false; errors: string[] } {
  const errors: string[] = [];

  const type = raw.type === 'lost' || raw.type === 'found' ? raw.type : null;
  if (!type) {
    errors.push('Report type must be either Lost or Found.');
  }

  const category: ItemCategory | null = ITEM_CATEGORIES.includes(raw.category)
    ? raw.category
    : null;
  if (!category) {
    errors.push('Please select a valid item category.');
  }

  const title = sanitizeText(raw.title, 100);
  if (title.length < 3) {
    errors.push('Item title must be at least 3 characters.');
  }

  const description = sanitizeText(raw.description, 800);
  if (description.length < 10) {
    errors.push('Description must be at least 10 characters to support matching.');
  }

  const privateDetails = sanitizeText(raw.privateDetails, 400);
  const location = sanitizeText(raw.location, 120);
  if (location.length < 2) {
    errors.push('Please provide a specific campus or venue location.');
  }

  const campusZone = sanitizeText(raw.campusZone, 80) || 'Central Campus';
  const reporterName = sanitizeText(raw.reporterName, 80) || 'Anonymous Reporter';
  const reporterContact = sanitizeText(raw.reporterContact, 120) || 'Campus Desk Relay';
  const submittedByUid = raw.submittedByUid
    ? sanitizeText(raw.submittedByUid, 128)
    : undefined;

  const parsedDate = Date.parse(raw.timestamp);
  const timestamp = Number.isNaN(parsedDate)
    ? new Date().toISOString()
    : new Date(parsedDate).toISOString();

  let imageUrl: string | undefined;
  if (raw.imageUrl) {
    if (!isSafeImageSource(raw.imageUrl)) {
      errors.push('Provided image source is invalid or unsupported.');
    } else {
      imageUrl = raw.imageUrl;
    }
  }

  if (errors.length > 0 || !type || !category) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      type,
      title,
      category,
      description,
      privateDetails,
      location,
      campusZone,
      timestamp,
      imageUrl,
      reporterName,
      reporterContact,
      submittedByUid,
    },
  };
}

export interface AuthValidationResult {
  ok: true;
  email: string;
  password: string;
  displayName?: string;
}

export function validateAuthCredentials(input: {
  email: string;
  password: string;
  mode: 'signin' | 'signup';
  displayName?: string;
}): AuthValidationResult | { ok: false; error: string } {
  const email = sanitizeText(input.email, 160).toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  const password = typeof input.password === 'string' ? input.password : '';
  if (password.length < 6) {
    return {
      ok: false,
      error: 'Password must be at least 6 characters long.',
    };
  }

  if (input.mode === 'signup') {
    const displayName = sanitizeText(input.displayName ?? '', 80);
    if (displayName.length < 2) {
      return {
        ok: false,
        error: 'Please enter your full name (at least 2 characters).',
      };
    }
    return { ok: true, email, password, displayName };
  }

  return { ok: true, email, password };
}

/**
 * Redacts private identifying details from public Found Item views unless ownership is verified.
 */
export function getPublicItemDescription(
  item: LostFoundItem,
  isOwnershipVerified: boolean
): {
  publicDescription: string;
  privateRedactedNotice: string | null;
} {
  const cleanDescription = item.description;
  if (item.type === 'lost' || isOwnershipVerified) {
    return {
      publicDescription: cleanDescription,
      privateRedactedNotice: null,
    };
  }

  return {
    publicDescription: cleanDescription,
    privateRedactedNotice: item.privateDetails
      ? 'Unique identifying details are hidden until ownership verification passes.'
      : null,
  };
}
