import { FormEvent, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { parseApiResponse } from '@/lib/apiResponse';

export default function AdminForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, accountType: 'admin' }),
      });
      await parseApiResponse(response);
      setSubmitted(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head><title>Admin Password Reset - MIGISTUS</title></Head>
      <main className="flex min-h-screen items-center justify-center bg-black px-4 text-white">
        <div className="w-full max-w-md rounded-xl border border-yellow-400/20 bg-zinc-900 p-8 shadow-lg">
          <h1 className="text-center text-3xl font-bold text-yellow-400">Reset Admin Password</h1>
          {submitted ? (
            <>
              <p className="mt-5 text-center text-zinc-300">
                If that email belongs to an admin account, a secure reset link has been sent.
              </p>
              <Link href="/admin-login" className="mt-6 block rounded-lg bg-yellow-500 px-4 py-3 text-center font-bold text-black">Back to Admin Sign In</Link>
            </>
          ) : (
            <form onSubmit={submit} className="mt-6">
              <p className="mb-5 text-sm text-zinc-400">
                Enter the email associated with your Kingdom account. Resetting the password also signs out all existing admin sessions.
              </p>
              <label className="mb-2 block text-sm text-zinc-300">Admin email</label>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoComplete="username email"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-3 text-white outline-none focus:border-yellow-400"
              />
              <button disabled={loading} className="mt-5 w-full rounded-lg bg-yellow-500 py-3 font-bold text-black hover:bg-yellow-400 disabled:opacity-50">
                {loading ? 'Sending...' : 'Send Secure Reset Link'}
              </button>
              <Link href="/admin-login" className="mt-4 block text-center text-sm text-zinc-400 hover:text-yellow-300">Back to Admin Sign In</Link>
            </form>
          )}
        </div>
      </main>
    </>
  );
}
