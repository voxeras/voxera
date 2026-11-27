import React from 'react';
import {
  ActivityIndicator,
  Appearance,
  ColorSchemeName,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type Palette = {
  canvas: string;
  ink: string;
  muted: string;
  faint: string;
  line: string;
  card: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  danger: string;
  dangerSoft: string;
  success: string;
  warning: string;
  error: string;
  white: string;
};

const light: Palette = {
  canvas: '#f7f5f2',
  ink: '#1c1917',
  muted: '#78716c',
  faint: '#a8a29e',
  line: '#e7e2dc',
  card: '#ffffff',
  primary: '#4f46e5',
  primarySoft: '#eef2ff',
  primaryText: '#4338ca',
  danger: '#e11d48',
  dangerSoft: '#fff1f2',
  success: '#047857',
  warning: '#b45309',
  error: '#be123c',
  white: '#ffffff',
};

const dark: Palette = {
  canvas: '#1c1917',
  ink: '#fafaf9',
  muted: '#a8a29e',
  faint: '#78716c',
  line: '#44403c',
  card: '#292524',
  primary: '#818cf8',
  primarySoft: '#312e81',
  primaryText: '#c7d2fe',
  danger: '#fb7185',
  dangerSoft: '#4c0519',
  success: '#6ee7b7',
  warning: '#fbbf24',
  error: '#fb7185',
  white: '#ffffff',
};

export const color: Palette = { ...light };

const COPY: Record<string, Record<string, string>> = {
  en: {
    welcome: 'Welcome back',
    signInHint: 'Sign in to continue to your workspace.',
    signIn: 'Sign in',
    signingIn: 'Signing in...',
    register: 'Create account',
    creating: 'Creating account...',
    forgot: 'Forgot password',
    sendReset: 'Send reset link',
    sso: 'Continue with SSO',
    chooseWorkspace: 'Choose a workspace',
    home: 'Home',
    calendar: 'Calendar',
    compose: 'Compose',
    inbox: 'Inbox',
    more: 'More',
    morning: 'Good morning',
    afternoon: 'Good afternoon',
    evening: 'Good evening',
  },
  es: {
    welcome: 'Bienvenido de nuevo',
    signInHint: 'Inicia sesión para continuar a tu espacio.',
    signIn: 'Entrar',
    signingIn: 'Entrando...',
    register: 'Crear cuenta',
    creating: 'Creando cuenta...',
    forgot: 'Olvidé la contraseña',
    sendReset: 'Enviar enlace',
    sso: 'Continuar con SSO',
    chooseWorkspace: 'Elige un espacio',
    home: 'Inicio',
    calendar: 'Calendario',
    compose: 'Redactar',
    inbox: 'Bandeja',
    more: 'Más',
    morning: 'Buenos días',
    afternoon: 'Buenas tardes',
    evening: 'Buenas noches',
  },
};

let currentLocale = 'en';

export function t(key: string): string {
  const lang = currentLocale.split('-')[0];
  return COPY[lang]?.[key] || COPY.en[key] || key;
}

export function getLocale(): string {
  return currentLocale;
}

export function applyLocale(locale: string): void {
  currentLocale = locale || 'en';
}

export function applyTheme(theme: string, scheme?: ColorSchemeName | null): void {
  const resolved = theme === 'dark' || (theme === 'system' && (scheme || Appearance.getColorScheme()) === 'dark')
    ? dark
    : light;
  Object.assign(color, resolved);
}

export function BrandMark({ size = 36 }: { size?: number }) {
  const radius = size > 32 ? 12 : 10;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: color.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: color.white, fontWeight: '700', fontSize: size * 0.42 }}>V</Text>
    </View>
  );
}

