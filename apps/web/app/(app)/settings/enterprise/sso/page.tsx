'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button, Input, Badge } from '@voxera/ui';
import { enterpriseApi } from '@/lib/api/enterprise';
import { notify } from '@/lib/feedback/notify';

export default function EnterpriseSsoWizardPage() {
  const [step, setStep] = useState(1);
  const [providerType, setProviderType] = useState<'saml' | 'oidc'>('saml');
  const [loading, setLoading] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Form State
  const [entityId, setEntityId] = useState('');
  const [ssoUrl, setSsoUrl] = useState('');
  const [certificate, setCertificate] = useState('');
  const [audience, setAudience] = useState('https://api.voxera.io/saml/metadata');

  const [issuer, setIssuer] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');

  const [emailAttr, setEmailAttr] = useState('email');
  const [firstNameAttr, setFirstNameAttr] = useState('firstName');
  const [lastNameAttr, setLastNameAttr] = useState('lastName');

  const [enforceSso, setEnforceSso] = useState(false);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    async function loadConfig() {
      try {
        const cfg = await enterpriseApi.getSsoConfig();
        if (cfg) {
          setProviderType(cfg.providerType);
          setEnabled(cfg.enabled);
          setEnforceSso(cfg.enforceSso);
          if (cfg.saml) {
            setEntityId(cfg.saml.entityId || '');
            setSsoUrl(cfg.saml.ssoUrl || '');
            setAudience(cfg.saml.audience || '');
            setEmailAttr(cfg.saml.attributeMapping?.email || 'email');
            setFirstNameAttr(cfg.saml.attributeMapping?.firstName || 'firstName');
            setLastNameAttr(cfg.saml.attributeMapping?.lastName || 'lastName');
          }
          if (cfg.oidc) {
            setIssuer(cfg.oidc.issuer || '');
            setClientId(cfg.oidc.clientId || '');
          }
        }
      } catch {
        // New configuration
      }
    }
    loadConfig();
  }, []);

  const handleSave = async () => {
    setLoading(true);
    setSavedSuccess(false);
    try {
      const payload: any = {
        providerType,
        enabled,
        enforceSso,
      };

      if (providerType === 'saml') {
        if (!certificate.trim()) {
          throw new Error('Enter the SAML certificate from your identity provider.');
        }
        payload.saml = {
          entityId,
          ssoUrl,
          certificate: certificate.trim(),
          audience,
          attributeMapping: {
            email: emailAttr,
            firstName: firstNameAttr,
            lastName: lastNameAttr,
          },
        };
      } else {
        if (!clientSecret.trim()) {
          throw new Error('Enter the OIDC client secret from your identity provider.');
        }
        payload.oidc = {
          issuer,
          clientId,
          clientSecret: clientSecret.trim(),
          scopes: ['openid', 'profile', 'email'],
        };
      }

      await enterpriseApi.saveSsoConfig(payload);
      setSavedSuccess(true);
    } catch (err: any) {
      notify.error(err.message || 'Failed to save SSO configuration');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <Link href="/settings/enterprise" className="text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
              &larr; Enterprise Hub
            </Link>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2">Single Sign-On (SSO) Wizard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Configure SAML 2.0 or OpenID Connect authentication with encrypted key exchange.
          </p>
        </div>
        <Badge variant={enabled ? 'success' : 'warning'}>{enabled ? 'SSO Active' : 'SSO Inactive'}</Badge>
      </div>

      {savedSuccess && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 rounded-xl text-sm text-emerald-800 dark:text-emerald-300">
          Enterprise SSO configuration saved and encrypted successfully.
        </div>
      )}

      {/* Step Indicators */}
      <div className="grid grid-cols-4 gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
        {[
          { num: 1, label: 'Protocol' },
          { num: 2, label: 'Identity Provider' },
          { num: 3, label: 'Attributes & Security' },
          { num: 4, label: 'Review & Enforce' },
        ].map((s) => (
          <button
            key={s.num}
            type="button"
            onClick={() => setStep(s.num)}
            className={`text-left p-2 rounded-lg transition-colors ${
              step === s.num
                ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 font-medium'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <div className="text-xs uppercase tracking-wider">Step {s.num}</div>
            <div className="text-sm font-semibold">{labelForStep(s.num)}</div>
          </button>
        ))}
      </div>

      {/* Step 1: Protocol Selection */}
      {step === 1 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Choose SSO Protocol</h2>
          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setProviderType('saml')}
              className={`border-2 rounded-xl p-5 text-left transition-all ${
                providerType === 'saml'
                  ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              <div className="font-semibold text-slate-900 dark:text-white">SAML 2.0</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Standard XML-based federation for Okta, Azure Active Directory, and PingFederate.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setProviderType('oidc')}
              className={`border-2 rounded-xl p-5 text-left transition-all ${
                providerType === 'oidc'
                  ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              <div className="font-semibold text-slate-900 dark:text-white">OpenID Connect (OIDC)</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Modern OAuth 2.0 / JSON Web Token (JWT) identity layer with PKCE code challenges.
              </p>
            </button>
          </div>

          <div className="flex justify-end">
            <Button variant="primary" onClick={() => setStep(2)}>Next: IdP Configuration &rarr;</Button>
          </div>
        </div>
      )}

      {/* Step 2: Identity Provider Configuration */}
      {step === 2 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {providerType === 'saml' ? 'SAML 2.0 Settings' : 'OpenID Connect Settings'}
          </h2>

          {providerType === 'saml' ? (
            <div className="space-y-4">
              <Input
                label="Identity Provider Entity ID / Issuer"
                value={entityId}
                onChange={(e) => setEntityId(e.target.value)}
                placeholder="http://www.okta.com/exk12345678"
                fullWidth
              />
              <Input
                label="Single Sign-On (SSO) URL"
                value={ssoUrl}
                onChange={(e) => setSsoUrl(e.target.value)}
                placeholder="https://company.okta.com/app/voxera/exk123/sso/saml"
                fullWidth
              />
              <Input
                label="Audience URI / SP Entity ID"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                placeholder="https://api.voxera.io/saml/metadata"
                fullWidth
              />
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  X.509 Certificate (PEM Format)
                </label>
                <textarea
                  value={certificate}
                  onChange={(e) => setCertificate(e.target.value)}
                  placeholder="-----BEGIN CERTIFICATE-----&#10;MIIDpDCCAoygAwIBAgIGAYz...&#10;-----END CERTIFICATE-----"
                  rows={4}
                  className="w-full text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-slate-900 dark:text-white"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <Input
                label="OIDC Issuer URL"
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                placeholder="https://auth.company.com/realms/production"
                fullWidth
              />
              <Input
                label="Client ID"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="voxera-enterprise-client"
                fullWidth
              />
              <Input
                label="Client Secret (Encrypted at rest)"
                type="password"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                placeholder="••••••••••••••••••••"
                fullWidth
              />
            </div>
          )}

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(1)}>&larr; Back</Button>
            <Button variant="primary" onClick={() => setStep(3)}>Next: Attribute Mapping &rarr;</Button>
          </div>
        </div>
      )}

      {/* Step 3: Attributes & Mapping */}
      {step === 3 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Attribute Mapping</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Map SAML assertions or OIDC token claims to Voxera user profile fields for Just-In-Time (JIT) provisioning.
          </p>

          <div className="grid grid-cols-3 gap-4">
            <Input
              label="Email Claim"
              value={emailAttr}
              onChange={(e) => setEmailAttr(e.target.value)}
              placeholder="email"
              fullWidth
            />
            <Input
              label="First Name Claim"
              value={firstNameAttr}
              onChange={(e) => setFirstNameAttr(e.target.value)}
              placeholder="firstName"
              fullWidth
            />
            <Input
              label="Last Name Claim"
              value={lastNameAttr}
              onChange={(e) => setLastNameAttr(e.target.value)}
              placeholder="lastName"
              fullWidth
            />
          </div>

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(2)}>&larr; Back</Button>
            <Button variant="primary" onClick={() => setStep(4)}>Next: Review & Enforce &rarr;</Button>
          </div>
        </div>
      )}

      {/* Step 4: Review & Enforce */}
      {step === 4 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Review & Security Enforcement</h2>

          <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Protocol:</span>
              <span className="font-semibold text-slate-900 dark:text-white uppercase">{providerType}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Endpoint / Issuer:</span>
              <span className="font-mono text-xs text-slate-900 dark:text-white">{ssoUrl || issuer || 'Not set'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Encryption Status:</span>
              <Badge variant="success">AES-256-GCM Active</Badge>
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={enforceSso}
                onChange={(e) => setEnforceSso(e.target.checked)}
                className="mt-1 rounded text-indigo-600 focus:ring-indigo-500"
              />
              <div>
                <div className="font-semibold text-slate-900 dark:text-white text-sm">
                  Enforce Mandatory SSO
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Disables standard password login for all users with verified company email domains.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="mt-1 rounded text-indigo-600 focus:ring-indigo-500"
              />
              <div>
                <div className="font-semibold text-slate-900 dark:text-white text-sm">
                  Enable SSO Configuration
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Allows users to authenticate using the enterprise Identity Provider.
                </div>
              </div>
            </label>
          </div>

          <div className="flex justify-between pt-4">
            <Button variant="outline" onClick={() => setStep(3)}>&larr; Back</Button>
            <Button variant="primary" onClick={handleSave} isLoading={loading}>
              Save & Activate SSO
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function labelForStep(num: number): string {
  switch (num) {
    case 1: return 'Protocol';
    case 2: return 'Identity Provider';
    case 3: return 'Attributes & Security';
    case 4: return 'Review & Enforce';
    default: return '';
  }
}
