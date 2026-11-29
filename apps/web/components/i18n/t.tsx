'use client';

import * as React from 'react';
import { useI18n } from '../../lib/i18n/provider';

/**
 * Translated text. `k` is a message key, or the English text of a known message (labels kept
 * as English in data). Anything that isn't a string (an element, a number) is shown as it is.
 */
export function T({ k, vars }: { k: React.ReactNode; vars?: Record<string, string> }) {
  const { t } = useI18n();
  return <>{typeof k === 'string' ? t(k, vars) : k}</>;
}
