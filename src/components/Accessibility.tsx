'use client';

import { useEffect } from 'react';

/**
 * SiliconVerse AI — Accessibility Utilities
 * Ensures WCAG 2.1 AA compliance
 */

// Focus trap for modals
export function useFocusTrap(element: HTMLElement | null, active: boolean) {
  useEffect(() => {
    if (!element || !active) return;

    const focusableElements = element.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0] as HTMLElement;
    const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement.focus();
        }
      } else {
        if (document.activeElement === lastElement || document.activeElement === document.body) {
          e.preventDefault();
          firstElement.focus();
        }
      }
    };

    element.addEventListener('keydown', handleKeyDown);
    firstElement.focus();

    return () => {
      element.removeEventListener('keydown', handleKeyDown);
    };
  }, [element, active]);
}

// Skip to content link
export function SkipToContent() {
  return (
    <a
      href="#main-content"
      className="absolute -top-40 left-0 bg-blue-500 text-white px-4 py-2 z-50 transition-transform duration-200"
      className="sr-only focus:not-sr-only focus:top-4"
    >
      Skip to main content
    </a>
  );
}

// Announce changes to screen readers
export function useAnnouncer() {
  const announcerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!announcerRef.current) {
      const div = document.createElement('div');
      div.setAttribute('aria-live', 'polite');
      div.setAttribute('aria-atomic', 'true');
      div.className = 'sr-only absolute -top-100';
      document.body.appendChild(div);
      announcerRef.current = div;
    }
  }, []);

  return (message: string) => {
    if (announcerRef.current) {
      announcerRef.current.textContent = message;
      setTimeout(() => {
        announcerRef.current!.textContent = '';
      }, 5000);
    }
  };
}

/**
 * Skip to content component for keyboard navigation
 */
export function SkipLink() {
  return (
    <a
      href="#main-content"
      className="absolute -top-44 left-0 z-50 px-4 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-600 transition-transform duration-200 transform -translate-y-full focus:translate-y-0"
    >
      Skip to main content
    </a>
  );
}

/**
 * Skip to main content wrapper
 */
export function MainContent() {
  return (
    <div id="main-content" tabIndex={-1} className="sr-only focus:not-sr-only outline-none" />
  );
}

