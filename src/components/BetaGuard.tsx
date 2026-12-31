import { useEffect } from 'react';
import { useRouter } from 'next/router';

interface BetaGuardProps {
  children: React.ReactNode;
}

export default function BetaGuard({ children }: BetaGuardProps) {
  const router = useRouter();

  useEffect(() => {
    if (process.env.NODE_ENV === 'development'
      || router.pathname === '/beta-access'
      || router.pathname.startsWith('/kingdom')
      || router.pathname === '/admin-login'
      || router.pathname === '/admin-forgot-password') return;

    let active = true;
    fetch('/api/auth/beta-status', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Beta status returned ${response.status}`);
        const status = await response.json();
        if (active && status.betaModeEnabled && !status.authorized) {
          await router.replace('/beta-access');
        }
      })
      .catch((error) => {
        console.error('Failed to verify beta access state:', error);
      });

    return () => { active = false; };
  }, [router.pathname, router]);

  return <>{children}</>;
}
