/**
 * SiliconVerse AI — Performance Monitoring
 * Core Web Vitals tracking and performance monitoring
 */

import { onCLS, onFCP, onLCP, onTTFB, onINTERACTION } from 'web-vitals';

export function reportWebVitals(onPerfEntry: (metric: any) => void) {
  if (onPerfEntry && typeof onPerfEntry === 'function') {
    onCLS(onPerfEntry);
    onFCP(onPerfEntry);
    onLCP(onPerfEntry);
    onTTFB(onPerfEntry);
    onINTERACTION(onPerfEntry);
  }
}

/**
 * Report performance metrics to PostHog
 */
export function reportWebVitalsToPostHog() {
  if (typeof window === 'undefined') return;

  const sendToPostHog = (metric: any) => {
    (window as any).posthog?.capture('web_vital', {
      name: metric.name,
      value: metric.value,
      id: metric.id,
      delta: metric.delta,
      navigationType: metric.navigationType,
    });
  };

  onCLS(sendToPostHog);
  onFCP(sendToPostHog);
  onLCP(sendToPostHog);
  onTTFB(sendToPostHog);
  onINTERACTION(sendToPostHog);
}

/**
 * Measure page load time
 */
export function measurePageLoad() {
  if (typeof window === 'undefined') return;

  window.addEventListener('load', () => {
    const performance = window.performance;
    if (!performance) return;

    const timing = performance.timing;
    const pageLoadTime = timing.loadEventEnd - timing.navigationStart;
    const domContentLoadedTime = timing.domContentLoadedEventEnd - timing.navigationStart;

    (window as any).posthog?.capture('page_load', {
      page_load_time: pageLoadTime,
      dom_content_loaded_time: domContentLoadedTime,
      url: window.location.pathname,
    });
  });
}

/**
 * Memory usage monitoring
 */
export function getMemoryInfo() {
  if (typeof window === 'undefined') return null;

  const performance = window.performance as any;
  if (!performance.memory) return null;

  return {
    usedJSHeapSize: performance.memory.usedJSHeapSize,
    totalJSHeapSize: performance.memory.totalJSHeapSize,
    jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
  };
}

/**
 * Log performance metrics
 */
export function logPerformance() {
  const memory = getMemoryInfo();
  if (memory) {
    console.log('[Performance]', {
      memory: `${(memory.usedJSHeapSize / 1048576).toFixed(2)}MB / ${(memory.totalJSHeapSize / 1048576).toFixed(2)}MB`,
    });
  }
}
