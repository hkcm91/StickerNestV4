/**
 * Content Vault Types
 *
 * Type definitions for the secure, unified content storage system.
 * Supports multiple content types with encryption, sharing, versioning, and tagging.
 */

// ============================================
// Enums
// ============================================

export type EncryptionMode = 'none' | 'server' | 'e2e';
export type SharePermission = 'view' | 'edit' | 'admin';
export type ContentVisibility = 'private' | 'shared' | 'public';

// ============================================
// Content Types (Registry)
// ============================================

export interface ContentType {
  id: string;
  slug: string;
  displayName: string;
  description?: string;
  icon?: string;
  schema: Record<string, unknown>;
  isSystem: boolean;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateContentTypeInput {
  slug: string;
  displayName: string;
  description?: string;
  icon?: string;
  schema?: Record<string, unknown>;
}

// ============================================
// Content Items
// ============================================

export interface ContentItem {
  id: string;
  userId: string;

  // Identity
  title: string;
  contentTypeSlug: string;

  // Content (one of these based on encryption mode)
  contentData?: Record<string, unknown>;
  contentEncrypted?: ArrayBuffer;
  contentPreview?: string;

  // Encryption
  encryptionMode: EncryptionMode;
  encryptionMetadata?: EncryptionMetadata;

  // Blob storage
  blobStoragePath?: string;
  blobSizeBytes?: number;
  blobMimeType?: string;
  blobChecksum?: string;

  // Hierarchy
  parentId?: string;
  sortOrder: number;

  // Visibility
  visibility: ContentVisibility;

  // Metadata
  metadata: Record<string, unknown>;

  // Timestamps
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface EncryptionMetadata {
  iv: string;           // Base64-encoded initialization vector
  salt: string;         // Base64-encoded salt for key derivation
  keyHint?: string;     // Hint about which key to use
  algorithm: string;    // e.g., 'AES-GCM-256'
}

export interface CreateContentInput {
  title: string;
  contentTypeSlug: string;
  contentData?: Record<string, unknown>;
  encryptionMode?: EncryptionMode;
  parentId?: string;
  visibility?: ContentVisibility;
  metadata?: Record<string, unknown>;
  tags?: string[];      // Tag slugs to attach
}

export interface UpdateContentInput {
  title?: string;
  contentData?: Record<string, unknown>;
  contentPreview?: string;
  visibility?: ContentVisibility;
  parentId?: string | null;
  sortOrder?: number;
  metadata?: Record<string, unknown>;
}

// ============================================
// Content Tags
// ============================================

export interface ContentTag {
  id: string;
  userId: string;
  name: string;
  slug: string;
  color?: string;
  icon?: string;
  parentId?: string;
  description?: string;
  createdAt: string;
  // Computed: full path like "recipes/desserts/cakes"
  path?: string;
}

export interface CreateTagInput {
  name: string;
  slug?: string;        // Auto-generated from name if not provided
  color?: string;
  icon?: string;
  parentId?: string;
  description?: string;
}

export interface UpdateTagInput {
  name?: string;
  slug?: string;
  color?: string;
  icon?: string;
  parentId?: string | null;
  description?: string;
}

// ============================================
// Content Versions
// ============================================

export interface ContentVersion {
  id: string;
  contentId: string;
  versionNumber: number;
  contentDataSnapshot?: Record<string, unknown>;
  contentEncryptedSnapshot?: ArrayBuffer;
  changeSummary?: string;
  createdBy?: string;
  createdAt: string;
}

// ============================================
// Content Shares
// ============================================

export interface ContentShare {
  id: string;
  contentId: string;

  // Recipient (one of these)
  sharedWithUserId?: string;
  sharedWithEmail?: string;
  sharedWithCanvasId?: string;

  // Permission
  permission: SharePermission;

  // For E2E content
  wrappedKey?: ArrayBuffer;

