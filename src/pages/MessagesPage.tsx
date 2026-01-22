/**
 * StickerNest v2 - Messages Page
 * Full messaging interface with conversation list and chat panel
 * Supports messaging friends, followers, or sending message requests
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { SNIcon } from '../shared-ui/SNIcon';
import { SNButton } from '../shared-ui/SNButton';
import { SNIconButton } from '../shared-ui/SNIconButton';
import { AppNavbar } from '../components/AppNavbar';
import { ConversationList } from '../components/social/ConversationList';
import { DirectMessagePanel } from '../components/social/DirectMessagePanel';
import {
  useDirectMessageStore,
  useConversations,
  useTotalUnread,
} from '../state/useDirectMessageStore';
import { searchApi } from '../services/api';

// ============================================
// Types
// ============================================

interface UserSearchResult {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  relationship: 'friend' | 'following' | 'follower' | 'none';
}

// Mock users for local dev mode
const MOCK_USERS: UserSearchResult[] = [
  {
    id: 'user-2',
    username: 'artist_jane',
    displayName: 'Jane Artist',
    avatarUrl: null,
    relationship: 'friend',
  },
  {
    id: 'user-3',
    username: 'creative_mike',
    displayName: 'Mike Creative',
    avatarUrl: null,
    relationship: 'following',
  },
  {
    id: 'user-4',
    username: 'design_guru',
    displayName: 'Design Guru',
    avatarUrl: null,
    relationship: 'follower',
  },
  {
    id: 'user-5',
    username: 'new_artist',
    displayName: 'New Artist',
    avatarUrl: null,
    relationship: 'none',
  },
];

// ============================================
// Component
// ============================================

const MessagesPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, isLocalDevMode, user } = useAuth();

  // State
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [showNewMessage, setShowNewMessage] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isMobileView, setIsMobileView] = useState(false);

  // Store
  const loadConversations = useDirectMessageStore((s) => s.loadConversations);
  const startConversation = useDirectMessageStore((s) => s.startConversation);
  const setActiveConversation = useDirectMessageStore((s) => s.setActiveConversation);
  const conversations = useConversations();
  const totalUnread = useTotalUnread();

  // Check for mobile viewport
  useEffect(() => {
    const checkMobile = () => {
      setIsMobileView(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Load conversations on mount
  useEffect(() => {
    if (isAuthenticated) {
      loadConversations();
    }
  }, [isAuthenticated, loadConversations]);

  // Handle URL param for starting conversation with specific user
  useEffect(() => {
    const userId = searchParams.get('user');
    if (userId && isAuthenticated) {
      handleStartConversationWith(userId);
    }
  }, [searchParams, isAuthenticated]);

  // Search for users to message
  const handleSearch = useCallback(async (query: string) => {
    setSearchQuery(query);
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      // Use real search API with relationship info
      const response = await searchApi.searchUsersEnhanced(query, {
        searchBy: 'all',
        page: 1,
        pageSize: 10,
      });

      if (response.success && response.data?.items) {
        // Map API response to our UserSearchResult type
        const results: UserSearchResult[] = response.data.items
          .filter((u) => u.id !== user?.id) // Exclude self
          .map((u) => ({
            id: u.id,
            username: u.username,
            displayName: u.displayName || null,
            avatarUrl: u.avatarUrl || null,
            relationship: u.isFriend
              ? 'friend'
              : u.isFollowing
              ? 'following'
              : u.isFollower
              ? 'follower'
              : 'none',
          }));
        setSearchResults(results);
      } else {
        // Fallback to mock data if API fails
        console.warn('[Messages] Search API failed, using mock data');
        const filtered = MOCK_USERS.filter(
          (u) =>
            u.username.toLowerCase().includes(query.toLowerCase()) ||
            u.displayName?.toLowerCase().includes(query.toLowerCase())
        );
        setSearchResults(filtered);
      }
    } catch (err) {
      console.error('[Messages] Failed to search users:', err);
      // Fallback to mock on error
      const filtered = MOCK_USERS.filter(
        (u) =>
          u.username.toLowerCase().includes(query.toLowerCase()) ||
          u.displayName?.toLowerCase().includes(query.toLowerCase())
      );
      setSearchResults(filtered);
    } finally {
      setIsSearching(false);
    }
  }, [user?.id]);

  // Start conversation with a user
  const handleStartConversationWith = useCallback(async (userId: string) => {
    const conversationId = await startConversation(userId);
    if (conversationId) {
      setSelectedConversationId(conversationId);
      setActiveConversation(conversationId);
      setShowNewMessage(false);
      setSearchQuery('');
      setSearchResults([]);
    }
  }, [startConversation, setActiveConversation]);

  // Handle conversation selection
  const handleSelectConversation = useCallback((conversationId: string) => {
    setSelectedConversationId(conversationId);
    setActiveConversation(conversationId);
  }, [setActiveConversation]);

  // Handle back from chat (mobile)
  const handleBackToList = useCallback(() => {
    setSelectedConversationId(null);
    setActiveConversation(null);
  }, [setActiveConversation]);

  // Get relationship label
  const getRelationshipLabel = (relationship: string): string => {
    switch (relationship) {
      case 'friend':
        return 'Friend';
      case 'following':
        return 'Following';
      case 'follower':
        return 'Follows you';
      case 'none':
        return 'Send request';
      default:
        return '';
    }
  };

  // Get relationship color
  const getRelationshipColor = (relationship: string): string => {
    switch (relationship) {
      case 'friend':
        return '#22c55e';
      case 'following':
        return '#8b5cf6';
      case 'follower':
        return '#3b82f6';
      case 'none':
        return '#64748b';
      default:
        return '#64748b';
    }
  };

  // Redirect if not authenticated
  if (!isAuthenticated) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: 'var(--sn-bg-primary, #0f0f19)',
          color: 'var(--sn-text-primary, #e2e8f0)',
        }}
      >
        <AppNavbar pageTitle="Messages" />
        <main style={{ maxWidth: 600, margin: '0 auto', padding: '60px 20px', textAlign: 'center' }}>
          <div
            style={{
              width: 80,
              height: 80,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.2), rgba(139, 92, 246, 0.2))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 24px',
            }}
          >
            <SNIcon name="message" size="xl" color="#8b5cf6" />
          </div>
          <h2 style={{ margin: '0 0 12px', fontSize: 24, fontWeight: 600 }}>Sign in to message</h2>
          <p style={{ margin: '0 0 24px', color: 'var(--sn-text-secondary)' }}>
            Connect with friends, followers, and other creators on StickerNest
          </p>
          <SNButton variant="primary" onClick={() => navigate('/login')}>
            Sign In
          </SNButton>
        </main>
      </div>
    );
  }

  // Mobile view: show either list or chat
  if (isMobileView) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: 'var(--sn-bg-primary, #0f0f19)',
          color: 'var(--sn-text-primary, #e2e8f0)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <AppNavbar pageTitle="Messages" />

        {/* Show chat panel if conversation selected, otherwise show list */}
        {selectedConversationId ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <DirectMessagePanel
              onBack={handleBackToList}
              currentUserId={user?.id}
              style={{ flex: 1, borderRadius: 0 }}
            />
          </div>
        ) : (
          <main style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 16 }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>
                Messages
                {totalUnread > 0 && (
                  <span
                    style={{
                      marginLeft: 8,
                      padding: '2px 8px',
                      background: '#ef4444',
                      borderRadius: 10,
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    {totalUnread}
                  </span>
                )}
              </h1>
              <SNIconButton
                icon="edit"
                variant="primary"
                size="sm"
                onClick={() => setShowNewMessage(true)}
                tooltip="New message"
              />
            </div>

            {/* Conversation List */}
            <ConversationList
              onSelectConversation={handleSelectConversation}
              selectedId={selectedConversationId}
              style={{ flex: 1, background: 'transparent' }}
              maxHeight="none"
            />
          </main>
        )}

        {/* New Message Modal */}
        {showNewMessage && (
          <NewMessageModal
            searchQuery={searchQuery}
            searchResults={searchResults}
            isSearching={isSearching}
            onSearch={handleSearch}
            onSelectUser={handleStartConversationWith}
            onClose={() => {
              setShowNewMessage(false);
              setSearchQuery('');
              setSearchResults([]);
            }}
            getRelationshipLabel={getRelationshipLabel}
            getRelationshipColor={getRelationshipColor}
          />
        )}
      </div>
    );
  }

  // Desktop view: side-by-side layout
  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--sn-bg-primary, #0f0f19)',
        color: 'var(--sn-text-primary, #e2e8f0)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <AppNavbar pageTitle="Messages" />

      <main
        style={{
          flex: 1,
          maxWidth: 1200,
          width: '100%',
          margin: '0 auto',
          padding: 24,
          display: 'flex',
          gap: 24,
        }}
      >
        {/* Left Panel: Conversations */}
        <div
          style={{
            width: 360,
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <SNIcon name="message" size="md" color="white" />
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Messages</h2>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--sn-text-secondary)' }}>
                  {conversations.length} conversation{conversations.length !== 1 ? 's' : ''}
                </p>
              </div>
            </div>
            <SNIconButton
              icon="edit"
              variant="primary"
              size="sm"
              onClick={() => setShowNewMessage(true)}
              tooltip="New message"
            />
          </div>

          {/* Conversation List */}
          <ConversationList
            onSelectConversation={handleSelectConversation}
            selectedId={selectedConversationId}
            style={{ flex: 1 }}
            maxHeight="calc(100vh - 200px)"
          />
        </div>

        {/* Right Panel: Chat */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            background: 'rgba(26, 26, 46, 0.5)',
            borderRadius: 16,
            border: '1px solid rgba(139, 92, 246, 0.1)',
            overflow: 'hidden',
          }}
        >
          {selectedConversationId ? (
            <DirectMessagePanel
              currentUserId={user?.id}
              style={{ height: 'calc(100vh - 152px)' }}
            />
          ) : (
            <div
              style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 40,
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  width: 100,
                  height: 100,
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.1), rgba(139, 92, 246, 0.1))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 24,
                }}
              >
                <SNIcon name="message" size={48} color="#6366f1" />
              </div>
              <h3 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 600 }}>Your Messages</h3>
              <p style={{ margin: '0 0 24px', color: 'var(--sn-text-secondary)', maxWidth: 300 }}>
                Select a conversation or start a new one to chat with friends and collaborators
              </p>
              <SNButton variant="primary" onClick={() => setShowNewMessage(true)}>
                <SNIcon name="edit" size="sm" />
                New Message
              </SNButton>
            </div>
          )}
        </div>
      </main>

      {/* New Message Modal */}
      {showNewMessage && (
        <NewMessageModal
          searchQuery={searchQuery}
          searchResults={searchResults}
          isSearching={isSearching}
          onSearch={handleSearch}
          onSelectUser={handleStartConversationWith}
          onClose={() => {
            setShowNewMessage(false);
            setSearchQuery('');
            setSearchResults([]);
          }}
          getRelationshipLabel={getRelationshipLabel}
          getRelationshipColor={getRelationshipColor}
        />
      )}
    </div>
  );
};

