/**
 * Company details shown on the public legal pages. Set these per environment;
 * an unset value renders as a visible [placeholder] so it can't ship unnoticed.
 */
function value(env: string | undefined, placeholder: string) {
  return env && env.trim() ? env.trim() : `[${placeholder}]`;
}

export const LEGAL = {
  product: 'Voxera',
  entity: value(process.env.NEXT_PUBLIC_LEGAL_ENTITY, 'registered company name'),
  address: value(process.env.NEXT_PUBLIC_LEGAL_ADDRESS, 'registered address'),
  privacyEmail: value(process.env.NEXT_PUBLIC_PRIVACY_EMAIL, 'privacy contact email'),
  supportEmail: value(process.env.NEXT_PUBLIC_SUPPORT_EMAIL, 'support email'),
  governingLaw: value(process.env.NEXT_PUBLIC_GOVERNING_LAW, 'governing law and courts'),
  effectiveDate: '26 November 2026',
};

export const LEGAL_ENV_KEYS = [
  'NEXT_PUBLIC_LEGAL_ENTITY',
  'NEXT_PUBLIC_LEGAL_ADDRESS',
  'NEXT_PUBLIC_PRIVACY_EMAIL',
  'NEXT_PUBLIC_SUPPORT_EMAIL',
  'NEXT_PUBLIC_GOVERNING_LAW',
] as const;
