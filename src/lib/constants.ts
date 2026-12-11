/**
 * SiliconVerse AI — Centralized Constants
 * Single source of truth for magic values used across the platform.
 */

export const DIFFICULTY_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number];

export const INTERVIEW_STATUS = ['in_progress', 'completed', 'abandoned'] as const;
export type InterviewStatus = (typeof INTERVIEW_STATUS)[number];

export const INTERVIEW_TYPES = [
  'mcq', 'descriptive', 'voice', 'debugging', 'scenario', 'architecture', 'coding', 'mixed',
] as const;
export type InterviewType = (typeof INTERVIEW_TYPES)[number];

export const SUBSCRIPTION_TIERS = ['free', 'premium', 'enterprise'] as const;
export type SubscriptionTier = (typeof SUBSCRIPTION_TIERS)[number];

export const COMPANY_STYLES = [
  'nvidia', 'intel', 'amd', 'qualcomm', 'synopsys', 'cadence', 'mediatek', 'broadcom', 'apple',
] as const;
export type CompanyStyle = (typeof COMPANY_STYLES)[number];

// Rate limit configurations
export const RATE_LIMIT_WINDOW = '60 s';
export const RATE_LIMIT_AUTH_PAGE = 20;
export const RATE_LIMIT_AUTH_SUBMIT = 5;
export const RATE_LIMIT_INTERVIEW_CREATE = 10;
export const RATE_LIMIT_INTERVIEW_ANSWER = 30;
export const RATE_LIMIT_AI_ASK = 20;

// Pagination defaults
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

// Validation limits
export const MAX_TITLE_LENGTH = 200;
export const MAX_BODY_LENGTH = 5000;
export const MAX_QUESTIONS_PER_INTERVIEW = 50;
export const MIN_QUESTIONS_PER_INTERVIEW = 1;
export const MAX_AUDIO_DURATION_MS = 5 * 60 * 1000; // 5 minutes
export const REQUEST_TIMEOUT_MS = 30000;

// Voice recording
export const MAX_AUDIO_DURATION_SECONDS = 300;

// HTTP status code helpers (semantic names)
export const HTTP_OK = 200;
export const HTTP_CREATED = 201;
export const HTTP_BAD_REQUEST = 400;
export const HTTP_UNAUTHORIZED = 401;
export const HTTP_FORBIDDEN = 403;
export const HTTP_NOT_FOUND = 404;
export const HTTP_TOO_MANY_REQUESTS = 429;
export const HTTP_INTERNAL_SERVER_ERROR = 500;

// Error codes
export const ERR_UNAUTHORIZED = 'UNAUTHORIZED';
export const ERR_FORBIDDEN = 'FORBIDDEN';
export const ERR_NOT_FOUND = 'NOT_FOUND';
export const ERR_VALIDATION = 'VALIDATION_ERROR';
export const ERR_RATE_LIMITED = 'RATE_LIMITED';
export const ERR_AI_ERROR = 'AI_ERROR';
export const ERR_STT_ERROR = 'STT_ERROR';
export const ERR_INTERNAL = 'INTERNAL_ERROR';
