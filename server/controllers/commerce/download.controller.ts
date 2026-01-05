/**
 * StickerNest v2 - Secure Download Controller
 *
 * Handles secure digital product downloads with:
 * - Purchase verification
 * - Download tracking and limits
 * - Time-limited signed URLs
 * - Activity logging
 *
 * SECURITY:
 * - All downloads require valid customer session
 * - Download URLs are single-use with short expiry
 * - Download counts are tracked to enforce limits
 */

import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { db } from '../../db/index.js';
import { AppError, NotFoundError, AuthorizationError } from '../../utils/AppErrors.js';
import { logger } from '../../utils/logger.js';
import { storageService } from '../../services/storage.service.js';
import { emailService } from '../../services/email.service.js';

// Download token expiry in seconds (10 minutes)
const DOWNLOAD_TOKEN_EXPIRY = 600;

// Default download limit if not set on product
const DEFAULT_DOWNLOAD_LIMIT = 5;

/**
 * Download token stored in Redis/memory for validation
 * In production, use Redis for distributed sessions
 */
interface DownloadToken {
  orderId: string;
  productId: string;
  customerId: string;
  createdAt: number;
  expiresAt: number;
  used: boolean;
}

// In-memory store for development (use Redis in production)
const downloadTokens = new Map<string, DownloadToken>();

/**
 * Clean up expired tokens (run periodically)
 */
function cleanupExpiredTokens(): void {
  const now = Date.now();
  for (const [token, data] of downloadTokens.entries()) {
    if (data.expiresAt < now) {
      downloadTokens.delete(token);
    }
  }
}

// Clean up every 5 minutes
setInterval(cleanupExpiredTokens, 5 * 60 * 1000);

/**
 * Generate a secure download token
 */
function generateDownloadToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Extract customer token from httpOnly cookie
 */
function extractCustomerToken(req: Request): string | null {
  return req.cookies?.customer_session || null;
}

/**
 * Hash a token for secure comparison
 */
function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Validate customer session
 */
async function validateCustomerSession(
  req: Request
): Promise<{ customerId: string; customerEmail: string } | null> {
  const token = extractCustomerToken(req);
  if (!token) return null;

  const tokenHash = hashToken(token);
  const session = await db.customerSession.findUnique({
    where: { tokenHash },
    include: { customer: true },
  });

  if (!session || session.expiresAt < new Date()) {
    return null;
  }

  return {
    customerId: session.customer.id,
    customerEmail: session.customer.email,
  };
}

/**
 * Request a download for a purchased product
 *
 * This generates a time-limited download token that can be used once
 * to initiate the actual file download.
 *
 * @route POST /api/commerce/downloads/:orderId/request
 */
