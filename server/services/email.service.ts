/**
 * StickerNest v2 - Email Service
 *
 * Production-ready email service using Resend.
 * Supports transactional emails with templates.
 *
 * Environment Variables:
 * - RESEND_API_KEY: Your Resend API key (required for production)
 * - EMAIL_FROM: Sender email address (default: noreply@stickernest.com)
 * - EMAIL_ENABLED: Set to 'true' to enable email sending
 * - APP_URL: Base URL for links in emails
 */

import { db } from '../db/client.js';
import { log } from '../utils/logger.js';

// ==================
// Types
// ==================

export interface EmailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  replyTo?: string;
}

export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

interface ResendEmailPayload {
  from: string;
  to: string;
  subject: string;
  html?: string;
  text?: string;
  reply_to?: string;
}

interface ResendResponse {
  id?: string;
  error?: { message: string };
}

// ==================
// Email Templates
// ==================

const BASE_STYLES = `
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background: #f5f5f5; }
  .container { max-width: 600px; margin: 0 auto; padding: 20px; }
  .header { background: linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%); padding: 30px; border-radius: 12px 12px 0 0; text-align: center; }
  .header h1 { color: white; margin: 0; font-size: 24px; }
  .header .logo { font-size: 32px; margin-bottom: 10px; }
  .content { background: white; padding: 30px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
  .button { display: inline-block; padding: 14px 28px; background: #8b5cf6; color: white !important; text-decoration: none; border-radius: 8px; font-weight: 600; margin: 20px 0; }
  .button:hover { background: #7c3aed; }
  .footer { text-align: center; margin-top: 30px; color: #64748b; font-size: 12px; }
  .warning { background: #fef3cd; border: 1px solid #ffc107; padding: 12px; border-radius: 6px; margin: 15px 0; font-size: 13px; color: #856404; }
  .amount { font-size: 32px; font-weight: 700; color: #10b981; text-align: center; margin: 20px 0; }
`;

