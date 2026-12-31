import Head from 'next/head';
import { useEffect, useState } from 'react';

export default function AdminFirstLoginPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [username, setUsername] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');

  useEffect(() => {
    fetch('/api/auth/status', { cache: 'no-store' })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!data?.authenticated || data.user.passwordResetRequired !== true) return;
        setUsername(data.user.username || '');
        setFirstName(data.user.firstName || '');
        setLastName(data.user.lastName || '');
      })
      .catch((caught) => console.error('Failed to load staff profile:', caught));
  }, []);

  return (
    <>
      <Head><title>Set Staff Password - MIGISTUS Kingdom</title></Head>
      <main className="flex min-h-screen items-center justify-center bg-black px-4 text-white">
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            setError('');
            try {
              const response = await fetch('/api/admin/first-login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  username,
                  firstName,
                  lastName,
                  newPassword: password,
                  confirmPassword,
                }),
              });
              const data = await response.json();
              if (!response.ok) throw new Error(data.error || 'Failed to update password');
              window.location.assign('/admin-login');
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : 'Failed to update password');
            } finally {
              setSaving(false);
            }
          }}
          className="w-full max-w-md rounded-xl border border-yellow-500/30 bg-zinc-900 p-8"
        >
          <h1 className="text-3xl font-bold text-yellow-400">Secure Your Staff Account</h1>
          <p className="mt-3 text-sm text-zinc-400">Replace the temporary password before entering Kingdom. You must sign in again after saving.</p>
          {error && <div className="mt-4 rounded border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</div>}
          <label className="mt-6 block text-sm text-zinc-300">Username</label>
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            className="mt-2 w-full rounded bg-zinc-800 px-3 py-3"
            minLength={3}
            maxLength={40}
            autoComplete="username"
            required
          />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <input value={firstName} onChange={(event) => setFirstName(event.target.value)} placeholder="First name" className="rounded bg-zinc-800 px-3 py-3" autoComplete="given-name" />
            <input value={lastName} onChange={(event) => setLastName(event.target.value)} placeholder="Last name" className="rounded bg-zinc-800 px-3 py-3" autoComplete="family-name" />
          </div>
          <label className="mt-6 block text-sm text-zinc-300">New password</label>
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-2 w-full rounded bg-zinc-800 px-3 py-3"
            minLength={10}
            autoComplete="new-password"
            required
          />
          <label className="mt-4 block text-sm text-zinc-300">Confirm password</label>
          <input
            type={showPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className="mt-2 w-full rounded bg-zinc-800 px-3 py-3"
            minLength={10}
            autoComplete="new-password"
            required
          />
          <label className="mt-4 flex items-center gap-2 text-sm text-zinc-400">
            <input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} />
            Show password
          </label>
          <button disabled={saving} className="mt-6 w-full rounded-lg bg-yellow-500 py-3 font-bold text-black disabled:opacity-50">
            {saving ? 'Saving...' : 'Set Password & Continue'}
          </button>
        </form>
      </main>
    </>
  );
}
