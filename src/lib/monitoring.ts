/**
 * SiliconVerse AI — Monitoring & Error Tracking
 * PostHog analytics + Sentry error tracking
 */

import { Sentry } from '@sentry/nextjs';

// Initialize PostHog (client-side)
export function initPostHog() {
  if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_POSTHOG_KEY) {
    import('posthog-js').then(({ init }) => {
      init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
        api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com',
        autocapture: true,
        capture_pageview: true,
        disable_geolocation: false,
      });
    });
  }
}

/**
 * Track an event in PostHog
 */
export function trackEvent(
  eventName: string,
  properties?: Record<string, unknown>
) {
  if (typeof window !== 'undefined' && (window as any).posthog) {
    (window as any).posthog.capture(eventName, properties);
  }
}

/**
 * Track page view
 */
export function trackPageView(path: string) {
  trackEvent('$pageview', { current_url: path, title: document.title });
}

/**
 * Track user engagement
 */
export function trackUserAction(
  action: string,
  properties: Record<string, unknown> = {}
) {
  trackEvent(`user_${action}`, properties);
}

/**
 * Capture exception to Sentry
 */
export function captureException(error: Error, context?: Record<string, unknown>) {
  if (typeof window !== 'undefined') {
    Sentry.captureException(error, {
      contexts: {
        ...context,
      },
    });
  }
}

/**
 * Capture message to Sentry
 */
export function captureMessage(message: string, level: 'info' | 'warning' | 'error' = 'info') {
  if (typeof window !== 'undefined') {
    Sentry.captureMessage(message, level);
  }
}

/**
 * Set user context for Sentry
 */
export function setUserContext(user: {
  id: string;
  email?: string;
  username?: string;
}) {
  if (typeof window !== 'undefined') {
    Sentry.setUser({
      id: user.id,
      email: user.email,
      username: user.username,
    });
  }
}

/**
 * Clear user context
 */
export function clearUserContext() {
  if (typeof window !== 'undefined') {
    Sentry.setUser(null);
  }
}
