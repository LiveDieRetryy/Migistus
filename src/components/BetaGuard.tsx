import { useEffect } from 'react';
import { useRouter } from 'next/router';

interface BetaGuardProps {
  children: React.ReactNode;
}

export default function BetaGuard({ children }: BetaGuardProps) {
  const router = useRouter();

  useEffect(() => {
    // Skip beta guard entirely in development
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
      return;
    }

    // Skip beta check for the beta-access page itself
    if (router.pathname === '/beta-access') {
      return;
    }

    // Check if beta mode is enabled by admin - default to true if not set
    const betaModeValue = localStorage.getItem('betaModeEnabled');
    const betaModeEnabled = betaModeValue === null ? true : betaModeValue === 'true';

    // If beta mode is disabled, allow access
    if (!betaModeEnabled) {
      return;
    }

    // Beta authentication is now server-side only via betaAuth cookie
    // No client-side check needed
  }, [router.pathname, router]);

  return <>{children}</>;
}
