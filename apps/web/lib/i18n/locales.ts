export const LOCALES = [
  { id: 'en', label: 'English', script: 'latin' },
  { id: 'hi', label: 'हिन्दी', script: 'deva' },
  { id: 'es', label: 'Español', script: 'latin' },
  { id: 'pt', label: 'Português', script: 'latin' },
  { id: 'fr', label: 'Français', script: 'latin' },
  { id: 'ta', label: 'தமிழ்', script: 'tamil' },
  { id: 'te', label: 'తెలుగు', script: 'telugu' },
  { id: 'gu', label: 'ગુજરાતી', script: 'gujarati' },
  { id: 'bn', label: 'বাংলা', script: 'bengali' },
  { id: 'ml', label: 'മലയാളം', script: 'malayalam' },
  { id: 'or', label: 'ଓଡ଼ିଆ', script: 'oriya' },
  { id: 'kn', label: 'ಕನ್ನಡ', script: 'kannada' },
] as const;

export type LocaleId = (typeof LOCALES)[number]['id'];

export function isLocaleId(value: string | null | undefined): value is LocaleId {
  return LOCALES.some((locale) => locale.id === value);
}
