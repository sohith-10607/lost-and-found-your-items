import React, { useEffect, useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import type { ItemCategory, ItemType, NewItemInput } from '../types/items.ts';
import { ITEM_CATEGORIES } from '../types/items.ts';
import { useAuth } from '../context/AuthContext.tsx';
import {
  validateAndSanitizeNewItem,
  validateImageFile,
} from '../utils/security.ts';

interface IntakeFormProps {
  onSubmitItem: (item: NewItemInput) => Promise<void>;
  isSubmitting: boolean;
}

const CAMPUS_ZONES = [
  'Central Quad',
  'North Campus',
  'East Campus',
  'South Athletics',
  'West Residence Halls',
  'Transit & Parking Hub',
];

function defaultDateTimeLocal(): string {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

export const IntakeForm: React.FC<IntakeFormProps> = ({
  onSubmitItem,
  isSubmitting,
}) => {
  const { user } = useAuth();
  const [type, setType] = useState<ItemType>('lost');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Electronics');
  const [description, setDescription] = useState('');
  const [privateDetails, setPrivateDetails] = useState('');
  const [location, setLocation] = useState('');
  const [campusZone, setCampusZone] = useState('Central Quad');
  const [timestamp, setTimestamp] = useState(defaultDateTimeLocal);
  const [reporterName, setReporterName] = useState(() => user?.displayName ?? '');
  const [reporterContact, setReporterContact] = useState(() => user?.email ?? '');
  const [imagePreview, setImagePreview] = useState<string | undefined>(undefined);
  const [imageFileName, setImageFileName] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (user) {
      setReporterName((prev) => prev || user.displayName);
      setReporterContact((prev) => prev || user.email);
    }
  }, [user]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const validation = validateImageFile(file);
    if (!validation.valid) {
      setErrors([validation.error || 'Invalid image file.']);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result);
        setImageFileName(file.name);
        setErrors([]);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateAndSanitizeNewItem({
      type,
      title,
      category,
      description,
      privateDetails,
      location,
      campusZone,
      timestamp,
      imageUrl: imagePreview,
      reporterName,
      reporterContact,
      submittedByUid: user?.uid,
    });

    if (!validation.ok) {
      setErrors(validation.errors);
      return;
    }

    setErrors([]);
    await onSubmitItem(validation.data);

    setTitle('');
    setDescription('');
    setPrivateDetails('');
    setLocation('');
    setReporterName(user?.displayName ?? '');
    setReporterContact(user?.email ?? '');
    setImagePreview(undefined);
    setImageFileName('');
  };

  return (
    <section
      aria-labelledby="intake-heading"
      className="mx-auto max-w-4xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8"
    >
      <div className="border-b border-slate-200 pb-5 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1
            id="intake-heading"
            className="font-display text-2xl font-bold text-slate-900"
          >
            Submit a Lost or Found Report
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Provide clear visual and location details. Upon submission, the AI Detective automatically compares against open opposite reports.
          </p>
        </div>

        <div
          role="group"
          aria-label="Report type"
          className="inline-flex rounded-lg bg-slate-100 p-1 shrink-0"
        >
          <button
            type="button"
            onClick={() => setType('lost')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              type === 'lost'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            I Lost an Item
          </button>
          <button
            type="button"
            onClick={() => setType('found')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              type === 'found'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            I Found an Item
          </button>
        </div>
      </div>

      {errors.length > 0 && (
        <div
          role="alert"
          className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <p className="font-semibold">Please fix the following before submitting:</p>
          <ul className="mt-1.5 list-disc pl-5 space-y-1">
            {errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label
              htmlFor="item-title"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Item Title <span className="text-red-600">*</span>
            </label>
            <input
              id="item-title"
              type="text"
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Silver MacBook Charger or Blue Student ID"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="item-category"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Category <span className="text-red-600">*</span>
            </label>
            <select
              id="item-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ItemCategory)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-1">
            <label
              htmlFor="campus-zone"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Campus / Venue Zone
            </label>
            <select
              id="campus-zone"
              value={campusZone}
              onChange={(e) => setCampusZone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {CAMPUS_ZONES.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-1">
            <label
              htmlFor="item-location"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Specific Spot <span className="text-red-600">*</span>
            </label>
            <input
              id="item-location"
              type="text"
              required
              maxLength={120}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Library 2nd Floor Desk"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="md:col-span-1">
            <label
              htmlFor="item-timestamp"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Date &amp; Time {type === 'lost' ? 'Last Seen' : 'Found'}
            </label>
            <input
              id="item-timestamp"
              type="datetime-local"
              value={timestamp}
              onChange={(e) => setTimestamp(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="item-description"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Public Description <span className="text-red-600">*</span>
          </label>
          <textarea
            id="item-description"
            required
            rows={3}
            maxLength={800}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe color, material, brand, size, and general context..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="item-private-details"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            {type === 'found'
              ? 'Confidential Identifying Details (Hidden from Public View)'
              : 'Unique Identifying Proof (Used to Verify Ownership)'}
          </label>
          <textarea
            id="item-private-details"
            rows={2}
            maxLength={400}
            value={privateDetails}
            onChange={(e) => setPrivateDetails(e.target.value)}
            placeholder={
              type === 'found'
                ? 'e.g., Cardholder name, last 4 digits, lock-screen wallpaper, specific sticker or contents inside...'
                : 'e.g., Last 4 ID digits, custom sticker text, bookmark note, serial suffix...'
            }
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <p className="mt-1 text-xs text-slate-500">
            {type === 'found'
              ? 'Redacted from the public Found catalog and used exclusively by the Verification Agent.'
              : 'Helps confirm your ownership rapidly when a candidate Found item appears.'}
          </p>
        </div>

        <div>
          <label
            htmlFor="item-photo-upload"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Item Photo (Optional, JPEG/PNG/WebP up to 4 MB)
          </label>

          {!imagePreview ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors ${
                isDragging
                  ? 'border-blue-600 bg-blue-50/50'
                  : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
              }`}
            >
              <Upload className="h-7 w-7 text-slate-400 mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-700">
                Drag and drop an item photo here, or{' '}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-blue-700 underline hover:text-blue-800 cursor-pointer"
                >
                  browse files
                </button>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Multimodal AI compares stickers, finishes, and markings when a photo is attached.
              </p>
              <input
                ref={fileInputRef}
                id="item-photo-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => handleFile(e.target.files?.[0])}
                className="sr-only"
              />
            </div>
          ) : (
            <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={imagePreview}
                  alt="Selected item preview"
                  className="h-16 w-20 rounded object-cover border border-slate-200 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">
                    {imageFileName || 'Uploaded photo'}
                  </p>
                  <p className="text-xs text-slate-500">
                    Ready for Gemini multimodal analysis
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setImagePreview(undefined);
                  setImageFileName('');
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                aria-label="Remove uploaded photo"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
          <div>
            <label
              htmlFor="reporter-name"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Reporter Name
            </label>
            <input
              id="reporter-name"
              type="text"
              maxLength={80}
              value={reporterName}
              onChange={(e) => setReporterName(e.target.value)}
              placeholder="e.g., Alex Rivera"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="reporter-contact"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Campus Email or Desk Extension
            </label>
            <input
              id="reporter-contact"
              type="text"
              maxLength={120}
              value={reporterContact}
              onChange={(e) => setReporterContact(e.target.value)}
              placeholder="e.g., arivera@campus.edu"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {isSubmitting
              ? 'Submitting & Running AI Match...'
              : type === 'lost'
                ? 'Submit Lost Report & Scan Matches'
                : 'Submit Found Item & Scan Matches'}
          </button>
        </div>
      </form>
    </section>
  );
};
