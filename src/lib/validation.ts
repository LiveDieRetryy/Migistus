import { z } from 'zod';
import { MIN_PASSWORD_LENGTH } from '@/lib/passwords';

/**
 * Zod validation schemas for common forms
 * Centralized validation for type safety
 */

// Authentication schemas
export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password required').max(128, 'Password is too long'),
});

export const registerSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters').max(20, 'Username must be under 20 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`),
  firstName: z.string().min(1, 'First name required'),
  lastName: z.string().min(1, 'Last name required'),
  dateOfBirth: z.string().refine((date) => !isNaN(Date.parse(date)), 'Invalid date'),
  country: z.string().min(1, 'Country required'),
  agreeToTerms: z.boolean().refine((val) => val === true, 'You must agree to terms'),
});

export const passwordResetSchema = z.object({
  email: z.string().email('Invalid email address'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password required'),
  newPassword: z.string().min(MIN_PASSWORD_LENGTH, `New password must be at least ${MIN_PASSWORD_LENGTH} characters`),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

// Product schemas
export const createProductSchema = z.object({
  name: z.string().min(3, 'Product name required').max(100),
  description: z.string().min(10, 'Description too short').max(5000),
  category: z.string().min(1, 'Category required'),
  price: z.number().positive('Price must be positive'),
  image: z.string().url('Invalid image URL').optional(),
});

export const voteSchema = z.object({
  productId: z.number().positive('Invalid product ID'),
  value: z.number().positive('Invalid vote value'),
});

// Message schemas
export const sendMessageSchema = z.object({
  conversationId: z.number().positive('Invalid conversation ID'),
  content: z.string().min(1, 'Message cannot be empty').max(5000, 'Message too long'),
});

// Supplier schemas
export const supplierApplicationSchema = z.object({
  companyName: z.string().min(2, 'Company name required').max(100),
  email: z.string().email('Invalid email'),
  phone: z.string().regex(/^[\d\s\-\+\(\)]+$/, 'Invalid phone number').optional(),
  website: z.string().url('Invalid URL').optional(),
  description: z.string().min(50, 'Description must be at least 50 characters').max(5000),
  productCategories: z.array(z.string()).min(1, 'Select at least one category'),
});

// Generic utility schemas
export const paginationSchema = z.object({
  page: z.number().positive().default(1),
  limit: z.number().positive().max(100).default(20),
});

export const idParamSchema = z.object({
  id: z.string().or(z.number()).transform((val) => Number(val)).refine((val) => !isNaN(val) && val > 0, 'Invalid ID'),
});

/**
 * Type exports for use in components and API routes
 */
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type VoteInput = z.infer<typeof voteSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type SupplierApplicationInput = z.infer<typeof supplierApplicationSchema>;

/**
 * Validation helper function
 */
export async function validateInput<T>(schema: z.ZodSchema, data: unknown): Promise<{ success: true; data: T } | { success: false; errors: z.ZodError['issues'] }> {
  try {
    const validated = schema.parse(data);
    return { success: true, data: validated as T };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, errors: error.issues };
    }
    throw error;
  }
}
