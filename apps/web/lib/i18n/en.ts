import en from './messages/en.json';

/**
 * English UI strings: the source language. All translations live in ./messages/<language>.json
 * and are synced with Crowdin (see crowdin.yml at the repo root). Add new keys to en.json only;
 * translators fill in the others.
 */
export { en };
export type MessageKey = keyof typeof en;
