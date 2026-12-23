import { z } from 'zod'

// The same rules and messages as the backend, so users see mistakes before sending.

const email = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .max(254, 'Email must be at most 254 characters')
  .pipe(z.email('Enter a valid email address'))

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required'),
  password: z.string().min(1, 'Password is required'),
})

export const forgotPasswordSchema = z.object({ email })

const newPassword = z
  .string()
  .refine((value) => value.trim() !== '', { message: 'Password is required', abort: true })
  .min(8, 'Password must be at least 8 characters')
  // BCrypt counts bytes, and some characters use more than one.
  .refine((value) => new TextEncoder().encode(value).length <= 72, 'Password is too long')

export const newUserSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name must be at most 100 characters'),
  email,
  role: z.enum(['USER', 'ADMIN']),
  password: newPassword,
})

const passwordsMatch = (form: { newPassword: string; confirmPassword: string }) =>
  form.newPassword === form.confirmPassword

const mismatch = {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
  when: () => true, // Also check while other fields are still invalid
}

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword,
    confirmPassword: z.string(),
  })
  .refine(passwordsMatch, mismatch)

export const resetPasswordSchema = z
  .object({ newPassword, confirmPassword: z.string() })
  .refine(passwordsMatch, mismatch)
