import type { AppProps } from 'next/app';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import '@/styles/globals.css';
import '@/styles/display-name-fonts.css';

export default function KingdomApp({ Component, pageProps }: AppProps) {
  const getLayout = (Component as typeof Component & {
    getLayout?: (page: React.ReactNode) => React.ReactNode;
  }).getLayout || ((page: React.ReactNode) => page);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <ToastProvider>
          {getLayout(<Component {...pageProps} />)}
        </ToastProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
