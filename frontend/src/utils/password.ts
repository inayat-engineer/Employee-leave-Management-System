import { z } from 'zod';

// Mirrors the backend policy in app/core/security.py::password_policy_error.
export const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .refine((v) => new TextEncoder().encode(v).length <= 72, 'Password must be at most 72 bytes')
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Use at least one letter and one number');
