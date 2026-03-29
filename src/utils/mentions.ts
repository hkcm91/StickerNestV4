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
const MENTION_REGEX = /@([a-zA-Z0-9_]{1,30})\b/g;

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

// ============================================
// Segmentation Functions
// ============================================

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
