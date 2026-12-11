'use client';

import { useState } from 'react';

interface BadgeProps {
  label: string;
  variant?: 'beginner' | 'intermediate' | 'advanced' | 'senior' | 'architect' | 'success' | 'warning' | 'error' | 'info';
  size?: 'small' | 'medium' | 'large';
  icon?: React.ReactNode;
}

const variantStyles: Record<string, string> = {
  beginner: 'bg-green-500/10 text-green-400 border border-green-500/20',
  intermediate: 'text-yellow-400 bg-yellow-500/10 border border-yellow-500/20',
  advanced: 'text-red-400 bg-red-500/10 border border-red-500/20',
  senior: 'text-purple-400 bg-purple-500/10 border border-purple-500/20',
  architect: 'text-pink-400 bg-purple-500/10 border border-purple-500/20',
  success: 'text-green-400 bg-green-500/10 border border-green-500/20',
  warning: 'text-yellow-400 bg-yellow-500/10 border border-yellow-500/20',
  error: 'text-red-400 bg-red-500/10 border border-red-500/20',
  info: 'text-blue-400 bg-blue-500/10 border border-blue-500/20',
};

const sizeStyles: Record<string, string> = {
  small: 'text-xs px-2 py-0.5',
  medium: 'text-xs font-medium px-3 py-1',
  large: 'text-sm font-medium px-4 py-2',
};

export function Badge({
  label,
  variant = 'beginner',
  size = 'medium',
  icon,
}: BadgeProps) {
  const variantColor = variantStyles[variant] || variantStyles.beginner;
  const sizeStyle = sizeStyles[size] || sizeStyles.medium;

  return (
    <span
      className={`flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold ${variantColors[variant] || variantStyles.beginner}`}
    >
      {icon && <span className="w-3 h-3 flex items-center justify-center text-xs">{icon}</span>}
      {label}
    </span>
  );
}

