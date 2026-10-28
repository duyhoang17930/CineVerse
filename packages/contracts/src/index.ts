import { z } from 'zod'

export const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase())
export const passwordSchema = z.string().min(12).max(128)

export const registerSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    displayName: z.string().trim().min(1).max(80).optional(),
  })
  .strict()

export const loginSchema = z
  .object({ email: emailSchema, password: z.string().min(1).max(128) })
  .strict()
export const recoverySchema = z.object({ email: emailSchema }).strict()

export const verifySchema = z
  .object({
    tokenHash: z.string().min(16).max(2048),
    type: z.enum(['signup', 'email', 'recovery']),
  })
  .strict()

export const passwordUpdateSchema = z.object({ password: passwordSchema }).strict()
export const profileUpdateSchema = z
  .object({ displayName: z.string().trim().min(1).max(80) })
  .strict()

export const consentSchema = z
  .object({
    purpose: z.enum(['terms', 'privacy', 'marketing']),
    policyVersion: z.string().trim().min(1).max(80),
    accepted: z.boolean(),
  })
  .strict()
