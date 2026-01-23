/**
 * StickerNest v2 - Mention Utilities
 * Parse, extract, and render @mentions in text content
 */

import { supabaseClient, isLocalDevMode } from '../services/supabaseClient';

// ============================================
// Types
// ============================================

export interface ParsedMention {
  /** The raw mention text including @ symbol */
  raw: string;
  /** The username without @ symbol */
  username: string;
  /** Start index in the original text */
  startIndex: number;
  /** End index in the original text */
  endIndex: number;
}

export interface ResolvedMention extends ParsedMention {
  /** User ID if found */
  userId: string | null;
  /** Whether the user exists */
  exists: boolean;
  /** Display name if available */
  displayName: string | null;
}

export interface MentionSegment {
  type: 'text' | 'mention';
  content: string;
  /** Only present for mention segments */
  mention?: ResolvedMention;
}

// ============================================
// Constants
// ============================================

/** Regex to match @username mentions */
export const MENTION_REGEX = /@([a-zA-Z0-9_]{1,30})\b/g;

/** Regex for single mention validation */
export const SINGLE_MENTION_REGEX = /^@([a-zA-Z0-9_]{1,30})$/;

// ============================================
// Parsing Functions
// ============================================

/**
 * Extract all @mentions from text
 *
 * @example
 * const mentions = extractMentions('Hey @alice and @bob!');
 * // [{ raw: '@alice', username: 'alice', startIndex: 4, endIndex: 10 }, ...]
 */
export function extractMentions(text: string): ParsedMention[] {
  const mentions: ParsedMention[] = [];
  const regex = new RegExp(MENTION_REGEX.source, 'g');

  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    mentions.push({
      raw: match[0],
      username: match[1],
      startIndex: match.index,
      endIndex: match.index + match[0].length,
    });
  }

  return mentions;
}

/**
 * Get unique usernames from mentions
 */
export function getUniqueMentionedUsernames(text: string): string[] {
  const mentions = extractMentions(text);
  return [...new Set(mentions.map((m) => m.username.toLowerCase()))];
}

/**
 * Check if text contains any mentions
 */
export function hasMentions(text: string): boolean {
  return MENTION_REGEX.test(text);
}

/**
 * Count mentions in text
 */
export function countMentions(text: string): number {
  return extractMentions(text).length;
}

// ============================================
// Resolution Functions
// ============================================

/**
 * Resolve mentions to user IDs by looking up usernames
 *
 * @example
 * const resolved = await resolveMentions('Hey @alice!');
 * // [{ raw: '@alice', username: 'alice', userId: '...', exists: true, ... }]
 */
export async function resolveMentions(text: string): Promise<ResolvedMention[]> {
  const parsed = extractMentions(text);
  if (parsed.length === 0) return [];

  // Get unique usernames
  const usernames = [...new Set(parsed.map((m) => m.username.toLowerCase()))];

  // Mock data for local dev
  if (isLocalDevMode || !supabaseClient) {
    const mockUsers: Record<string, { id: string; displayName: string }> = {
      alice: { id: 'user-alice', displayName: 'Alice Wonder' },
      bob: { id: 'user-bob', displayName: 'Bob Builder' },
      charlie: { id: 'user-charlie', displayName: 'Charlie Day' },
    };

    return parsed.map((mention) => ({
      ...mention,
      userId: mockUsers[mention.username.toLowerCase()]?.id || null,
      exists: !!mockUsers[mention.username.toLowerCase()],
      displayName: mockUsers[mention.username.toLowerCase()]?.displayName || null,
    }));
  }

  // Look up users by username
  const { data: users, error } = await supabaseClient
    .from('profiles')
    .select('id, username, display_name')
    .in('username', usernames);

  if (error) {
    // Table might not exist - handle gracefully
    console.warn('[Mentions] Profiles table not available:', error.message);
    return parsed.map((mention) => ({
      ...mention,
      userId: null,
      exists: false,
      displayName: null,
    }));
  }

  // Create lookup map
  const userMap = new Map(
    users?.map((u) => [
      u.username.toLowerCase(),
      { id: u.id, displayName: u.display_name },
    ]) || []
  );

  // Resolve each mention
  return parsed.map((mention) => {
    const user = userMap.get(mention.username.toLowerCase());
    return {
      ...mention,
      userId: user?.id || null,
      exists: !!user,
      displayName: user?.displayName || null,
    };
  });
}

/**
 * Get user IDs from resolved mentions (only existing users)
 */
export function getMentionedUserIds(resolved: ResolvedMention[]): string[] {
  return resolved.filter((m) => m.exists && m.userId).map((m) => m.userId!);
}