const templates = {
  magicLink: {
    subject: 'Sign in to your account',
    html: (data: { magicLinkUrl: string; creatorName: string; expiryHours?: number }) => `
      <!DOCTYPE html>
      <html>
      <head><style>${BASE_STYLES}</style></head>
      <body>
        <div class="container">
          <div class="header">
            <div class="logo">✨</div>
            <h1>Sign In to ${data.creatorName}</h1>
          </div>
          <div class="content">
            <p>Hello,</p>
            <p>Click the button below to sign in to your account. This link will expire in ${data.expiryHours || 24} hours.</p>
            <p style="text-align: center;">
              <a href="${data.magicLinkUrl}" class="button">Sign In</a>
            </p>
            <div class="warning">
              <strong>Security note:</strong> If you didn't request this email, you can safely ignore it.
              Never share this link with anyone.
            </div>
            <p style="color: #64748b; font-size: 13px;">
              If the button doesn't work, copy and paste this link into your browser:<br>
              <a href="${data.magicLinkUrl}" style="color: #8b5cf6; word-break: break-all;">${data.magicLinkUrl}</a>
            </p>
          </div>
          <div class="footer">
            <p>Powered by StickerNest</p>
            <p>© ${new Date().getFullYear()} StickerNest. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: (data: { magicLinkUrl: string; creatorName: string; expiryHours?: number }) =>
      `Sign in to ${data.creatorName}\n\n` +
      `Click the link below to sign in to your account. This link will expire in ${data.expiryHours || 24} hours.\n\n` +
      `${data.magicLinkUrl}\n\n` +
      `If you didn't request this email, you can safely ignore it.\n\n` +
      `Powered by StickerNest`,
  },

  orderConfirmation: {
    subject: (orderNumber: string) => `Order Confirmed - ${orderNumber}`,
    html: (data: {
      customerName: string;
      orderNumber: string;
      productName: string;
      amountCents: number;
      downloadUrl?: string;
      creatorName: string;
    }) => `
      <!DOCTYPE html>
      <html>
      <head><style>${BASE_STYLES}</style></head>
      <body>
        <div class="container">
          <div class="header" style="background: linear-gradient(135deg, #10b981 0%, #059669 100%);">
            <div class="logo">✅</div>
            <h1>Order Confirmed!</h1>
          </div>
          <div class="content">
            <p>Hi ${data.customerName || 'there'},</p>
            <p>Thank you for your purchase! Your order has been confirmed.</p>

            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <p style="margin: 0 0 10px 0;"><strong>Order Number:</strong> ${data.orderNumber}</p>
              <p style="margin: 0 0 10px 0;"><strong>Product:</strong> ${data.productName}</p>
              <p style="margin: 0;"><strong>Amount:</strong> $${(data.amountCents / 100).toFixed(2)}</p>
            </div>

            ${data.downloadUrl ? `
            <p style="text-align: center;">
              <a href="${data.downloadUrl}" class="button">Download Your Product</a>
            </p>
            <p style="color: #64748b; font-size: 13px; text-align: center;">
              You can also access your downloads from your account dashboard.
            </p>
            ` : ''}

            <p>If you have any questions, please reach out to ${data.creatorName}.</p>
            <p>Thanks for your support!</p>
          </div>
          <div class="footer">
            <p>This order was processed by ${data.creatorName} via StickerNest</p>
            <p>© ${new Date().getFullYear()} StickerNest. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: (data: {
      customerName: string;
      orderNumber: string;
      productName: string;
      amountCents: number;
      downloadUrl?: string;
      creatorName: string;
    }) =>
      `Order Confirmed!\n\n` +
      `Hi ${data.customerName || 'there'},\n\n` +
      `Thank you for your purchase!\n\n` +
      `Order Number: ${data.orderNumber}\n` +
      `Product: ${data.productName}\n` +
      `Amount: $${(data.amountCents / 100).toFixed(2)}\n\n` +
      (data.downloadUrl ? `Download your product: ${data.downloadUrl}\n\n` : '') +
      `Thanks for your support!\n\n` +
      `This order was processed by ${data.creatorName} via StickerNest`,
  },

  creatorOrderNotification: {
    subject: (orderNumber: string) => `New Order: ${orderNumber}`,
    html: (data: {
      creatorName: string;
      orderNumber: string;
      productName: string;
      customerEmail: string;
      amountCents: number;
      dashboardUrl: string;
    }) => `
      <!DOCTYPE html>
      <html>
      <head><style>${BASE_STYLES}</style></head>
      <body>
        <div class="container">
          <div class="header">
            <div class="logo">💰</div>
            <h1>New Order Received!</h1>
          </div>
          <div class="content">
            <p>Hi ${data.creatorName},</p>
            <p>Great news! You have a new order.</p>

            <div class="amount">+$${(data.amountCents / 100).toFixed(2)}</div>

            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <p style="margin: 0 0 10px 0;"><strong>Order Number:</strong> ${data.orderNumber}</p>
              <p style="margin: 0 0 10px 0;"><strong>Product:</strong> ${data.productName}</p>
              <p style="margin: 0;"><strong>Customer:</strong> ${data.customerEmail}</p>
            </div>

            <p style="text-align: center;">
              <a href="${data.dashboardUrl}" class="button">View Order Details</a>
            </p>
          </div>
          <div class="footer">
            <p>Keep creating amazing things!</p>
            <p>© ${new Date().getFullYear()} StickerNest. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: (data: {
      creatorName: string;
      orderNumber: string;
      productName: string;
      customerEmail: string;
      amountCents: number;
      dashboardUrl: string;
    }) =>
      `New Order Received!\n\n` +
      `Hi ${data.creatorName},\n\n` +
      `You have a new order worth $${(data.amountCents / 100).toFixed(2)}!\n\n` +
      `Order Number: ${data.orderNumber}\n` +
      `Product: ${data.productName}\n` +
      `Customer: ${data.customerEmail}\n\n` +
      `View order details: ${data.dashboardUrl}\n\n` +
      `Keep creating amazing things!`,
  },

  paymentFailed: {
    subject: 'Action Required: Payment Failed - StickerNest',
    html: (data: { userName: string; amount?: number; retryUrl?: string }) => `
      <!DOCTYPE html>
      <html>
      <head><style>${BASE_STYLES}</style></head>
      <body>
        <div class="container">
          <div class="header" style="background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);">
            <div class="logo">⚠️</div>
            <h1>Payment Failed</h1>
          </div>
          <div class="content">
            <p>Hi ${data.userName || 'there'},</p>
            <p>We were unable to process your recent payment${data.amount ? ` of $${(data.amount / 100).toFixed(2)}` : ''}.</p>
            <p>This may have happened because:</p>
            <ul>
              <li>Your card was declined</li>
              <li>Your card has expired</li>
              <li>There were insufficient funds</li>
            </ul>
            <p>To avoid service interruption, please update your payment method:</p>
            ${data.retryUrl ? `<p style="text-align: center;"><a href="${data.retryUrl}" class="button">Update Payment Method</a></p>` : ''}
            <p>If you have any questions, please don't hesitate to reach out to our support team.</p>
            <p>Best regards,<br>The StickerNest Team</p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} StickerNest. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: (data: { userName: string; amount?: number; retryUrl?: string }) =>
      `Hi ${data.userName || 'there'},\n\n` +
      `We were unable to process your recent payment${data.amount ? ` of $${(data.amount / 100).toFixed(2)}` : ''}.\n\n` +
      `Please update your payment method to avoid service interruption.\n\n` +
      (data.retryUrl ? `Update here: ${data.retryUrl}\n\n` : '') +
      `Best regards,\nThe StickerNest Team`,
  },

  paymentSuccessful: {
    subject: 'Payment Received - StickerNest',
    html: (data: { userName: string; amount: number; itemName?: string }) => `
      <!DOCTYPE html>
      <html>
      <head><style>${BASE_STYLES}</style></head>
      <body>
        <div class="container">
          <div class="header" style="background: linear-gradient(135deg, #10b981 0%, #059669 100%);">
            <div class="logo">✅</div>
            <h1>Payment Received</h1>
          </div>
          <div class="content">
            <p>Hi ${data.userName || 'there'},</p>
            <p>Thank you for your payment${data.itemName ? ` for "${data.itemName}"` : ''}!</p>
            <div class="amount">$${(data.amount / 100).toFixed(2)}</div>
            <p>Your transaction has been completed successfully.</p>
            <p>Best regards,<br>The StickerNest Team</p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} StickerNest. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: (data: { userName: string; amount: number; itemName?: string }) =>
      `Hi ${data.userName || 'there'},\n\n` +
      `Thank you for your payment${data.itemName ? ` for "${data.itemName}"` : ''}!\n\n` +
      `Amount: $${(data.amount / 100).toFixed(2)}\n\n` +
      `Your transaction has been completed successfully.\n\n` +
      `Best regards,\nThe StickerNest Team`,
  },

  creatorPayout: {
    subject: 'Payout Initiated - StickerNest',
    html: (data: { userName: string; amount: number }) => `
      <!DOCTYPE html>
      <html>
      <head><style>${BASE_STYLES}</style></head>
      <body>
        <div class="container">
          <div class="header">
            <div class="logo">💰</div>
            <h1>Payout Initiated</h1>
          </div>
          <div class="content">
            <p>Hi ${data.userName || 'there'},</p>
            <p>Great news! Your payout has been initiated.</p>
            <div class="amount">$${(data.amount / 100).toFixed(2)}</div>
            <p>The funds should arrive in your bank account within 2-7 business days, depending on your bank.</p>
            <p>Keep creating amazing widgets!</p>
            <p>Best regards,<br>The StickerNest Team</p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} StickerNest. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: (data: { userName: string; amount: number }) =>
      `Hi ${data.userName || 'there'},\n\n` +
      `Great news! Your payout of $${(data.amount / 100).toFixed(2)} has been initiated.\n\n` +
      `The funds should arrive in your bank account within 2-7 business days.\n\n` +
      `Keep creating amazing widgets!\n\n` +
      `Best regards,\nThe StickerNest Team`,
  },
};

// ==================
// Email Service Class
// ==================

class EmailService {
  private enabled: boolean;
  private apiKey: string | null;
  private fromAddress: string;
  private appUrl: string;

  constructor() {
    this.enabled = process.env.EMAIL_ENABLED === 'true';
    this.apiKey = process.env.RESEND_API_KEY || null;
    this.fromAddress = process.env.EMAIL_FROM || 'StickerNest <noreply@stickernest.com>';
    this.appUrl = process.env.APP_URL || 'http://localhost:5173';

    if (this.enabled && !this.apiKey) {
      log.warn('[Email] EMAIL_ENABLED is true but RESEND_API_KEY is not set. Falling back to dev mode.');
      this.enabled = false;
    }
  }

  /**
   * Send an email via Resend API
   */
  async send(options: EmailOptions): Promise<EmailResult> {
    try {
      // Dev mode: Log email instead of sending
      if (!this.enabled || !this.apiKey) {
        log.info('[Email] Dev mode - would send email:', {
          to: options.to,
          subject: options.subject,
        });
        return { success: true, messageId: `dev-${Date.now()}` };
      }

      const payload: ResendEmailPayload = {
        from: this.fromAddress,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
        reply_to: options.replyTo,
      };

      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as ResendResponse;

      if (!response.ok) {
        log.error('[Email] Resend API error:', { status: response.status, error: data.error });
        return {
          success: false,
          error: data.error?.message || 'Failed to send email',
        };
      }

      log.info('[Email] Email sent successfully:', {
        to: options.to,
        subject: options.subject,
        messageId: data.id,
      });

      return { success: true, messageId: data.id };
    } catch (error) {
      log.error('[Email] Failed to send email:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send email',
      };
    }
  }

  /**
   * Send magic link email for customer authentication
   */
  async sendMagicLinkEmail(
    email: string,
    magicLinkUrl: string,
    creatorName: string
  ): Promise<EmailResult> {
    const template = templates.magicLink;
    const data = { magicLinkUrl, creatorName, expiryHours: 24 };

    return this.send({
      to: email,
      subject: template.subject,
      html: template.html(data),
      text: template.text(data),
    });
  }

  /**
   * Send order confirmation to customer
   */
  async sendOrderConfirmation(
    customerEmail: string,
    data: {
      customerName?: string;
      orderNumber: string;
      productName: string;
      amountCents: number;
      downloadUrl?: string;
      creatorName: string;
    }
  ): Promise<EmailResult> {
    const template = templates.orderConfirmation;

    return this.send({
      to: customerEmail,
      subject: template.subject(data.orderNumber),
      html: template.html({ ...data, customerName: data.customerName || 'there' }),
      text: template.text({ ...data, customerName: data.customerName || 'there' }),
    });
  }

  /**
   * Notify creator of a new order
   */
  async sendCreatorOrderNotification(
    creatorEmail: string,
    data: {
      creatorName: string;
      orderNumber: string;
      productName: string;
      customerEmail: string;
      amountCents: number;
    }
  ): Promise<EmailResult> {
    const template = templates.creatorOrderNotification;
    const dashboardUrl = `${this.appUrl}/creator/orders`;

    return this.send({
      to: creatorEmail,
      subject: template.subject(data.orderNumber),
      html: template.html({ ...data, dashboardUrl }),
      text: template.text({ ...data, dashboardUrl }),
    });
  }

  /**
   * Send payment failed notification
   */
  async sendPaymentFailedNotification(
    userId: string,
    options?: { amount?: number; retryUrl?: string }
  ): Promise<EmailResult> {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, username: true },
    });

    if (!user?.email) {
      log.warn('[Email] Cannot send payment failed notification - no email for user', { userId });
      return { success: false, error: 'User email not found' };
    }

    const template = templates.paymentFailed;
    const data = {
      userName: user.username || 'there',
      amount: options?.amount,
      retryUrl: options?.retryUrl || `${this.appUrl}/settings/billing`,
    };

    return this.send({
      to: user.email,
      subject: template.subject,
      html: template.html(data),
      text: template.text(data),
    });
  }

  /**
   * Send payment successful notification
   */
  async sendPaymentSuccessNotification(
    userId: string,
    amount: number,
    itemName?: string
  ): Promise<EmailResult> {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, username: true },
    });

    if (!user?.email) {
      return { success: false, error: 'User email not found' };
    }

    const template = templates.paymentSuccessful;
    const data = {
      userName: user.username || 'there',
      amount,
      itemName,
    };

    return this.send({
      to: user.email,
      subject: template.subject,
      html: template.html(data),
      text: template.text(data),
    });
  }

  /**
   * Send creator payout notification
   */
  async sendCreatorPayoutNotification(
    userId: string,
    amount: number
  ): Promise<EmailResult> {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, username: true },
    });

    if (!user?.email) {
      return { success: false, error: 'User email not found' };
    }

    const template = templates.creatorPayout;
    const data = {
      userName: user.username || 'there',
      amount,
    };

    return this.send({
      to: user.email,
      subject: template.subject,
      html: template.html(data),
      text: template.text(data),
    });
  }
}

// ==================
// Singleton Export
// ==================

export const emailService = new EmailService();
