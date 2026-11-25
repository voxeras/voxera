import React, { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, SafeAreaView, ScrollView, StatusBar, Text, View } from 'react-native';
import { getApiBase } from '../services/api';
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
      setError('Enter your work email.');
      return;
    }
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'forgot') {
        await forgotPassword(email);
        setNotice('If that account exists, a reset link was sent.');
        return;
      }
      if (!password) {
        setError('Enter a password.');
        return;
      }
      if (mode === 'register') {
        if (!firstName.trim() || !lastName.trim()) {
          setError('Enter your first and last name.');
          return;
        }
        await register({ email: email.trim(), password, firstName: firstName.trim(), lastName: lastName.trim() });
        return;
      }
      await signIn(email, password);
    } catch (err: any) {
      setError(err?.message || 'That request failed.');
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
          <Text style={{ fontSize: 24, fontWeight: '600', color: color.ink, letterSpacing: -0.4 }}>{t('chooseWorkspace')}</Text>
          <Text style={{ marginTop: 6, marginBottom: 20, color: color.muted, fontSize: 14 }}>The desk opens in the workspace you pick.</Text>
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
            {mode === 'register' ? t('register') : mode === 'forgot' ? t('forgot') : t('welcome')}
          </Text>
          <Text style={{ marginTop: 6, marginBottom: 24, color: color.muted, fontSize: 14 }}>
            {mode === 'login' ? t('signInHint') : mode === 'register' ? 'Use a password with upper, lower, and a number.' : 'We only send a link if that email exists.'}
          </Text>
          <ErrorText message={error || sessionError} inset={false} />
          {notice ? <Text style={{ color: color.success, marginBottom: 12 }}>{notice}</Text> : null}
          <Card>
            {mode === 'register' ? (
              <>
                <Field label="First name" value={firstName} onChangeText={setFirstName} />
                <Field label="Last name" value={lastName} onChangeText={setLastName} />
              </>
            ) : null}
            <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@company.com" />
            {mode !== 'forgot' ? <Field label="Password" value={password} onChangeText={setPassword} placeholder="••••••••" secure /> : null}
            <Button
              label={loading ? (mode === 'register' ? t('creating') : mode === 'forgot' ? t('sendReset') : t('signingIn')) : mode === 'register' ? t('register') : mode === 'forgot' ? t('sendReset') : t('signIn')}
              onPress={submit}
              disabled={loading}
            />
          </Card>
          {mode === 'login' ? (
            <>
              {ssoOpen ? (
                <Card>
                  <Field label="Organization slug" value={orgSlug} onChangeText={setOrgSlug} placeholder="acme" />
                  <Button
                    label={t('sso')}
                    tone="ghost"
                    onPress={() => {
                      const slug = orgSlug.trim();
                      if (!slug) {
                        setError('Enter the organization slug for SSO.');
                        return;
                      }
                      const base = getApiBase();
                      if (!base) {
                        setError('Set the API origin in Settings before SSO.');
                        return;
                      }
                      Linking.openURL(`${base}/api/v1/enterprise/sso/login/${encodeURIComponent(slug)}?appReturn=1`);
                    }}
                  />
                </Card>
              ) : (
                <Button label={t('sso')} tone="ghost" onPress={() => setSsoOpen(true)} />
              )}
              <Button label={t('register')} tone="ghost" onPress={() => setMode('register')} />
              <Button label={t('forgot')} tone="ghost" onPress={() => setMode('forgot')} />
            </>
          ) : (
            <Button label={t('signIn')} tone="ghost" onPress={() => setMode('login')} />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
