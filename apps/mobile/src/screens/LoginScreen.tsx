import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { apiClient } from '../services/api';

export const LoginScreen: React.FC<{ onLoginSuccess: () => void }> = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Required Fields', 'Please enter your work email and password.');
      return;
    }

    setLoading(true);
    try {
      await apiClient.login(email, password);
      onLoginSuccess();
    } catch (err: any) {
      Alert.alert('Login Failed', err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.logo}>VOXERA</Text>
        <Text style={styles.subtitle}>Enterprise Social Command Center</Text>
      </View>

      <View style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="Work Email"
          placeholderTextColor="#94a3b8"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor="#94a3b8"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TouchableOpacity
          style={[styles.loginBtn, loading && styles.disabledBtn]}
          onPress={handleLogin}
          disabled={loading}
        >
          <Text style={styles.loginBtnText}>{loading ? 'Signing in...' : 'Sign In'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.ssoBtn} onPress={() => Alert.alert('Enterprise SSO', 'Redirecting to SAML / Okta SSO...')}>
          <Text style={styles.ssoBtnText}>Single Sign-On (SAML / OIDC)</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff', justifyContent: 'center', padding: 24 },
  header: { alignItems: 'center', marginBottom: 32 },
  logo: { fontSize: 30, fontWeight: '900', color: '#4f46e5', letterSpacing: 1 },
  subtitle: { fontSize: 13, color: '#64748b', marginTop: 4 },
  form: { width: '100%' },
  input: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 14, fontSize: 14, color: '#0f172a', marginBottom: 12 },
  loginBtn: { backgroundColor: '#4f46e5', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
  disabledBtn: { opacity: 0.6 },
  loginBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  ssoBtn: { marginTop: 14, alignItems: 'center', paddingVertical: 10 },
  ssoBtnText: { color: '#64748b', fontSize: 13, fontWeight: '600' },
});
