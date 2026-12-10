import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

import { PublicSuccessStory, StoryAgeUnit } from '../../core/models/nirogi.models';

export const AGE_UNIT_OPTIONS: ReadonlyArray<{ value: StoryAgeUnit; label: string }> = [
  { value: 'YEARS', label: 'years' },
  { value: 'MONTHS', label: 'months' },
];

export const MAX_TREATMENT_WORDS = 500;
export const MIN_TREATMENT_WORDS = 10;

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function ageLabel(story: Pick<PublicSuccessStory, 'age' | 'ageUnit'>): string {
  const unit = story.ageUnit === 'MONTHS' ? 'month' : 'year';
  return `${story.age} ${unit}${story.age === 1 ? '' : 's'}`;
}

export function firstNameOf(fullName: string | null | undefined): string {
  return (fullName ?? '').trim().split(/\s+/)[0] ?? '';
}

export function wordCount(text: string | null | undefined): number {
  const clean = (text ?? '').trim();
  return clean ? clean.split(/\s+/).length : 0;
}

export function excerpt(text: string, max = 150): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 40))}…`;
}

export function containsPersonalData(text: string | null | undefined): boolean {
  if (!text) return false;
  const digitRun = /(?:\d[\s-]?){10,}/;
  const pppNumber = /\b\d[A-Za-z]{3}\d{4}\b/;
  const email = /[^\s@]+@[^\s@]+\.[^\s@]+/;
  return digitRun.test(text) || pppNumber.test(text) || email.test(text);
}

export const noPersonalData: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  containsPersonalData(control.value as string) ? { personalData: true } : null;

export const maxWords =
  (limit: number): ValidatorFn =>
  (control: AbstractControl): ValidationErrors | null =>
    wordCount(control.value as string) > limit ? { maxWords: { limit } } : null;

export const minWords =
  (limit: number): ValidatorFn =>
  (control: AbstractControl): ValidationErrors | null => {
    const n = wordCount(control.value as string);
    return n > 0 && n < limit ? { minWords: { limit } } : null;
  };

export const indianMobile: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const digits = String(control.value ?? '').replace(/[\s-]/g, '');
  return digits === '' || /^[6-9]\d{9}$/.test(digits) ? null : { mobile: true };
};

export function photoProblem(file: File): string | null {
  if (!PHOTO_TYPES.includes(file.type)) return 'Use a JPG, PNG or WebP picture.';
  if (file.size > MAX_PHOTO_BYTES) return `The picture is larger than ${MAX_PHOTO_BYTES / 1024 / 1024} MB.`;
  return null;
}

export function toneFor(id: number): 'green' | 'blue' | 'orange' | 'teal' {
  return (['green', 'blue', 'orange', 'teal'] as const)[Math.abs(id) % 4];
}
