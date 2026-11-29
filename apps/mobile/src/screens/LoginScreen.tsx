import React, { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, SafeAreaView, ScrollView, StatusBar, Text, View } from 'react-native';
import { startSsoSignIn } from '../services/ssoHandoff';
import { useSession } from '../session';
import { BrandMark, Button, Card, ErrorText, Field, color, t } from '../ui';

type Mode = 'login' | 'register' | 'forgot';

export function LoginScreen() {
  const { signIn, register, forgotPassword, choices, chooseWorkspace, error: sessionError } = useSession();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [ssoOpen, setSsoOpen] = useState(false);

  const submit = async () => {
    if (!email.trim()) {
      setError(t('auth.emailNeeded'));
      return;
    }
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'forgot') {
        await forgotPassword(email);
        setNotice(t('auth.resetSent'));
        return;
      }
      if (!password) {
        setError(t('auth.passwordNeeded'));
        return;
      }
      if (mode === 'register') {
        if (!firstName.trim() || !lastName.trim()) {
          setError(t('auth.nameNeeded'));
          return;
        }
        await register({ email: email.trim(), password, firstName: firstName.trim(), lastName: lastName.trim() });
        return;
      }
      await signIn(email, password);
    } catch (err: any) {
      setError(err?.message || t('common.requestFailed'));
    } finally {
      setLoading(false);
    }
  };

  if (choices.length > 0) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: color.canvas }}>
        <StatusBar barStyle={color.canvas === '#1c1917' ? 'light-content' : 'dark-content'} />
        <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 32 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 28 }}>
            <BrandMark />
            <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink, letterSpacing: -0.3 }}>Voxera</Text>
          </View>
          <Text style={{ fontSize: 24, fontWeight: '600', color: color.ink, letterSpacing: -0.4 }}>{t('auth.chooseWorkspace')}</Text>
          <Text style={{ marginTop: 6, marginBottom: 20, color: color.muted, fontSize: 14 }}>{t('auth.deskOpens')}</Text>
          <ErrorText message={sessionError} inset={false} />
          {choices.map((choice) => (
            <Pressable key={`${choice.orgId}-${choice.workspaceId}`} onPress={() => chooseWorkspace(choice)}>
              <Card>
                <Text style={{ fontWeight: '700', color: color.ink, fontSize: 16 }}>{choice.workspaceName}</Text>
                <Text style={{ color: color.muted, marginTop: 4, fontSize: 13 }}>{choice.orgName}</Text>
              </Card>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.canvas }}>
      <StatusBar barStyle={color.canvas === '#1c1917' ? 'light-content' : 'dark-content'} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 32 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 32 }}>
            <BrandMark />
            <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink, letterSpacing: -0.3 }}>Voxera</Text>
          </View>
          <Text style={{ fontSize: 26, fontWeight: '600', color: color.ink, letterSpacing: -0.5 }}>
            {mode === 'register' ? t('auth.register') : mode === 'forgot' ? t('auth.forgot') : t('auth.welcome')}
          </Text>
          <Text style={{ marginTop: 6, marginBottom: 24, color: color.muted, fontSize: 14 }}>
            {mode === 'login' ? t('auth.signInHint') : mode === 'register' ? t('auth.passwordRule') : t('auth.resetHint')}
          </Text>
          <ErrorText message={error || sessionError} inset={false} />
          {notice ? <Text style={{ color: color.success, marginBottom: 12 }}>{notice}</Text> : null}
          <Card>
            {mode === 'register' ? (
              <>
                <Field label={t('auth.firstName')} value={firstName} onChangeText={setFirstName} />
                <Field label={t('auth.lastName')} value={lastName} onChangeText={setLastName} />
              </>
            ) : null}
            <Field label={t('auth.email')} value={email} onChangeText={setEmail} placeholder="you@company.com" />
            {mode !== 'forgot' ? <Field label={t('auth.password')} value={password} onChangeText={setPassword} placeholder="••••••••" secure /> : null}
            <Button
              label={loading ? (mode === 'register' ? t('auth.creating') : mode === 'forgot' ? t('auth.sendReset') : t('auth.signingIn')) : mode === 'register' ? t('auth.register') : mode === 'forgot' ? t('auth.sendReset') : t('auth.signIn')}
              onPress={submit}
              disabled={loading}
            />
          </Card>
          {mode === 'login' ? (
            <>
              {ssoOpen ? (
                <Card>
                  <Field label={t('auth.orgSlug')} value={orgSlug} onChangeText={setOrgSlug} placeholder="acme" />
                  <Button
                    label={t('auth.sso')}
                    tone="ghost"
                    onPress={async () => {
                      const slug = orgSlug.trim();
                      if (!slug) {
                        setError(t('auth.orgSlugNeeded'));
                        return;
                      }
                      try {
                        setError(null);
                        await Linking.openURL(await startSsoSignIn(slug));
                      } catch (err: any) {
                        setError(err?.message || t('auth.ssoStartFailed'));
                      }
                    }}
                  />
                </Card>
              ) : (
                <Button label={t('auth.sso')} tone="ghost" onPress={() => setSsoOpen(true)} />
              )}
              <Button label={t('auth.register')} tone="ghost" onPress={() => setMode('register')} />
              <Button label={t('auth.forgot')} tone="ghost" onPress={() => setMode('forgot')} />
            </>
          ) : (
            <Button label={t('auth.signIn')} tone="ghost" onPress={() => setMode('login')} />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