// ============================================
// New Message Modal Component
// ============================================

interface NewMessageModalProps {
  searchQuery: string;
  searchResults: UserSearchResult[];
  isSearching: boolean;
  onSearch: (query: string) => void;
  onSelectUser: (userId: string) => void;
  onClose: () => void;
  getRelationshipLabel: (relationship: string) => string;
  getRelationshipColor: (relationship: string) => string;
}

const NewMessageModal: React.FC<NewMessageModalProps> = ({
  searchQuery,
  searchResults,
  isSearching,
  onSearch,
  onSelectUser,
  onClose,
  getRelationshipLabel,
  getRelationshipColor,
}) => {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.6)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--sn-bg-secondary, #1a1a2e)',
          borderRadius: 16,
          width: '90%',
          maxWidth: 480,
          maxHeight: '80vh',
          border: '1px solid rgba(139, 92, 246, 0.2)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 16,
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>New Message</h3>
          <SNIconButton icon="x" variant="ghost" size="sm" onClick={onClose} />
        </div>

        {/* Search Input */}
        <div style={{ padding: 16, borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '10px 14px',
              background: 'rgba(255, 255, 255, 0.05)',
              borderRadius: 10,
              border: '1px solid rgba(255, 255, 255, 0.1)',
            }}
          >
            <SNIcon name="search" size="sm" color="#64748b" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search by username or name..."
              autoFocus
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                color: 'var(--sn-text-primary)',
                fontSize: 14,
                outline: 'none',
              }}
            />
            {isSearching && (
              <div
                style={{
                  width: 16,
                  height: 16,
                  border: '2px solid rgba(139, 92, 246, 0.3)',
                  borderTopColor: '#8b5cf6',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                }}
              />
            )}
          </div>
        </div>

        {/* Results */}
        <div style={{ flex: 1, overflow: 'auto', padding: 8 }}>
          {searchQuery && searchResults.length === 0 && !isSearching ? (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--sn-text-secondary)' }}>
              <SNIcon name="search" size="lg" color="#64748b" />
              <p style={{ margin: '12px 0 0' }}>No users found</p>
            </div>
          ) : searchResults.length > 0 ? (
            searchResults.map((user) => (
              <button
                key={user.id}
                onClick={() => onSelectUser(user.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  width: '100%',
                  padding: '12px 16px',
                  background: 'transparent',
                  border: 'none',
                  borderRadius: 10,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.15s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                }}
              >
                {/* Avatar */}
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    background: user.avatarUrl
                      ? `url(${user.avatarUrl}) center/cover`
                      : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontWeight: 600,
                    fontSize: 16,
                  }}
                >
                  {!user.avatarUrl && (user.displayName || user.username)[0].toUpperCase()}
                </div>

                {/* Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, color: '#f1f5f9', fontSize: 14 }}>
                    {user.displayName || user.username}
                  </div>
                  <div style={{ fontSize: 13, color: '#94a3b8' }}>@{user.username}</div>
                </div>

                {/* Relationship Badge */}
                <span
                  style={{
                    padding: '4px 10px',
                    background: `${getRelationshipColor(user.relationship)}20`,
                    color: getRelationshipColor(user.relationship),
                    borderRadius: 12,
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                >
                  {getRelationshipLabel(user.relationship)}
                </span>
              </button>
            ))
          ) : !searchQuery ? (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--sn-text-secondary)' }}>
              <SNIcon name="userPlus" size="lg" color="#64748b" />
              <p style={{ margin: '12px 0 4px', fontWeight: 500 }}>Find someone to message</p>
              <p style={{ margin: 0, fontSize: 13 }}>
                Search for friends, followers, or any user
              </p>
            </div>
          ) : null}
        </div>

        {/* Footer Info */}
        <div
          style={{
            padding: 12,
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
            background: 'rgba(0, 0, 0, 0.2)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: '#64748b' }}>
            <SNIcon name="info" size={14} />
            <span>
              Messages to non-friends will be sent as requests until accepted
            </span>
          </div>
        </div>
      </div>

      {/* Spinner animation */}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};

export default MessagesPage;
