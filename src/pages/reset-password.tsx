import { FormEvent, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { parseApiResponse } from '@/lib/apiResponse';

export default function ResetPasswordPage() {
  const router = useRouter();
  const token = typeof router.query.token === 'string' ? router.query.token : '';
  const accountType = typeof router.query.accountType === 'string' ? router.query.accountType : '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword: password }),
      });
      const data = await parseApiResponse(response);
      if (!response.ok) throw new Error(data.error || 'Unable to reset password');
      setSuccess(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to reset password');
    } finally {
      setLoading(false);
    }
  };

  const loginHref = accountType === 'admin' ? '/admin-login' : '/login';

  return (
    <>
      <Head><title>Reset Password - MIGISTUS</title></Head>
      <main className="flex min-h-screen items-center justify-center bg-black px-4 text-white">
        <div className="w-full max-w-md rounded-xl border border-yellow-400/20 bg-zinc-900 p-8">
          <h1 className="text-center text-3xl font-bold text-yellow-400">Create New Password</h1>
          {success ? (
            <>
              <p className="mt-5 text-center text-zinc-300">Your password was reset and all previous sessions were signed out.</p>
              <Link href={loginHref} className="mt-6 block rounded-lg bg-yellow-500 px-4 py-3 text-center font-bold text-black">Return to Sign In</Link>
            </>
          ) : !token ? (
            <p className="mt-5 text-center text-red-300">This reset link is invalid or missing its security token.</p>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              {error && <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</div>}
              <div>
                <label className="mb-2 block text-sm text-zinc-300">New password</label>
                <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={10} maxLength={128} required autoComplete="new-password" className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-3" />
                <p className="mt-1 text-xs text-zinc-500">At least 10 characters, using two or more character types.</p>
              </div>
              <div>
                <label className="mb-2 block text-sm text-zinc-300">Confirm password</label>
                <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={10} maxLength={128} required autoComplete="new-password" className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-3" />
              </div>
              <button disabled={loading} className="w-full rounded-lg bg-yellow-500 py-3 font-bold text-black disabled:opacity-50">
                {loading ? 'Resetting...' : 'Reset Password'}
              </button>
            </form>
          )}
        </div>
      </main>
    </>
  );
}
