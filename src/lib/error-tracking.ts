import * as Sentry from '@sentry/nextjs';

/**
 * Initialize Sentry for error tracking and performance monitoring
 * Call this in _app.tsx on app initialization
 */
export function initializeSentry() {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('Sentry DSN not configured');
    }
    return;
  }

  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.NODE_ENV,
    release: process.env.NEXT_PUBLIC_SENTRY_RELEASE,
    ignoreErrors: [
      'Unauthorized',
      'Forbidden',
    ],
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
    integrations: [
      Sentry.replayIntegration({
        maskAllText: true,
        blockAllMedia: true,
      }),
    ],
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
  });
}

/**
 * Capture an error and send to Sentry
 */
export function captureError(error: Error | string, context?: Record<string, any>) {
  if (typeof window === 'undefined') {
    // Server-side error
    console.error('Server Error:', error);
  } else {
    // Client-side error
    if (typeof error === 'string') {
      Sentry.captureMessage(error, 'error');
    } else {
      Sentry.captureException(error);
    }
  }

  if (context) {
    Sentry.setContext('additional', context);
  }
}

/**
 * Set user context for error tracking
 */
export function setSentryUser(userId: number | null, email?: string, username?: string) {
  if (userId) {
    Sentry.setUser({
      id: String(userId),
      email,
      username,
    });
  } else {
    Sentry.setUser(null);
  }
}

/**
 * Add breadcrumb for debugging
 */
export function addBreadcrumb(message: string, category: string = 'default', level: Sentry.SeverityLevel = 'info') {
  Sentry.addBreadcrumb({
    message,
    category,
    level,
  });
}

/**
 * API error wrapper for server-side error handling
 */
export function handleApiError(error: any, context?: Record<string, any>) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errorStack = error instanceof Error ? error.stack : undefined;

  // Log to console
  console.error('API Error:', errorMessage, errorStack);

  // Send to Sentry
  if (error instanceof Error) {
    Sentry.captureException(error, { extra: context });
  } else {
    Sentry.captureMessage(errorMessage, {
      level: 'error',
      extra: context,
    });
  }

  return {
    error: errorMessage,
    ...(process.env.NODE_ENV === 'development' && { stack: errorStack }),
  };
}

/**
 * Setup global error handlers for unhandled rejections and errors
 */
export function setupGlobalErrorHandlers() {
  if (typeof window === 'undefined') {
    return; // Only for client-side
  }

  window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
    captureError(event.reason, { type: 'unhandledRejection' });
  });

  window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);
    captureError(event.error, { type: 'globalError' });
  });
}
