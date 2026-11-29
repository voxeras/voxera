'use client';

import * as React from 'react';

/**
 * Lets the app translate fixed text that these components display (option labels, tab names,
 * status badges, empty states). Without a provider, text shows as given.
 */
type Translate = (text: string) => string;

const UiTextContext = React.createContext<Translate | null>(null);

export function UiTextProvider({ translate, children }: { translate: Translate; children: React.ReactNode }) {
  return <UiTextContext.Provider value={translate}>{children}</UiTextContext.Provider>;
}

/** Shows `v`, translated when it's a string and the app provided a translator. */
export function UiText({ v }: { v: React.ReactNode }) {
  const translate = React.useContext(UiTextContext);
  return <>{translate && typeof v === 'string' ? translate(v) : v}</>;
}