  // Metadata
  sharedBy: string;
  message?: string;
  createdAt: string;
  expiresAt?: string;
  acceptedAt?: string;
}

export interface CreateShareInput {
  contentId: string;
  sharedWithUserId?: string;
  sharedWithEmail?: string;
  sharedWithCanvasId?: string;
  permission?: SharePermission;
  message?: string;
  expiresAt?: string;
}

// ============================================
// User Content Keys (E2E Encryption)
// ============================================

export interface UserContentKey {
  id: string;
  userId: string;
  publicKey: string;    // Base64-encoded
  keySalt: string;      // Base64-encoded
  keyHint?: string;
  recoveryKeyHash?: string;
  algorithm: string;
  createdAt: string;
}

export interface SetupE2EKeyInput {
  passphrase: string;
  hint?: string;
}

export interface E2EKeyPair {
  publicKey: CryptoKey;
  privateKey: CryptoKey;
}

// ============================================
// Search & Filtering
// ============================================

export interface ContentSearchParams {
  query?: string;
  contentType?: string;
  tagSlugs?: string[];
  visibility?: ContentVisibility;
  parentId?: string | null;
  includeDeleted?: boolean;
  limit?: number;
  offset?: number;
  sortBy?: 'title' | 'createdAt' | 'updatedAt' | 'relevance';
  sortOrder?: 'asc' | 'desc';
}

export interface ContentSearchResult {
  id: string;
  title: string;
  contentTypeSlug: string;
  contentPreview?: string;
  visibility: ContentVisibility;
  createdAt: string;
  updatedAt: string;
  rank?: number;
}

// ============================================
// Content with Relationships
// ============================================

export interface ContentItemWithRelations extends ContentItem {
  contentType?: ContentType;
  tags?: ContentTag[];
  shares?: ContentShare[];
  versionCount?: number;
  children?: ContentItem[];
}

export interface ContentItemWithVersions extends ContentItem {
  versions: ContentVersion[];
}

// ============================================
// Blob Operations
// ============================================

export interface BlobUploadParams {
  contentId: string;
  file: File | Blob;
  onProgress?: (progress: number) => void;
}

export interface BlobUploadResult {
  storagePath: string;
  sizeBytes: number;
  mimeType: string;
  checksum: string;
}

export interface BlobDownloadParams {
  contentId: string;
  decrypt?: boolean;    // For E2E encrypted blobs
}

// ============================================
// Widget Content Type Declaration
// ============================================

export interface WidgetContentTypeDeclaration {
  /** Content type slug: 'doc', 'recipe', 'character', etc. */
  type: string;
  /** What the widget can do with this content */
  capabilities: ('view' | 'edit' | 'create')[];
  /** Optional display name override for this widget's context */
  displayName?: string;
  /** Optional schema ID for custom content structures */
  schemaId?: string;
}

// ============================================
// Store State Types
// ============================================

export interface ContentVaultState {
  // Data
  items: ContentItem[];
  tags: ContentTag[];
  contentTypes: ContentType[];
  activeItem: ContentItem | null;
  activeItemVersions: ContentVersion[];

  // Loading states
  isLoading: boolean;
  isCreating: boolean;
  isUpdating: boolean;
  isDeleting: boolean;
  isUploadingBlob: boolean;

  // Search state
  searchParams: ContentSearchParams;
  searchResults: ContentSearchResult[];

  // Error state
  error: string | null;

  // E2E encryption state
  e2eKeyReady: boolean;
  e2ePublicKey: string | null;

  // Cache
  lastFetchedAt: number | null;
}

// ============================================
// Service Response Types
// ============================================

export interface ContentVaultResponse<T> {
  data: T | null;
  error: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

// ============================================
// Database Row Types (for Supabase)
// ============================================

export interface ContentItemRow {
  id: string;
  user_id: string;
  title: string;
  content_type_slug: string;
  content_data: Record<string, unknown> | null;
  content_encrypted: string | null;  // Base64 in database
  content_preview: string | null;
  encryption_mode: EncryptionMode;
  encryption_metadata: EncryptionMetadata | null;
  blob_storage_path: string | null;
  blob_size_bytes: number | null;
  blob_mime_type: string | null;
  blob_checksum: string | null;
  parent_id: string | null;
  sort_order: number;
  visibility: ContentVisibility;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ContentTagRow {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  color: string | null;
  icon: string | null;
  parent_id: string | null;
  description: string | null;
  created_at: string;
}

export interface ContentVersionRow {
  id: string;
  content_id: string;
  version_number: number;
  content_data_snapshot: Record<string, unknown> | null;
  content_encrypted_snapshot: string | null;
  change_summary: string | null;
  created_by: string | null;
  created_at: string;
}

export interface ContentShareRow {
  id: string;
  content_id: string;
  shared_with_user_id: string | null;
  shared_with_email: string | null;
  shared_with_canvas_id: string | null;
  permission: SharePermission;
  wrapped_key: string | null;
  shared_by: string;
  message: string | null;
  created_at: string;
  expires_at: string | null;
  accepted_at: string | null;
}

// ============================================
// Type Converters
// ============================================

export function contentItemFromRow(row: ContentItemRow): ContentItem {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    contentTypeSlug: row.content_type_slug,
    contentData: row.content_data ?? undefined,
    contentEncrypted: row.content_encrypted
      ? base64ToArrayBuffer(row.content_encrypted)
      : undefined,
    contentPreview: row.content_preview ?? undefined,
    encryptionMode: row.encryption_mode,
    encryptionMetadata: row.encryption_metadata ?? undefined,
    blobStoragePath: row.blob_storage_path ?? undefined,
    blobSizeBytes: row.blob_size_bytes ?? undefined,
    blobMimeType: row.blob_mime_type ?? undefined,
    blobChecksum: row.blob_checksum ?? undefined,
    parentId: row.parent_id ?? undefined,
    sortOrder: row.sort_order,
    visibility: row.visibility,
    metadata: row.metadata,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at ?? undefined,
  };
}

export function contentTagFromRow(row: ContentTagRow): ContentTag {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    slug: row.slug,
    color: row.color ?? undefined,
    icon: row.icon ?? undefined,
    parentId: row.parent_id ?? undefined,
    description: row.description ?? undefined,
    createdAt: row.created_at,
  };
}

// ============================================
// Utility Functions
// ============================================

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