export function Screen({
  title,
  subtitle,
  eyebrow,
  onBack,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  onBack?: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={[styles.screen, { backgroundColor: color.canvas }]}>
      <View style={styles.header}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={12} style={styles.backHit} accessibilityRole="button" accessibilityLabel="Back">
            <Text style={[styles.back, { color: color.primary }]}>‹ Back</Text>
          </Pressable>
        ) : null}
        {eyebrow ? <Text style={[styles.eyebrow, { color: color.muted }]}>{eyebrow}</Text> : null}
        <Text style={[styles.title, { color: color.ink }]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: color.muted }]}>{subtitle}</Text> : null}
        {actions}
      </View>
      {children}
    </View>
  );
}

export function Empty({ label }: { label: string }) {
  return <Text style={[styles.empty, { color: color.muted }]}>{label}</Text>;
}

export function ErrorText({ message, inset = true }: { message: string | null; inset?: boolean }) {
  if (!message) return null;
  return (
    <View style={[styles.errorBox, !inset && { marginHorizontal: 0 }]}>
      <Text style={styles.error}>{message}</Text>
    </View>
  );
}

export function Loading() {
  return <ActivityIndicator color={color.primary} style={styles.loading} />;
}

export function Card({ children }: { children: React.ReactNode }) {
  return <View style={[styles.card, { backgroundColor: color.card, borderColor: color.line }]}>{children}</View>;
}

export function SectionLabel({ label }: { label: string }) {
  return <Text style={styles.section}>{label}</Text>;
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secure,
  multiline,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secure?: boolean;
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && styles.multiline, { backgroundColor: color.card, borderColor: color.line, color: color.ink }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={color.faint}
        secureTextEntry={secure}
        autoCapitalize="none"
        autoCorrect={false}
        multiline={multiline}
      />
    </View>
  );
}

export function Button({
  label,
  onPress,
  tone = 'primary',
  disabled,
}: {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.button,
        tone === 'ghost' && styles.ghost,
        tone === 'danger' && styles.danger,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.buttonText, tone === 'ghost' && styles.ghostText]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function KpiCard({
  title,
  value,
  onPress,
  danger,
}: {
  title: string;
  value: number | string;
  onPress?: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={styles.kpi}>
      <View style={{ flex: 1 }}>
        <Text style={styles.kpiTitle}>{title}</Text>
        <Text style={[styles.kpiValue, danger && { color: color.error }]}>{value}</Text>
      </View>
    </Pressable>
  );
}

export function MenuRow({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.menuRow}>
      <Text style={styles.menuLabel}>{label}</Text>
      <Text style={styles.menuChevron}>›</Text>
    </Pressable>
  );
}

export function ListBody({ children }: { children: React.ReactNode }) {
  // Keep fields and buttons reachable above the keyboard; dragging the list dismisses it.
  return (
    <ScrollView
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
    >
      {children}
    </ScrollView>
  );
}

export function TabGlyph({
  name,
  active,
}: {
  name: 'home' | 'calendar' | 'compose' | 'inbox' | 'more';
  active: boolean;
}) {
  const c = active ? color.primary : color.faint;
  if (name === 'home') {
    return (
      <View style={{ width: 22, height: 20, alignItems: 'center', justifyContent: 'flex-end' }}>
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: 9,
            borderRightWidth: 9,
            borderBottomWidth: 8,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderBottomColor: c,
          }}
        />
        <View style={{ width: 14, height: 10, borderWidth: 1.7, borderTopWidth: 0, borderColor: c, marginTop: -1 }} />
      </View>
    );
  }
  if (name === 'calendar') {
    return (
      <View style={{ width: 18, height: 18, borderWidth: 1.7, borderColor: c, borderRadius: 4, overflow: 'hidden' }}>
        <View style={{ height: 4, backgroundColor: c, marginTop: 3 }} />
      </View>
    );
  }
  if (name === 'compose') {
    return (
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 6,
          backgroundColor: active ? color.primary : 'transparent',
          borderWidth: 1.7,
          borderColor: c,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: active ? color.white : c, fontSize: 14, fontWeight: '700', marginTop: -1 }}>+</Text>
      </View>
    );
  }
  if (name === 'inbox') {
    return <View style={{ width: 20, height: 14, borderWidth: 1.7, borderColor: c, borderRadius: 3 }} />;
  }
  return (
    <View style={{ flexDirection: 'row', gap: 3, height: 16, alignItems: 'center' }}>
      {[0, 1, 2].map((dot) => (
        <View key={dot} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: c }} />
      ))}
    </View>
  );
}

