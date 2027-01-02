import type { AppProps } from 'next/app';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import StaffDashboardLayout from '@/components/StaffDashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/router';
import '@/styles/globals.css';
import '@/styles/display-name-fonts.css';

function KingdomPageShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, loading } = useAuth();
  const isStaffRoute = router.asPath.split('?')[0].startsWith('/staff/');
  if (!loading && isStaffRoute && user?.staffRole && user.staffRole !== 'super_admin') {
    return <StaffDashboardLayout>{children}</StaffDashboardLayout>;
  }
  return <>{children}</>;
}

export default function KingdomApp({ Component, pageProps }: AppProps) {
  const getLayout = (Component as typeof Component & {
    getLayout?: (page: React.ReactNode) => React.ReactNode;
  }).getLayout || ((page: React.ReactNode) => page);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <ToastProvider>
          <KingdomPageShell>
            <a href="#main-content" className="skip-link">Skip to main content</a>
            <div id="main-content" tabIndex={-1}>
              {getLayout(<Component {...pageProps} />)}
            </div>
          </KingdomPageShell>
        </ToastProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