// ============================================
// Segmentation Functions
// ============================================

/**
 * Split text into segments of plain text and mentions
 * Useful for rendering text with clickable mention links
 *
 * @example
 * const segments = await segmentTextWithMentions('Hey @alice, how are you?');
 * // [
 * //   { type: 'text', content: 'Hey ' },
 * //   { type: 'mention', content: '@alice', mention: { ... } },
 * //   { type: 'text', content: ', how are you?' }
 * // ]
 */
export async function segmentTextWithMentions(text: string): Promise<MentionSegment[]> {
  const resolved = await resolveMentions(text);
  if (resolved.length === 0) {
    return [{ type: 'text', content: text }];
  }

  const segments: MentionSegment[] = [];
  let lastIndex = 0;

  for (const mention of resolved) {
    // Add text before this mention
    if (mention.startIndex > lastIndex) {
      segments.push({
        type: 'text',
        content: text.slice(lastIndex, mention.startIndex),
      });
    }

    // Add the mention
    segments.push({
      type: 'mention',
      content: mention.raw,
      mention,
    });

    lastIndex = mention.endIndex;
  }

  // Add remaining text after last mention
  if (lastIndex < text.length) {
    segments.push({
      type: 'text',
      content: text.slice(lastIndex),
    });
  }

  return segments;
}

/**
 * Synchronous version for pre-resolved mentions
 */
export function segmentTextWithResolvedMentions(
  text: string,
  resolved: ResolvedMention[]
): MentionSegment[] {
  if (resolved.length === 0) {
    return [{ type: 'text', content: text }];
  }

  const segments: MentionSegment[] = [];
  let lastIndex = 0;

  // Sort by start index to process in order
  const sorted = [...resolved].sort((a, b) => a.startIndex - b.startIndex);

  for (const mention of sorted) {
    if (mention.startIndex > lastIndex) {
      segments.push({
        type: 'text',
        content: text.slice(lastIndex, mention.startIndex),
      });
    }

    segments.push({
      type: 'mention',
      content: mention.raw,
      mention,
    });

    lastIndex = mention.endIndex;
  }

  if (lastIndex < text.length) {
    segments.push({
      type: 'text',
      content: text.slice(lastIndex),
    });
  }

  return segments;
}

// ============================================
// Notification Functions
// ============================================

/**
 * Create mention notifications for a piece of content
 *
 * @param content The text content with mentions
 * @param actorId The user who created the content
 * @param targetType The type of content (comment, message, etc.)
 * @param targetId The ID of the content
 */
export async function createMentionNotifications(
  content: string,
  actorId: string,
  targetType: string,
  targetId: string
): Promise<void> {
  if (isLocalDevMode || !supabaseClient) {
    console.log('[Mentions] Mock: Would create notifications for mentions in:', content);
    return;
  }

  const resolved = await resolveMentions(content);
  const userIds = getMentionedUserIds(resolved);

  // Filter out self-mentions
  const recipientIds = userIds.filter((id) => id !== actorId);
  if (recipientIds.length === 0) return;

  // Create notifications
  const notifications = recipientIds.map((recipientId) => ({
    recipient_id: recipientId,
    actor_id: actorId,
    type: 'mention',
    metadata: {
      target_type: targetType,
      target_id: targetId,
      preview: content.substring(0, 100),
    },
  }));

  const { error } = await supabaseClient
    .from('notifications')
    .insert(notifications);

  if (error) {
    console.error('[Mentions] Failed to create notifications:', error);
  }
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Convert @username mentions to profile links (markdown)
 */
export function mentionsToMarkdown(text: string): string {
  return text.replace(MENTION_REGEX, '[@$1](/profile/$1)');
}

/**
 * Convert @username mentions to HTML links
 */
export function mentionsToHtml(text: string, baseUrl = '/profile/'): string {
  return text.replace(
    MENTION_REGEX,
    `<a href="${baseUrl}$1" class="mention">@$1</a>`
  );
}

/**
 * Strip all mentions from text
 */
export function stripMentions(text: string): string {
  return text.replace(MENTION_REGEX, '').trim();
}

/**
 * Replace mention usernames with display names
 */
export function replaceMentionsWithDisplayNames(
  text: string,
  resolved: ResolvedMention[]
): string {
  let result = text;

  // Process in reverse order to preserve indices
  const sorted = [...resolved].sort((a, b) => b.startIndex - a.startIndex);

  for (const mention of sorted) {
    if (mention.exists && mention.displayName) {
      result =
        result.slice(0, mention.startIndex) +
        `@${mention.displayName}` +
        result.slice(mention.endIndex);
    }
  }

  return result;
}