/**
 * Styles read palette colors, so they are rebuilt whenever the theme changes. A plain
 * module-level StyleSheet froze the light palette at startup, which broke dark mode.
 */
function buildStyles() {
  return StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.canvas },
  header: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12 },
  backHit: { marginBottom: 8 },
  back: { color: color.primary, fontWeight: '600', fontSize: 14 },
  eyebrow: { fontSize: 13, fontWeight: '600', color: color.muted, marginBottom: 2 },
  title: { fontSize: 26, fontWeight: '600', color: color.ink, letterSpacing: -0.5 },
  subtitle: { marginTop: 4, color: color.muted, fontSize: 13, lineHeight: 18 },
  empty: { color: color.muted, paddingVertical: 8, fontSize: 14 },
  errorBox: {
    marginHorizontal: 20,
    marginBottom: 8,
    backgroundColor: color.dangerSoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  error: { color: color.error, fontSize: 13, fontWeight: '600' },
  loading: { marginTop: 24 },
  card: {
    backgroundColor: color.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: color.line,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#1c1917',
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 1 },
  },
  section: {
    fontSize: 11,
    fontWeight: '700',
    color: color.faint,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 8,
    marginBottom: 8,
  },
  field: { marginBottom: 12 },
  label: { fontSize: 12, fontWeight: '700', color: color.ink, marginBottom: 6 },
  input: {
    backgroundColor: color.card,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: color.ink,
    fontSize: 15,
  },
  multiline: { minHeight: 120, textAlignVertical: 'top' },
  button: {
    backgroundColor: color.primary,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  ghost: { backgroundColor: color.card, borderWidth: 1, borderColor: color.line },
  danger: { backgroundColor: color.danger },
  disabled: { opacity: 0.5 },
  buttonText: { color: color.white, fontWeight: '600', fontSize: 14 },
  ghostText: { color: color.ink },
  list: { paddingHorizontal: 20, paddingBottom: 36 },
  chip: {
    backgroundColor: color.card,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: { backgroundColor: color.primary, borderColor: color.primary },
  chipText: { color: color.ink, fontWeight: '600', fontSize: 13 },
  chipTextActive: { color: color.white },
  kpi: {
    backgroundColor: color.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: color.line,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 78,
    shadowColor: '#1c1917',
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 1 },
  },
  kpiTitle: { fontSize: 11, fontWeight: '700', color: color.faint, letterSpacing: 0.6, textTransform: 'uppercase' },
  kpiValue: { fontSize: 22, fontWeight: '600', color: color.ink, letterSpacing: -0.4, marginTop: 4 },
  kpiIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: color.primarySoft,
    borderWidth: 1,
    borderColor: '#e0e7ff',
  },
  kpiIconDanger: { backgroundColor: color.dangerSoft, borderColor: '#fecdd3' },
  menuRow: {
    backgroundColor: color.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: color.line,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  menuLabel: { fontSize: 15, fontWeight: '600', color: color.ink },
  menuChevron: { fontSize: 20, color: color.faint, marginTop: -2 },
});
}

let stylesFor: Palette | null = null;
let stylesCache: ReturnType<typeof buildStyles> | null = null;
const styles = new Proxy({} as ReturnType<typeof buildStyles>, {
  get(_target, key: string) {
    if (!stylesCache || stylesFor?.canvas !== color.canvas || stylesFor?.ink !== color.ink) {
      stylesCache = buildStyles();
      stylesFor = { ...color };
    }
    return stylesCache[key as keyof typeof stylesCache];
  },
});
