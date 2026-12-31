import type { NextApiRequest, NextApiResponse } from 'next';
import { requireAdmin } from '@/lib/session';
import { emailTemplates } from '@/lib/email';

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  description: string;
  variables: string[];
}

// Template registry with descriptions and variables
const TEMPLATE_REGISTRY: Record<string, EmailTemplate> = {
  welcome: {
    id: 'welcome',
    name: 'Welcome Email',
    subject: 'Welcome to MIGISTUS - Your Account is Ready!',
    description: 'Sent when a new user creates an account',
    variables: ['username', 'loginUrl'],
  },
  emailVerification: {
    id: 'emailVerification',
    name: 'Email Verification',
    subject: 'Verify Your MIGISTUS Email Address',
    description: 'Sent for email verification during registration',
    variables: ['username', 'verificationCode', 'expiryMinutes'],
  },
  passwordReset: {
    id: 'passwordReset',
    name: 'Password Reset',
    subject: 'Reset Your MIGISTUS Password',
    description: 'Sent when user requests password reset',
    variables: ['username', 'resetUrl', 'expiryMinutes'],
  },
  orderConfirmation: {
    id: 'orderConfirmation',
    name: 'Order Confirmation',
    subject: 'Order Confirmation #{orderNumber}',
    description: 'Sent after successful order placement',
    variables: ['username', 'orderNumber', 'orderTotal', 'orderDetailsUrl'],
  },
  dropNotification: {
    id: 'dropNotification',
    name: 'Community Drop Notification',
    subject: '🔥 Community Drop Live: {productName}',
    description: 'Sent when a new community drop is live',
    variables: ['username', 'productName', 'dropUrl', 'endsIn'],
  },
  supplierWelcome: {
    id: 'supplierWelcome',
    name: 'Supplier Welcome',
    subject: 'Your MIGISTUS Supplier Application Is Approved',
    description: 'Sent after staff approval; directs suppliers to accept the Supplier Agreement before product submission',
    variables: ['supplierName', 'supplierId', 'loginUrl'],
  },
  supplierApplicationReceived: {
    id: 'supplierApplicationReceived',
    name: 'Supplier Application Received',
    subject: 'Complete Your MIGISTUS Supplier Application Review',
    description: 'Welcomes new applicants, provides email verification, and explains the sign-in, profile, inbox, document, and approval steps',
    variables: ['companyName', 'verificationCode', 'verificationUrl', 'expiryMinutes'],
  },
  supplierApplicationDecision: {
    id: 'supplierApplicationDecision',
    name: 'Supplier Application Decision',
    subject: 'Update on Your MIGISTUS Supplier Application',
    description: 'Sent for rejection or revision requests and includes staff review notes',
    variables: ['supplierName', 'decision', 'reviewNotes', 'dashboardUrl'],
  },
  messageNotification: {
    id: 'messageNotification',
    name: 'Message Notification',
    subject: 'New message from {senderName}',
    description: 'Sent when user receives a new message',
    variables: ['username', 'senderName', 'messagePreview', 'messagesUrl'],
  },
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;

  if (req.method === 'GET') {
    // Return list of available templates
    return res.status(200).json(Object.values(TEMPLATE_REGISTRY));
  }

  res.setHeader('Allow', ['GET']);
  return res.status(405).json({ error: `Method ${req.method} not allowed` });
}
