import { Suspense } from 'react';
import LearningHubClient from './LearningHubClient';

export default function LearningHubPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-navy-900 text-gray-400">
          Loading Learning Hub…
        </div>
      }
    >
      <LearningHubClient />
    </Suspense>
  );
}