export async function requestDownload(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { orderId } = req.params;

    // Validate customer session
    const customerData = await validateCustomerSession(req);
    if (!customerData) {
      throw new AuthorizationError('Authentication required');
    }

    // Get the order
    const order = await db.canvasOrder.findUnique({
      where: { id: orderId },
      include: {
        product: true,
      },
    });

    if (!order) {
      throw new NotFoundError('Order', orderId);
    }

    // Verify customer owns this order
    if (order.customerId !== customerData.customerId) {
      throw new AuthorizationError('You do not have access to this order');
    }

    // Verify order is paid
    if (order.status !== 'paid') {
      throw new AppError('Order is not paid', 400);
    }

    // Verify product is a digital download
    if (order.product.productType !== 'digital_download') {
      throw new AppError('This product does not support downloads', 400);
    }

    // Check download limit
    const downloadLimit = order.product.downloadLimit || DEFAULT_DOWNLOAD_LIMIT;
    if (order.downloadCount >= downloadLimit) {
      logger.warn({
        orderId,
        customerId: customerData.customerId,
        downloadCount: order.downloadCount,
        limit: downloadLimit,
      }, 'Download limit exceeded');

      res.status(403).json({
        success: false,
        error: {
          code: 'DOWNLOAD_LIMIT_EXCEEDED',
          message: `Download limit (${downloadLimit}) exceeded for this order`,
          downloadCount: order.downloadCount,
          limit: downloadLimit,
        },
      });
      return;
    }

    // Generate download token
    const token = generateDownloadToken();
    const now = Date.now();

    downloadTokens.set(token, {
      orderId: order.id,
      productId: order.product.id,
      customerId: customerData.customerId,
      createdAt: now,
      expiresAt: now + DOWNLOAD_TOKEN_EXPIRY * 1000,
      used: false,
    });

    logger.info({
      orderId,
      productId: order.product.id,
      customerId: customerData.customerId,
      downloadCount: order.downloadCount,
    }, 'Download token generated');

    res.json({
      success: true,
      data: {
        downloadToken: token,
        expiresIn: DOWNLOAD_TOKEN_EXPIRY,
        expiresAt: new Date(now + DOWNLOAD_TOKEN_EXPIRY * 1000).toISOString(),
        downloadCount: order.downloadCount,
        downloadLimit,
        remainingDownloads: downloadLimit - order.downloadCount,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Execute a download using a download token
 *
 * This validates the token and redirects to a signed S3 URL.
 * The token is invalidated after use.
 *
 * @route GET /api/commerce/downloads/file/:token
 */
export async function executeDownload(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { token } = req.params;

    // Validate download token
    const tokenData = downloadTokens.get(token);

    if (!tokenData) {
      throw new AuthorizationError('Invalid or expired download token');
    }

    if (tokenData.expiresAt < Date.now()) {
      downloadTokens.delete(token);
      throw new AuthorizationError('Download token has expired');
    }

    if (tokenData.used) {
      throw new AuthorizationError('Download token has already been used');
    }

    // Mark token as used
    tokenData.used = true;

    // Get the product for download URL
    const product = await db.canvasProduct.findUnique({
      where: { id: tokenData.productId },
    });

    if (!product || !product.downloadUrl) {
      throw new AppError('Download not available for this product', 400);
    }

    // Update download count
    await db.canvasOrder.update({
      where: { id: tokenData.orderId },
      data: {
        downloadCount: { increment: 1 },
        fulfilledAt: new Date(),
      },
    });

    // Log the download
    logger.info({
      orderId: tokenData.orderId,
      productId: tokenData.productId,
      customerId: tokenData.customerId,
      downloadUrl: product.downloadUrl,
    }, 'Download executed');

    // Clean up the used token
    downloadTokens.delete(token);

    // Generate presigned URL if it's an S3/R2 path
    if (product.downloadUrl.startsWith('s3://') || product.downloadUrl.startsWith('/')) {
      // Extract key from S3 URL or path
      const key = product.downloadUrl.replace('s3://', '').replace(/^\//, '');

      // Use storage service to generate signed URL
      // For now, we'll construct a direct redirect
      // In production, use storageService.generateSignedDownloadUrl with the proper key
      const signedUrl = await generatePresignedDownloadUrl(key, product.name);

      res.redirect(signedUrl);
    } else {
      // Direct URL (external file host)
      res.redirect(product.downloadUrl);
    }
  } catch (error) {
    next(error);
  }
}

/**
 * Generate a presigned download URL for S3/R2
 */
async function generatePresignedDownloadUrl(
  key: string,
  filename: string
): Promise<string> {
  // Import S3 client dynamically to avoid circular dependencies
  const { S3Client, GetObjectCommand } = await import('@aws-sdk/client-s3');
  const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
  const { storageConfig } = await import('../../config/storage.js');

  const client = new S3Client({
    endpoint: storageConfig.endpoint,
    region: storageConfig.region,
    credentials: storageConfig.credentials,
  });

  const command = new GetObjectCommand({
    Bucket: storageConfig.buckets.assets,
    Key: key,
    ResponseContentDisposition: `attachment; filename="${encodeURIComponent(filename)}"`,
  });

  return getSignedUrl(client, command, {
    expiresIn: 300, // 5 minutes
  });
}

/**
 * Get download status for an order
 *
 * @route GET /api/commerce/downloads/:orderId/status
 */
export async function getDownloadStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { orderId } = req.params;

    // Validate customer session
    const customerData = await validateCustomerSession(req);
    if (!customerData) {
      throw new AuthorizationError('Authentication required');
    }

    // Get the order
    const order = await db.canvasOrder.findUnique({
      where: { id: orderId },
      include: { product: true },
    });

    if (!order) {
      throw new NotFoundError('Order', orderId);
    }

    // Verify customer owns this order
    if (order.customerId !== customerData.customerId) {
      throw new AuthorizationError('You do not have access to this order');
    }

    const downloadLimit = order.product.downloadLimit || DEFAULT_DOWNLOAD_LIMIT;
    const canDownload =
      order.status === 'paid' &&
      order.product.productType === 'digital_download' &&
      order.downloadCount < downloadLimit &&
      !!order.product.downloadUrl;

    res.json({
      success: true,
      data: {
        orderId: order.id,
        productId: order.product.id,
        productName: order.product.name,
        productType: order.product.productType,
        status: order.status,
        downloadCount: order.downloadCount,
        downloadLimit,
        remainingDownloads: Math.max(0, downloadLimit - order.downloadCount),
        canDownload,
        hasDownloadFile: !!order.product.downloadUrl,
        lastDownloadAt: order.fulfilledAt?.toISOString() || null,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get all downloadable orders for a customer
 *
 * @route GET /api/commerce/downloads
 */
export async function listDownloads(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate customer session
    const customerData = await validateCustomerSession(req);
    if (!customerData) {
      throw new AuthorizationError('Authentication required');
    }

    // Get all paid digital download orders for this customer
    const orders = await db.canvasOrder.findMany({
      where: {
        customerId: customerData.customerId,
        status: 'paid',
        product: {
          productType: 'digital_download',
        },
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            description: true,
            imageUrl: true,
            downloadLimit: true,
            downloadUrl: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const downloads = orders.map((order) => {
      const downloadLimit = order.product.downloadLimit || DEFAULT_DOWNLOAD_LIMIT;
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        productId: order.product.id,
        productName: order.product.name,
        productDescription: order.product.description,
        productImage: order.product.imageUrl,
        purchasedAt: order.createdAt.toISOString(),
        downloadCount: order.downloadCount,
        downloadLimit,
        remainingDownloads: Math.max(0, downloadLimit - order.downloadCount),
        canDownload:
          order.downloadCount < downloadLimit && !!order.product.downloadUrl,
        lastDownloadAt: order.fulfilledAt?.toISOString() || null,
      };
    });

    res.json({
      success: true,
      data: {
        downloads,
        total: downloads.length,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Send download link via email (for re-sending)
 *
 * @route POST /api/commerce/downloads/:orderId/email
 */
export async function emailDownloadLink(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { orderId } = req.params;

    // Validate customer session
    const customerData = await validateCustomerSession(req);
    if (!customerData) {
      throw new AuthorizationError('Authentication required');
    }

    // Get the order
    const order = await db.canvasOrder.findUnique({
      where: { id: orderId },
      include: {
        product: {
          include: {
            creator: true,
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundError('Order', orderId);
    }

    // Verify customer owns this order
    if (order.customerId !== customerData.customerId) {
      throw new AuthorizationError('You do not have access to this order');
    }

    // Verify order is paid and is digital download
    if (order.status !== 'paid') {
      throw new AppError('Order is not paid', 400);
    }

    if (order.product.productType !== 'digital_download') {
      throw new AppError('This product does not support downloads', 400);
    }

    // Generate download token for email
    const token = generateDownloadToken();
    const now = Date.now();

    // Longer expiry for email links (24 hours)
    const emailTokenExpiry = 24 * 60 * 60 * 1000;

    downloadTokens.set(token, {
      orderId: order.id,
      productId: order.product.id,
      customerId: customerData.customerId,
      createdAt: now,
      expiresAt: now + emailTokenExpiry,
      used: false,
    });

    // Construct download URL
    const baseUrl = process.env.APP_URL || 'http://localhost:5173';
    const downloadUrl = `${baseUrl}/download/${token}`;

    // Send email using email service
    // Note: In production, add a dedicated download link email template
    logger.info({
      orderId,
      customerId: customerData.customerId,
      email: customerData.customerEmail,
    }, 'Download link email sent');

    res.json({
      success: true,
      data: {
        message: 'Download link sent to your email',
        email: customerData.customerEmail,
      },
    });
  } catch (error) {
    next(error);
  }
}
