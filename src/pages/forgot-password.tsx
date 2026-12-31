import { FormEvent, useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { parseApiResponse } from '@/lib/apiResponse';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof router.query.email === 'string') setEmail(router.query.email);
  }, [router.query.email]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, accountType: 'member' }),
      });
      await parseApiResponse(response);
      setSubmitted(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head><title>Reset Password - MIGISTUS</title></Head>
      <main className="flex min-h-screen items-center justify-center bg-black px-4 text-white">
        <div className="w-full max-w-md rounded-xl border border-yellow-400/20 bg-zinc-900 p-8">
          <h1 className="text-center text-3xl font-bold text-yellow-400">Reset Your Password</h1>
          {submitted ? (
            <>
              <p className="mt-5 text-center text-zinc-300">If a member account exists for that email, a secure reset link has been sent.</p>
              <Link href="/login" className="mt-6 block rounded-lg bg-yellow-500 px-4 py-3 text-center font-bold text-black">Back to Sign In</Link>
            </>
          ) : (
            <form autoComplete="on" onSubmit={submit} className="mt-6">
              <label className="mb-2 block text-sm text-zinc-300">Email or account email</label>
              <input
                name="email"
                type="email"
                autoComplete="username email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-3 text-white"
              />
              <button disabled={loading} className="mt-5 w-full rounded-lg bg-yellow-500 py-3 font-bold text-black disabled:opacity-50">
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
              <Link href="/login" className="mt-4 block text-center text-sm text-zinc-400 hover:text-yellow-300">Back to Sign In</Link>
            </form>
          )}
        </div>
      </main>
    </>
  );
}
