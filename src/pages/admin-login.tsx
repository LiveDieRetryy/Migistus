import { useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { activityTracker } from "@/utils/activityTracker";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";

export default function AdminLoginPage() {
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [challengeId, setChallengeId] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const router = useRouter();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Track admin login attempt
    activityTracker.trackAdminAction("admin_login_attempt", {
      username: form.username,
      timestamp: new Date().toISOString(),
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : null,
      ip: "client-side", // Server would track actual IP
    });

    const res = await fetch("/api/auth/admin-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(challengeId
        ? { challengeId, mfaCode }
        : form),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.mfaRequired) {
        setChallengeId(data.challengeId);
        setMaskedEmail(data.maskedEmail);
        return;
      }
      if (data.developmentBypass) {
        console.warn('Prelaunch beta-mode Admin login enabled');
      }
      // Track successful admin login
      activityTracker.trackAdminAction("admin_login_success", {
        username: form.username,
        redirectTo: "/kingdom",
      });

      window.location.href = "/kingdom";
    } else {
      const data = await res.json();
      setError(data.error || "Login failed");

      // Track failed admin login
      activityTracker.trackAdminAction("admin_login_failed", {
        username: form.username,
        error: data.error || "Login failed",
      });
    }
  };

  return (
    <>
      <Head>
        <title>Admin Sign In - MIGISTUS</title>
      </Head>
      <div className="min-h-screen flex items-center justify-center bg-black text-white">
        <form
          autoComplete="on"
          onSubmit={handleSubmit}
          className="bg-zinc-900 border border-yellow-400/20 rounded-xl p-8 w-full max-w-md shadow-lg"
        >
          <h1 className="text-3xl font-bold text-yellow-400 mb-6 text-center">
            Admin Sign In
          </h1>
          {error && <div className="text-red-400 mb-4">{error}</div>}
          {challengeId ? (
            <>
              <p className="mb-4 text-sm text-zinc-300">A verification code was sent to {maskedEmail}.</p>
              <label className="block mb-1">6-digit verification code</label>
              <input
                value={mfaCode}
                onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                maxLength={6}
                required
                className="w-full px-3 py-4 mb-5 rounded bg-zinc-800 border border-zinc-700 text-center text-2xl tracking-[.4em] text-white"
              />
            </>
          ) : (
          <>
            <div className="mb-4">
              <label className="block mb-1">Username or Email</label>
              <input
                name="username"
                type="text"
                value={form.username}
                onChange={handleChange}
                required
                autoComplete="username"
                className="w-full px-3 py-2 rounded bg-zinc-800 border border-zinc-700 text-white"
              />
            </div>
          </>
          )}
          {!challengeId && (
          <div className="mb-6">
            <label className="block mb-1">Password</label>
            <div className="relative">
              <input
                name="password"
                autoComplete="current-password"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={handleChange}
                required
                className="w-full px-3 py-2 pr-10 rounded bg-zinc-800 border border-zinc-700 text-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            <Link href="/admin-forgot-password" className="mt-2 block text-right text-sm text-yellow-400 hover:text-yellow-300">Forgot password?</Link>
          </div>
          )}
          <button
            type="submit"
            className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-bold py-2 rounded transition"
          >
            {challengeId ? 'Verify & Sign In' : 'Sign In'}
          </button>
        </form>
      </div>
    </>
  );
}
