import * as React from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './auth';
import { Button, Field, Input, errorMessage } from './ui';

/** Email and password, then an authenticator code. First sign-in sets the authenticator up. */
export function LoginPage({ consoleName }: { consoleName: string }) {
  const { login, staff, ready } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from || '/';
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [code, setCode] = React.useState('');
  const [step, setStep] = React.useState<'password' | 'totp' | 'enroll'>('password');
  const [enrollment, setEnrollment] = React.useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  if (ready && staff) return <Navigate to={from} replace />;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await login(email, password, step === 'password' ? undefined : code);
      if (result.step === 'done') navigate(from, { replace: true });
      else if (result.step === 'enroll') {
        setEnrollment({ secret: result.secret, otpauthUrl: result.otpauthUrl });
        setStep('enroll');
      } else setStep('totp');
    } catch (err) {
      setError(errorMessage(err));
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-2xl border border-line bg-card p-7 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">Voxera staff</p>
          <h1 className="mt-1 text-xl font-semibold text-ink">Sign in to the {consoleName}</h1>
        </div>

        {step === 'password' && (
          <>
            <Field label="Work email">
              <Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Password">
              <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
          </>
        )}

        {step === 'enroll' && enrollment && (
          <div className="space-y-3 rounded-xl bg-indigo-50 p-4 text-sm text-indigo-950">
            <p className="font-semibold">Set up two-step sign-in</p>
            <p>Add this key to your authenticator app (1Password, Google Authenticator, Authy), then enter the 6-digit code it shows.</p>
            <code className="block select-all break-all rounded-lg bg-white px-3 py-2 font-mono text-xs">{enrollment.secret}</code>
            <a className="block text-xs font-semibold text-indigo-700 underline" href={enrollment.otpauthUrl}>
              Open in authenticator app
            </a>
          </div>
        )}

        {step !== 'password' && (
          <Field label="6-digit code" hint={step === 'totp' ? 'From your authenticator app.' : undefined}>
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
          </Field>
        )}

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <Button tone="primary" type="submit" disabled={busy} className="w-full">
          {busy ? 'Signing in…' : step === 'password' ? 'Continue' : 'Verify and sign in'}
        </Button>
        {step !== 'password' && (
          <button type="button" className="w-full text-xs text-slate-500 hover:text-ink" onClick={() => { setStep('password'); setCode(''); setError(null); }}>
            Use a different account
          </button>
        )}
      </form>
    </div>
  );
}
