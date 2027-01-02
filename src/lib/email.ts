import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

// Email configuration
const EMAIL_CONFIG = {
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
  },
};

const FROM_EMAIL = process.env.FROM_EMAIL || 'noreply@migistus.com';
const FROM_NAME = process.env.FROM_NAME || 'MIGISTUS';
export const APP_URL = process.env.APP_URL
  || process.env.NEXT_PUBLIC_APP_URL
  || (process.env.NODE_ENV === 'production' ? 'https://www.migistus.com' : 'http://localhost:3000');

export function assertSafePublicUrl(path: string): string {
  const url = new URL(path, APP_URL);
  if (process.env.NODE_ENV === 'production' && !url.protocol.startsWith('https')) {
    throw new Error('Production public URLs must use HTTPS');
  }
  if (process.env.NODE_ENV === 'production' && url.hostname === 'localhost') {
    throw new Error('Production public URLs cannot use localhost');
  }
  return url.toString();
}

function escapeHtml(value: unknown): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport(EMAIL_CONFIG);
  }
  return transporter;
}

export interface EmailOptions {
  to: string;
  subject: string;
  text: string;
  html?: string;
  from?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

export async function sendEmail(options: EmailOptions): Promise<boolean> {
  try {
    const transport = getTransporter();

    const mailOptions = {
      from: options.from || `"${FROM_NAME}" <${FROM_EMAIL}>`,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html || options.text,
      replyTo: options.replyTo || 'support@migistus.com',
      headers: {
        'X-Mailer': 'MIGISTUS Platform',
        'X-Priority': '3',
        'List-Unsubscribe': `<${APP_URL}/unsubscribe>`,
        ...options.headers,
      },
    };

    const info = await transport.sendMail(mailOptions);
    console.log('Email sent successfully:', info.messageId);
    return true;
  } catch (error) {
    console.error('Failed to send email:', error);
    return false;
  }
}

// Luxury email wrapper with enhanced footer
const luxuryEmailWrapper = (content: string, title: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>MIGISTUS - The Guilded Marketplace</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700&family=Lora:wght@400;500;600&display=swap');
  </style>
</head>
<body style="margin: 0; padding: 0; background: #0a0a0f; font-family: 'Lora', serif;">
  <!-- Main Container -->
  <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: #0a0a0f; padding: 40px 20px;">
    <tr>
      <td align="center">
        <!-- Email Wrapper -->
        <table cellpadding="0" cellspacing="0" border="0" width="600" style="background: linear-gradient(135deg, #1a1a1f 0%, #15151a 100%); border-radius: 16px; overflow: hidden; box-shadow: 0 20px 60px rgba(255, 215, 0, 0.1), 0 0 40px rgba(0, 0, 0, 0.8);">

          <!-- Header Section -->
          <tr>
            <td style="background: linear-gradient(135deg, rgba(255, 215, 0, 0.1) 0%, rgba(184, 134, 11, 0.05) 100%); border-bottom: 2px solid #FFD700; padding: 50px 40px; text-align: center; position: relative; overflow: hidden;">
              <!-- Decorative Elements -->
              <div style="position: absolute; top: 10px; left: 20px; width: 100px; height: 100px; border: 1px solid rgba(255, 215, 0, 0.1); border-radius: 50%; opacity: 0.3;"></div>
              <div style="position: absolute; bottom: 10px; right: 20px; width: 150px; height: 150px; border: 1px solid rgba(255, 215, 0, 0.1); border-radius: 50%; opacity: 0.2;"></div>

              <div style="position: relative; z-index: 1;">
                <!-- Logo Image -->
                <div style="margin-bottom: 25px;">
                  <img src="${APP_URL}/images/migistus_logo.png" alt="MIGISTUS Logo" style="height: 120px; width: auto; display: block; margin: 0 auto; filter: drop-shadow(0 0 15px rgba(255, 215, 0, 0.3));">
                </div>

                <!-- Title -->
                <h1 style="font-family: 'Cinzel', serif; font-size: 32px; color: #FFD700; margin: 25px 0 0 0; font-weight: 700; letter-spacing: 2px; text-shadow: 0 2px 4px rgba(0,0,0,0.5), 0 0 15px rgba(255, 215, 0, 0.3); text-transform: uppercase; line-height: 1.4;">
                  ${title}
                </h1>
              </div>
            </td>
          </tr>

          <!-- Content Section -->
          <tr>
            <td style="padding: 50px 40px; color: #e4e4e7; background: rgba(0, 0, 0, 0.3);">
              ${content}
            </td>
          </tr>

          <!-- Footer Section -->
          <tr>
            <td style="background: linear-gradient(135deg, rgba(0, 0, 0, 0.6) 0%, rgba(255, 215, 0, 0.05) 100%); border-top: 2px solid rgba(255, 215, 0, 0.2); padding: 40px; text-align: center;">
              <div style="border-top: 1px solid rgba(255, 215, 0, 0.3); padding-top: 25px; margin-bottom: 20px;">
                <p style="font-family: 'Lora', serif; color: #a1a1aa; font-size: 13px; margin: 0 0 15px 0; line-height: 1.6;">
                  Discover the future of community-driven commerce with MIGISTUS.<br/>
                  <span style="color: #71717a; font-size: 12px;">Where community power meets smart shopping.</span>
                </p>
              </div>

              <!-- Support Info -->
              <div style="margin: 20px 0; padding: 15px 0;">
                <p style="color: #71717a; font-size: 11px; margin: 5px 0; letter-spacing: 0.5px;">
                  <strong style="color: #FFD700;">© ${new Date().getFullYear()} MIGISTUS</strong> • All Rights Reserved
                </p>
                <p style="color: #71717a; font-size: 11px; margin: 8px 0 0 0;">
                  Need help? <a href="${APP_URL}/contact" style="color: #FFD700; text-decoration: none;">Contact MIGISTUS Support</a>
                </p>
              </div>

              <!-- Legal Links -->
              <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid rgba(255, 215, 0, 0.1);">
                <p style="color: #52525b; font-size: 10px; margin: 0;">
                  <a href="${APP_URL}/privacy" style="color: #FFD700; text-decoration: none; margin: 0 8px;">Privacy Policy</a> •
                  <a href="${APP_URL}/terms" style="color: #FFD700; text-decoration: none; margin: 0 8px;">Terms of Service</a>
                </p>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

export const emailTemplates = {
  checkoutRecovery: (username: string, orderNumber: string, total: number) => ({
    subject: `Complete your MIGISTUS checkout — ${orderNumber}`,
    text: `Hi ${username},\n\nYour MIGISTUS checkout is still waiting for payment. The current order total is $${total.toFixed(2)}.\n\nReturn to MIGISTUS and open your cart/account to continue: ${assertSafePublicUrl('/cart')}\n\nIf you no longer want the order, no action is needed and the reservation will expire.`,
    html: luxuryEmailWrapper(`
      <h2 style="color:#FFD700;font-family:'Cinzel',serif">Your checkout is waiting</h2>
      <p style="color:#d4d4d8;line-height:1.8">Hi ${escapeHtml(username)}, your MIGISTUS checkout <strong>${escapeHtml(orderNumber)}</strong> is still pending. The current total is <strong>$${total.toFixed(2)}</strong>.</p>
      <p><a href="${assertSafePublicUrl('/cart')}" style="display:inline-block;padding:14px 22px;background:#FFD700;color:#000;border-radius:8px;text-decoration:none;font-weight:700">Return to Checkout</a></p>
      <p style="color:#a1a1aa;font-size:13px">If you no longer want the order, no action is needed and the inventory reservation will expire.</p>
    `, 'Complete Your MIGISTUS Checkout'),
  }),
  staffInvitation: (username: string, email: string, temporaryPassword: string, loginUrl: string) => ({
    subject: 'Your MIGISTUS Kingdom Staff Invitation',
    text: `Welcome ${username}.\n\nYou have been invited to MIGISTUS Kingdom staff access.\n\nSign in: ${loginUrl}\nEmail: ${email}\nTemporary password: ${temporaryPassword}\n\nThis temporary password expires in 24 hours and must be changed after first sign-in. MFA is required. Do not forward this email.`,
    html: luxuryEmailWrapper(`
      <h2 style="font-family:'Cinzel',serif;color:#FFD700;font-size:24px">Kingdom Staff Invitation</h2>
      <p style="color:#d4d4d8;line-height:1.8">Welcome ${escapeHtml(username)}. You have been invited to the MIGISTUS Kingdom staff system.</p>
      <div style="padding:20px;border:1px solid rgba(255,215,0,.25);border-radius:10px;background:rgba(255,215,0,.06)">
        <p style="color:#a1a1aa">Email</p><p style="color:#fff">${escapeHtml(email)}</p>
        <p style="color:#a1a1aa">Temporary password</p><p style="font-family:monospace;color:#FFD700;font-size:18px">${escapeHtml(temporaryPassword)}</p>
      </div>
      <p style="color:#d4d4d8;line-height:1.8">This password expires in 24 hours and after first successful sign-in. You must complete MFA and change it immediately. Do not forward this email.</p>
      <p><a href="${loginUrl}" style="display:inline-block;padding:14px 22px;background:#FFD700;color:#000;border-radius:8px;text-decoration:none;font-weight:700">Open Kingdom Staff Sign In</a></p>
    `, 'MIGISTUS Kingdom Staff Invitation'),
  }),
  welcome: (username: string, loginUrl: string) => ({
    subject: 'Welcome to MIGISTUS - Join The Guilded Marketplace',
    text: `Welcome to MIGISTUS, ${username}!\n\nThank you for joining The Guilded Marketplace. Your account is ready!\n\nYou can now:\n- Vote on curated products\n- Participate in exclusive Community Drops\n- Connect with our community\n- Track your orders\n- Explore premium collections\n\nGet Started: ${loginUrl}\n\nBest regards,\nThe MIGISTUS Team`,
    html: luxuryEmailWrapper(`
      <h2 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 22px; margin: 0 0 25px 0; font-weight: 600;">
        Welcome, ${username}
      </h2>

      <p style="font-size: 16px; line-height: 1.8; color: #d4d4d8; margin: 0 0 20px 0;">
        You have been invited to join an exclusive community where your voice shapes the future of commerce. As a valued member of MIGISTUS, you now have access to curated products, exclusive drops, and the power to influence what gets created.
      </p>

      <!-- Value Proposition -->
      <div style="background: linear-gradient(135deg, rgba(255, 215, 0, 0.08) 0%, rgba(184, 134, 11, 0.04) 100%); border-left: 4px solid #FFD700; border-radius: 8px; padding: 25px; margin: 30px 0; border: 1px solid rgba(255, 215, 0, 0.2);">
        <h3 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 16px; margin: 0 0 20px 0; text-transform: uppercase; letter-spacing: 1px;">
          Your Benefits
        </h3>
        <ul style="margin: 0; padding-left: 0; list-style: none; color: #d4d4d8;">
          <li style="margin-bottom: 12px; font-size: 15px; padding-left: 25px; position: relative;">
            <span style="position: absolute; left: 0; color: #FFD700;">✦</span>
            <strong>Vote on Products</strong> - Shape what gets created
          </li>
          <li style="margin-bottom: 12px; font-size: 15px; padding-left: 25px; position: relative;">
            <span style="position: absolute; left: 0; color: #FFD700;">✦</span>
            <strong>Exclusive Drops</strong> - Access limited releases first
          </li>
          <li style="margin-bottom: 12px; font-size: 15px; padding-left: 25px; position: relative;">
            <span style="position: absolute; left: 0; color: #FFD700;">✦</span>
            <strong>Premium Community</strong> - Connect with fellow connoisseurs
          </li>
          <li style="margin-bottom: 0; font-size: 15px; padding-left: 25px; position: relative;">
            <span style="position: absolute; left: 0; color: #FFD700;">✦</span>
            <strong>Group Discounts</strong> - Leverage collective power
          </li>
        </ul>
      </div>

      <!-- Getting Started Section -->
      <div style="background: rgba(255, 215, 0, 0.05); border: 1px solid rgba(255, 215, 0, 0.15); border-radius: 8px; padding: 20px; margin: 25px 0;">
        <h3 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 14px; margin: 0 0 15px 0; text-transform: uppercase; letter-spacing: 1px;">
          Getting Started
        </h3>
        <ol style="margin: 0; padding-left: 20px; color: #d4d4d8;">
          <li style="margin-bottom: 10px; font-size: 14px;">Complete your profile to unlock full features</li>
          <li style="margin-bottom: 10px; font-size: 14px;">Explore the product voting section</li>
          <li style="margin-bottom: 0; font-size: 14px;">Join our community and start voting today</li>
        </ol>
      </div>

      <!-- CTA Button -->
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 35px 0;">
        <tr>
          <td align="center">
            <a href="${loginUrl}" style="
              display: inline-block;
              background: linear-gradient(135deg, #FFD700 0%, #B8860B 100%);
              color: #000;
              text-decoration: none;
              padding: 16px 50px;
              border-radius: 8px;
              font-family: 'Cinzel', serif;
              font-size: 15px;
              font-weight: 600;
              letter-spacing: 1px;
              box-shadow: 0 10px 30px rgba(255, 215, 0, 0.3);
            ">
              ENTER THE MARKETPLACE
            </a>
          </td>
        </tr>
      </table>

      <!-- Help Section -->
      <div style="background: rgba(0, 0, 0, 0.2); border-radius: 8px; padding: 15px; margin: 25px 0;">
        <p style="font-size: 12px; color: #a1a1aa; margin: 0;">
          <strong style="color: #FFD700;">Need Help?</strong> Visit <a href="${APP_URL}/contact" style="color: #FFD700;">MIGISTUS Support</a> for account and order assistance.
        </p>
      </div>

      <p style="font-size: 13px; color: #a1a1aa; margin: 30px 0 0 0; font-style: italic;">
        Experience the revolution in community-driven commerce.
      </p>
    `, 'Welcome to MIGISTUS'),
  }),

  emailVerification: (username: string, verificationCode: string, expiryMinutes: number = 60) => ({
    subject: 'Verify Your MIGISTUS Account',
    text: `Hi ${username},\n\nPlease verify your email address to activate your account.\n\nVerification Code: ${verificationCode}\n\nThis code expires in ${expiryMinutes} minutes.\n\nIf you didn't create this account, please ignore this email.\n\nBest regards,\nThe MIGISTUS Team`,
    html: luxuryEmailWrapper(`
      <h2 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 22px; margin: 0 0 25px 0; font-weight: 600;">
        Verify Your Identity
      </h2>

      <p style="font-size: 16px; line-height: 1.8; color: #d4d4d8; margin: 0 0 15px 0;">
        Welcome ${username}! To activate your account and join MIGISTUS, please use the verification code below. This ensures the security of your account and protects your personal information.
      </p>

      <!-- Verification Code Box -->
      <div style="background: linear-gradient(135deg, #FFD700 0%, #B8860B 100%); border-radius: 12px; padding: 35px; margin: 35px 0; text-align: center; box-shadow: 0 15px 40px rgba(255, 215, 0, 0.2);">
        <div style="font-size: 12px; color: rgba(0, 0, 0, 0.7); margin-bottom: 15px; font-family: 'Cinzel', serif; letter-spacing: 2px; text-transform: uppercase;">
          Your Verification Code
        </div>
        <div style="font-size: 48px; font-weight: 700; color: #000; letter-spacing: 8px; font-family: 'Courier New', monospace;">
          ${verificationCode}
        </div>
        <div style="font-size: 11px; color: rgba(0, 0, 0, 0.6); margin-top: 15px;">
          Valid for ${expiryMinutes} minutes
        </div>
      </div>

      <!-- How to Verify -->
      <div style="background: rgba(255, 215, 0, 0.05); border: 1px solid rgba(255, 215, 0, 0.15); border-radius: 8px; padding: 20px; margin: 25px 0;">
        <h3 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 14px; margin: 0 0 15px 0; text-transform: uppercase; letter-spacing: 1px;">
          Verification Steps
        </h3>
        <ol style="margin: 0; padding-left: 20px; color: #d4d4d8;">
          <li style="margin-bottom: 10px; font-size: 14px;">Go to the verification page</li>
          <li style="margin-bottom: 10px; font-size: 14px;">Enter the code above</li>
          <li style="margin-bottom: 0; font-size: 14px;">Your account will be instantly activated</li>
        </ol>
      </div>

      <!-- Security Note -->
      <div style="background: rgba(255, 215, 0, 0.08); border: 1px solid rgba(255, 215, 0, 0.2); border-radius: 8px; padding: 20px; margin: 25px 0;">
        <p style="margin: 0; font-size: 13px; color: #a1a1aa;">
          <strong style="color: #FFD700;">🔒 Security Reminder:</strong> Never share this code with anyone. MIGISTUS will never ask for your verification code via email, phone, or message. If you receive suspicious requests, please report them immediately.
        </p>
      </div>

      <p style="font-size: 13px; color: #71717a; margin: 20px 0 0 0;">
        If you didn't request this verification, you can safely ignore this email. Your account will not be activated without this code.
      </p>
    `, 'Verify Your Account'),
  }),

  supplierApplicationReceived: (
    companyName: string,
    verificationCode: string,
    verificationUrl: string,
    expiryMinutes: number = 60
  ) => ({
    subject: 'Your MIGISTUS Supplier Application Is Under Review',
    text: `${companyName}, welcome to MIGISTUS. Your supplier application has been received. To progress your application: 1) Verify your email with code ${verificationCode} within ${expiryMinutes} minutes at ${verificationUrl}; 2) Sign in to the supplier portal; 3) Complete your private profile and onboarding checklist; 4) Open the pinned MIGISTUS staff conversation in your inbox and provide any requested business, warehouse, fulfillment, or compliance documents; 5) Reply to staff questions. Submitting the registration form alone does not complete the review. Your profile and product tools remain locked until MIGISTUS staff approves the application. After approval, you must accept the final Supplier Agreement before submitting products.`,
    html: luxuryEmailWrapper(`
      <h2 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 22px; margin: 0 0 20px;">
        Application Received
      </h2>
      <p style="font-size: 16px; line-height: 1.8; color: #d4d4d8;">
        Welcome, ${escapeHtml(companyName)}. Your supplier application has been received and is now under review by MIGISTUS staff.
      </p>
      <div style="background: rgba(255, 215, 0, 0.08); border: 1px solid rgba(255, 215, 0, 0.2); border-radius: 10px; padding: 22px; margin: 24px 0;">
        <h3 style="color: #FFD700; margin: 0 0 10px;">Verify your email</h3>
        <p style="color: #d4d4d8; margin: 0 0 18px;">Use this code within ${expiryMinutes} minutes:</p>
        <div style="font-size: 38px; font-weight: 700; letter-spacing: 8px; color: #FFD700; text-align: center;">${verificationCode}</div>
      </div>
      <div style="background: rgba(0, 0, 0, 0.28); border-radius: 10px; padding: 22px; margin: 24px 0;">
        <h3 style="color: #FFD700; margin: 0 0 14px;">Complete these steps to progress your application</h3>
        <ol style="margin: 0; padding-left: 22px; color: #d4d4d8; line-height: 1.7;">
          <li>Verify your email using the code above.</li>
          <li>Sign in to the supplier portal with the password you created.</li>
          <li>Complete your private supplier profile and onboarding checklist.</li>
          <li>Open your pinned MIGISTUS staff conversation and provide any requested business, warehouse, fulfillment, or compliance documents.</li>
          <li>Reply to staff questions so the review can continue.</li>
        </ol>
      </div>
      <p style="font-size: 15px; line-height: 1.8; color: #d4d4d8;">
        Submitting the registration form alone does not complete review. Your profile and product tools remain locked until MIGISTUS staff approves your application. After approval, you will receive the final Supplier Agreement, which must be accepted before product submission is enabled.
      </p>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${verificationUrl}" style="display: inline-block; background: #FFD700; color: #000; padding: 14px 24px; border-radius: 8px; font-weight: 700; text-decoration: none;">Verify Email</a>
      </div>
    `, 'Supplier Application Under Review'),
  }),

  passwordReset: (username: string, resetUrl: string, expiryMinutes: number = 60) => ({
    subject: 'Reset Your MIGISTUS Password',
    text: `Hi ${username},\n\nYou requested to reset your password. Click the link below:\n\n${resetUrl}\n\nThis link expires in ${expiryMinutes} minutes.\n\nIf you didn't request this, please ignore this email.\n\nBest regards,\nThe MIGISTUS Team`,
    html: luxuryEmailWrapper(`
      <h2 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 22px; margin: 0 0 25px 0; font-weight: 600;">
        Password Recovery
      </h2>

      <p style="font-size: 16px; line-height: 1.8; color: #d4d4d8; margin: 0 0 20px 0;">
        We received a request to reset your password. Click the button below to create a new, secure password for your MIGISTUS account.
      </p>

      <!-- CTA Button -->
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 35px 0;">
        <tr>
          <td align="center">
            <a href="${resetUrl}" style="
              display: inline-block;
              background: linear-gradient(135deg, #FFD700 0%, #B8860B 100%);
              color: #000;
              text-decoration: none;
              padding: 16px 50px;
              border-radius: 8px;
              font-family: 'Cinzel', serif;
              font-size: 15px;
              font-weight: 600;
              letter-spacing: 1px;
              box-shadow: 0 10px 30px rgba(255, 215, 0, 0.3);
            ">
              RESET PASSWORD
            </a>
          </td>
        </tr>
      </table>

      <!-- Password Tips -->
      <div style="background: rgba(255, 215, 0, 0.05); border: 1px solid rgba(255, 215, 0, 0.15); border-radius: 8px; padding: 20px; margin: 25px 0;">
        <h3 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 14px; margin: 0 0 15px 0; text-transform: uppercase; letter-spacing: 1px;">
          Strong Password Tips
        </h3>
        <ul style="margin: 0; padding-left: 20px; color: #d4d4d8;">
          <li style="margin-bottom: 8px; font-size: 14px;">Use at least 10 characters</li>
          <li style="margin-bottom: 8px; font-size: 14px;">Mix uppercase, lowercase, numbers, and symbols</li>
          <li style="margin-bottom: 0; font-size: 14px;">Avoid using personal information</li>
        </ul>
      </div>

      <!-- Security Note -->
      <div style="background: rgba(255, 215, 0, 0.08); border: 1px solid rgba(255, 215, 0, 0.2); border-radius: 8px; padding: 20px; margin: 25px 0;">
        <p style="margin: 0; font-size: 13px; color: #a1a1aa;">
          <strong style="color: #FFD700;">⏱️ Important:</strong> This link expires in ${expiryMinutes} minutes and can only be used once. For security, it cannot be reused.
        </p>
      </div>

      <p style="font-size: 13px; color: #71717a; margin: 20px 0 0 0;">
        If you didn't request this reset, your account is still secure. Simply ignore this email and your password will remain unchanged.
      </p>
    `, 'Reset Your Password'),
  }),

  orderConfirmation: (username: string, orderNumber: string, orderTotal: string, orderDetailsUrl: string) => ({
    subject: `Thank You for Your Order #${orderNumber}`,
    text: `Hi ${username},\n\nThank you for your order!\n\nOrder Number: #${orderNumber}\nTotal: ${orderTotal}\n\nView your order: ${orderDetailsUrl}\n\nBest regards,\nThe MIGISTUS Team`,
    html: luxuryEmailWrapper(`
      <h2 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 22px; margin: 0 0 25px 0; font-weight: 600;">
        Order Confirmed
      </h2>

      <p style="font-size: 16px; line-height: 1.8; color: #d4d4d8; margin: 0 0 25px 0;">
        Thank you, ${username}! Your order has been received and is being carefully prepared for shipment. We appreciate your business and look forward to delivering your items soon.
      </p>

      <!-- Order Details -->
      <div style="background: linear-gradient(135deg, rgba(255, 215, 0, 0.08) 0%, rgba(184, 134, 11, 0.04) 100%); border: 1px solid rgba(255, 215, 0, 0.2); border-radius: 12px; padding: 30px; margin: 25px 0;">
        <div style="margin-bottom: 20px;">
          <div style="font-family: 'Cinzel', serif; font-size: 12px; color: #FFD700; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 8px;">
            Order Number
          </div>
          <div style="font-size: 20px; font-weight: 700; color: #FFD700; font-family: 'Courier New', monospace;">
            #${orderNumber}
          </div>
        </div>
        <div>
          <div style="font-family: 'Cinzel', serif; font-size: 12px; color: #FFD700; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 8px;">
            Order Total
          </div>
          <div style="font-size: 20px; font-weight: 700; color: #FFD700;">
            ${orderTotal}
          </div>
        </div>
      </div>

      <!-- Timeline -->
      <div style="background: rgba(255, 215, 0, 0.05); border: 1px solid rgba(255, 215, 0, 0.15); border-radius: 8px; padding: 20px; margin: 25px 0;">
        <h3 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 14px; margin: 0 0 15px 0; text-transform: uppercase; letter-spacing: 1px;">
          What Happens Next
        </h3>
        <div style="margin: 0; color: #d4d4d8;">
          <div style="margin-bottom: 12px; font-size: 14px;">📦 <strong>Processing</strong> - Your order is being prepared (1-2 hours)</div>
          <div style="margin-bottom: 12px; font-size: 14px;">🚚 <strong>Shipped</strong> - You'll receive tracking info (within 24 hours)</div>
          <div style="font-size: 14px;">📍 <strong>Delivered</strong> - Estimated arrival (3-5 business days)</div>
        </div>
      </div>

      <!-- CTA Button -->
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 35px 0;">
        <tr>
          <td align="center">
            <a href="${orderDetailsUrl}" style="
              display: inline-block;
              background: linear-gradient(135deg, #FFD700 0%, #B8860B 100%);
              color: #000;
              text-decoration: none;
              padding: 16px 50px;
              border-radius: 8px;
              font-family: 'Cinzel', serif;
              font-size: 15px;
              font-weight: 600;
              letter-spacing: 1px;
              box-shadow: 0 10px 30px rgba(255, 215, 0, 0.3);
            ">
              VIEW ORDER DETAILS
            </a>
          </td>
        </tr>
      </table>

      <p style="font-size: 13px; color: #a1a1aa; margin: 20px 0 0 0;">
        You'll receive a tracking notification once your order ships. Thank you for being part of the MIGISTUS community!
      </p>
    `, 'Order Confirmation'),
  }),

  dropNotification: (username: string, productName: string, dropUrl: string, endsIn: string) => ({
    subject: `🔥 Exclusive Drop: ${productName} - Limited Time`,
    text: `Hi ${username},\n\nAn exclusive drop is now live!\n\nProduct: ${productName}\nEnds: ${endsIn}\n\nGet it here: ${dropUrl}\n\nBest regards,\nThe MIGISTUS Team`,
    html: luxuryEmailWrapper(`
      <h2 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 22px; margin: 0 0 25px 0; font-weight: 600;">
        🔥 Exclusive Drop Alert
      </h2>

      <p style="font-size: 16px; line-height: 1.8; color: #d4d4d8; margin: 0 0 20px 0;">
        An exclusive, limited-time product is now available for MIGISTUS members only. This drop is available for a short time and once sold out, it won't be restocked.
      </p>

      <!-- Product Highlight -->
      <div style="background: linear-gradient(135deg, rgba(255, 215, 0, 0.1) 0%, rgba(184, 134, 11, 0.05) 100%); border: 2px solid #FFD700; border-radius: 12px; padding: 35px; margin: 30px 0; text-align: center;">
        <div style="font-family: 'Cinzel', serif; font-size: 28px; color: #FFD700; margin-bottom: 15px; font-weight: 700; letter-spacing: 1px;">
          ${escapeHtml(productName)}
        </div>
        <div style="font-size: 13px; color: #FFD700; letter-spacing: 2px; text-transform: uppercase;">
          Available Now • Members Only
        </div>
      </div>

      <!-- Urgency -->
      <div style="background: rgba(255, 215, 0, 0.08); border: 1px solid rgba(255, 215, 0, 0.2); border-radius: 8px; padding: 20px; margin: 25px 0; text-align: center;">
        <div style="font-family: 'Cinzel', serif; font-size: 14px; color: #FFD700; letter-spacing: 2px; text-transform: uppercase; margin-bottom: 10px;">
          ⏱️ Limited Availability
        </div>
        <p style="color: #d4d4d8; font-size: 16px; margin: 0; font-weight: 600;">
          This exclusive drop ends in <strong>${endsIn}</strong>
        </p>
        <p style="color: #a1a1aa; font-size: 12px; margin: 8px 0 0 0;">
          Available only while supplies last
        </p>
      </div>

      <!-- CTA Button -->
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 35px 0;">
        <tr>
          <td align="center">
            <a href="${dropUrl}" style="
              display: inline-block;
              background: linear-gradient(135deg, #FFD700 0%, #B8860B 100%);
              color: #000;
              text-decoration: none;
              padding: 16px 50px;
              border-radius: 8px;
              font-family: 'Cinzel', serif;
              font-size: 15px;
              font-weight: 600;
              letter-spacing: 1px;
              box-shadow: 0 10px 30px rgba(255, 215, 0, 0.3);
            ">
              SHOP NOW
            </a>
          </td>
        </tr>
      </table>

      <p style="font-size: 13px; color: #71717a; margin: 20px 0 0 0;">
        Don't miss out! This exclusive drop is only available for MIGISTUS members and won't be restocked once it sells out.
      </p>
    `, '🔥 Exclusive Drop Live'),
  }),

  supplierWelcome: (supplierName: string, supplierId: string, loginUrl: string) => ({
    subject: 'Your MIGISTUS Supplier Application Is Approved',
    text: `Welcome ${supplierName}.\n\nYour supplier application has been approved. Supplier ID: ${supplierId} (reference only).\n\nUse the email address and password you created during registration to sign in: ${loginUrl}. For security, MIGISTUS will never email your password.\n\nNext steps: sign in, open your pinned MIGISTUS inbox conversation, review the Supplier Launch Guide, accept the current Supplier Agreement, and then submit your first product for review.`,
    html: luxuryEmailWrapper(`
      <h2 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 22px; margin: 0 0 25px 0; font-weight: 600;">
        Welcome to Our Supplier Network
      </h2>

      <p style="font-size: 16px; line-height: 1.8; color: #d4d4d8; margin: 0 0 20px 0;">
        Congratulations! Your application to become a MIGISTUS supplier has been approved. Sign in with the email address and password you created during registration.
      </p>

      <!-- Supplier Info -->
      <div style="background: linear-gradient(135deg, rgba(255, 215, 0, 0.08) 0%, rgba(184, 134, 11, 0.04) 100%); border: 1px solid rgba(255, 215, 0, 0.2); border-radius: 12px; padding: 25px; margin: 25px 0;">
        <div style="font-size: 13px; color: #a1a1aa; margin-bottom: 15px;">Account Reference</div>
        <div style="background: rgba(0, 0, 0, 0.3); border-left: 3px solid #FFD700; padding: 15px; border-radius: 6px;">
          <div style="font-family: 'Courier New', monospace; color: #FFD700; font-size: 14px; font-weight: 700;">
            Supplier ID: ${supplierId}
          </div>
          <p style="font-size: 13px; color: #a1a1aa; margin: -10px 0 25px;">
            This Supplier ID is for support and account reference only. MIGISTUS will never email your password.
          </p>
        </div>
      </div>

      <!-- Capabilities -->
      <div style="margin: 30px 0;">
        <div style="font-family: 'Cinzel', serif; font-size: 14px; color: #FFD700; margin-bottom: 15px; text-transform: uppercase; letter-spacing: 1px;">
          Your Access Includes
        </div>
        <ul style="margin: 0; padding-left: 0; list-style: none; color: #d4d4d8;">
          <li style="margin-bottom: 12px; font-size: 15px; padding-left: 25px; position: relative;">
            <span style="position: absolute; left: 0; color: #FFD700;">✦</span>
            <strong>Product Management</strong> - Create and manage your complete product catalog
          </li>
          <li style="margin-bottom: 12px; font-size: 15px; padding-left: 25px; position: relative;">
            <span style="position: absolute; left: 0; color: #FFD700;">✦</span>
            <strong>Inventory Tracking</strong> - Real-time inventory management and alerts
          </li>
          <li style="margin-bottom: 12px; font-size: 15px; padding-left: 25px; position: relative;">
            <span style="position: absolute; left: 0; color: #FFD700;">✦</span>
            <strong>Order Management</strong> - Track all your sales and orders instantly
          </li>
          <li style="margin-bottom: 0; font-size: 15px; padding-left: 25px; position: relative;">
            <span style="position: absolute; left: 0; color: #FFD700;">✦</span>
            <strong>Analytics Dashboard</strong> - Detailed performance metrics and insights
          </li>
        </ul>
      </div>

      <!-- Getting Started -->
      <div style="background: rgba(255, 215, 0, 0.05); border: 1px solid rgba(255, 215, 0, 0.15); border-radius: 8px; padding: 20px; margin: 25px 0;">
        <h3 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 14px; margin: 0 0 15px 0; text-transform: uppercase; letter-spacing: 1px;">
          Getting Started
        </h3>
        <ol style="margin: 0; padding-left: 20px; color: #d4d4d8;">
          <li style="margin-bottom: 10px; font-size: 14px;">Sign in with your existing email and password</li>
          <li style="margin-bottom: 10px; font-size: 14px;">Open the pinned MIGISTUS onboarding message in your inbox</li>
          <li style="margin-bottom: 10px; font-size: 14px;">Read the Supplier Launch Guide and accept the Supplier Agreement</li>
          <li style="margin-bottom: 0; font-size: 14px;">Submit your first product for MIGISTUS review</li>
        </ol>
      </div>

      <!-- CTA Button -->
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 35px 0;">
        <tr>
          <td align="center">
            <a href="${loginUrl}" style="
              display: inline-block;
              background: linear-gradient(135deg, #FFD700 0%, #B8860B 100%);
              color: #000;
              text-decoration: none;
              padding: 16px 50px;
              border-radius: 8px;
              font-family: 'Cinzel', serif;
              font-size: 15px;
              font-weight: 600;
              letter-spacing: 1px;
              box-shadow: 0 10px 30px rgba(255, 215, 0, 0.3);
            ">
              ACCESS SUPPLIER PORTAL
            </a>
          </td>
        </tr>
      </table>

      <p style="font-size: 13px; color: #a1a1aa; margin: 20px 0 0 0;">
        Welcome to the MIGISTUS supplier network. We're excited to partner with you in serving our thriving community of members.
      </p>
    `, 'Welcome to MIGISTUS'),
  }),

  supplierApplicationDecision: (
    supplierName: string,
    decision: 'rejected' | 'revision-requested',
    reviewNotes: string,
    dashboardUrl: string
  ) => ({
    subject: decision === 'rejected'
      ? 'Update on Your MIGISTUS Supplier Application'
      : 'MIGISTUS Supplier Application: Revisions Requested',
    text: `${supplierName},\n\n${decision === 'rejected' ? 'Your supplier application was not approved at this time.' : 'MIGISTUS staff requested revisions to your supplier application.'}\n\nReview notes:\n${reviewNotes}\n\nSign in to review the full details: ${dashboardUrl}`,
    html: luxuryEmailWrapper(`
      <h2 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 22px; margin: 0 0 20px;">
        ${decision === 'rejected' ? 'Application Decision' : 'Revisions Requested'}
      </h2>
      <p style="font-size: 16px; line-height: 1.8; color: #d4d4d8;">
        ${escapeHtml(supplierName)}, ${decision === 'rejected'
          ? 'your supplier application was not approved at this time.'
          : 'MIGISTUS staff reviewed your application and needs additional information before approval.'}
      </p>
      <div style="background: rgba(255, 215, 0, 0.08); border: 1px solid rgba(255, 215, 0, 0.2); border-radius: 8px; padding: 20px; margin: 24px 0; white-space: pre-wrap; color: #e4e4e7;">
        <strong style="color: #FFD700;">Review notes</strong><br/><br/>
        ${escapeHtml(reviewNotes)}
      </div>
      <p style="font-size: 14px; color: #d4d4d8;">
        Sign in to review the notes${decision === 'revision-requested' ? ', update your supplier profile, and resubmit for review' : ''}.
      </p>
      <p style="text-align: center; margin-top: 28px;">
        <a href="${dashboardUrl}" style="display: inline-block; background: #FFD700; color: #000; padding: 14px 24px; border-radius: 8px; font-weight: 700; text-decoration: none;">
          Open Supplier Portal
        </a>
      </p>
    `, 'Supplier Application Update'),
  }),

  messageNotification: (username: string, senderName: string, messagePreview: string, messagesUrl: string) => ({
    subject: `New Message from ${senderName}`,
    text: `Hi ${username},\n\nYou have a new message from ${senderName}:\n\n"${messagePreview}"\n\nReply: ${messagesUrl}\n\nBest regards,\nThe MIGISTUS Team`,
    html: luxuryEmailWrapper(`
      <h2 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 22px; margin: 0 0 25px 0; font-weight: 600;">
        New Message
      </h2>

      <p style="font-size: 16px; line-height: 1.8; color: #d4d4d8; margin: 0 0 20px 0;">
        You have a new message from <strong>${senderName}</strong> in your MIGISTUS inbox.
      </p>

      <!-- Message Preview -->
      <div style="background: linear-gradient(135deg, rgba(255, 215, 0, 0.08) 0%, rgba(184, 134, 11, 0.04) 100%); border-left: 4px solid #FFD700; border-radius: 8px; padding: 25px; margin: 25px 0; border: 1px solid rgba(255, 215, 0, 0.2);">
        <div style="font-family: 'Cinzel', serif; font-size: 12px; color: #FFD700; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 10px;">
          Message From ${senderName}
        </div>
        <p style="font-size: 15px; color: #d4d4d8; margin: 0; line-height: 1.6; font-style: italic;">
          "${messagePreview}"
        </p>
      </div>

      <!-- CTA Button -->
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 35px 0;">
        <tr>
          <td align="center">
            <a href="${messagesUrl}" style="
              display: inline-block;
              background: linear-gradient(135deg, #FFD700 0%, #B8860B 100%);
              color: #000;
              text-decoration: none;
              padding: 16px 50px;
              border-radius: 8px;
              font-family: 'Cinzel', serif;
              font-size: 15px;
              font-weight: 600;
              letter-spacing: 1px;
              box-shadow: 0 10px 30px rgba(255, 215, 0, 0.3);
            ">
              READ & REPLY
            </a>
          </td>
        </tr>
      </table>

      <!-- Privacy Note -->
      <div style="background: rgba(0, 0, 0, 0.2); border-radius: 8px; padding: 15px; margin: 25px 0;">
        <p style="font-size: 12px; color: #a1a1aa; margin: 0;">
          <strong style="color: #FFD700;">📧 Privacy:</strong> All messages are private and secured. Access your complete message history anytime through your MIGISTUS account.
        </p>
      </div>

      <p style="font-size: 13px; color: #71717a; margin: 20px 0 0 0;">
        Access your messages anytime to stay connected with the MIGISTUS community.
      </p>
    `, 'You Have a New Message'),
  }),
};

export async function verifyEmailConnection(): Promise<boolean> {
  try {
    const transport = getTransporter();
    await transport.verify();
    console.log('Email server connection verified');
    return true;
  } catch (error) {
    console.error('Email server connection failed:', error);
    return false;
  }
}
