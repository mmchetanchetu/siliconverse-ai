import { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function GlassCard({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...props} className={cn('relative rounded-xl border border-white/10 bg-navy-800/50 backdrop-blur-md p-6 shadow-lg', className)}>
      {children}
    </div>
  );
}
