/**
 * ProfileHeader Component
 * Full profile header with banner, avatar, stats, and actions
 * Includes social integrations: DM, Block, Followers modal, Friend badge
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { useToast } from '../../shared-ui/SNToast';
import type { PublicProfile } from '../../types/profile';
import { UserAvatar } from './UserAvatar';
import { ProfileStats } from './ProfileStats';
import { FollowButton } from './FollowButton';
import { ShareModal } from './ShareModal';
import { FollowersListModal } from '../social/FollowersListModal';
import { BlockUserPanel } from '../social/BlockUserPanel';
import { FriendshipToast } from '../social/FriendshipToast';
import { useDirectMessageStore } from '../../state/useDirectMessageStore';
import { usePublicProfileStore } from '../../state/usePublicProfileStore';
import { useFriendshipNotifications, type FriendshipEvent } from '../../hooks/useFriendshipNotifications';
import { checkAreFriends } from '../../hooks/useFriends';
import { useAuth } from '../../contexts/AuthContext';

interface ProfileHeaderProps {
  profile: PublicProfile;
  isOwnProfile: boolean;
  isFollowing: boolean;
  followLoading: boolean;
  onFollowToggle: () => void;
  onSearchClick?: () => void;
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  profile,
  isOwnProfile,
  isFollowing,
  followLoading,
  onFollowToggle,
  onSearchClick,
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  // Modal states
  const [showShareModal, setShowShareModal] = useState(false);
  const [showFollowersModal, setShowFollowersModal] = useState(false);
  const [followersModalMode, setFollowersModalMode] = useState<'followers' | 'following'>('followers');
  const [showBlockPanel, setShowBlockPanel] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  // Friend status
  const [isFriend, setIsFriend] = useState(false);

  // Friendship toast state
  const [friendshipToast, setFriendshipToast] = useState<FriendshipEvent | null>(null);

  // DM store
  const startConversation = useDirectMessageStore((s) => s.startConversation);
  const [isStartingDM, setIsStartingDM] = useState(false);

  // Subscribe to follow errors from the store
  const followError = usePublicProfileStore((s) => s.error);
  const clearError = usePublicProfileStore((s) => s.clearError);

  // Show toast when follow error occurs
  useEffect(() => {
    if (followError) {
      toast.error(followError, { title: 'Follow Failed' });
      clearError();
    }
  }, [followError, toast, clearError]);

  // Check friend status on mount
  useEffect(() => {
    if (!isOwnProfile && user?.id && profile.id) {
      checkAreFriends(user.id, profile.id).then(setIsFriend);
    }
  }, [isOwnProfile, user?.id, profile.id]);

  // Close more menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    if (showMoreMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showMoreMenu]);

  // Handle friendship notifications
  const handleNewFriend = useCallback((event: FriendshipEvent) => {
    if (event.friendId === profile.id) {
      setIsFriend(true);
      setFriendshipToast({
        ...event,
        friendDisplayName: profile.displayName,
        friendAvatarUrl: profile.avatarUrl,
      });
    }
  }, [profile.id, profile.displayName, profile.avatarUrl]);

  const handleLostFriend = useCallback((event: FriendshipEvent) => {
    if (event.friendId === profile.id) {
      setIsFriend(false);
    }
  }, [profile.id]);

  // Subscribe to friendship events
  useFriendshipNotifications({
    userId: user?.id || '',
    onNewFriend: handleNewFriend,
    onLostFriend: handleLostFriend,
  });

  // Handle DM button click
  const handleMessageClick = async () => {
    if (isStartingDM) return;
    setIsStartingDM(true);

    try {
      const conversationId = await startConversation(profile.id);
      if (conversationId) {
        // Navigate to messages or open DM panel
        navigate('/messages');
      }
    } catch (error) {
      console.error('Failed to start conversation:', error);
    } finally {
      setIsStartingDM(false);
    }
  };

  // Handle followers/following click
  const handleFollowersClick = () => {
    setFollowersModalMode('followers');
    setShowFollowersModal(true);
  };

  const handleFollowingClick = () => {
    setFollowersModalMode('following');
    setShowFollowersModal(true);
  };

  const formatDate = (dateStr: string): string => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  };

  const profileUrl = `${window.location.origin}/u/${profile.username}`;

  return (
    <>
      {/* Banner */}
      <div style={styles.bannerContainer}>
        {profile.bannerUrl ? (
          <img
            src={profile.bannerUrl}
            alt="Profile banner"
            style={styles.bannerImage}
          />
        ) : (
          <div style={styles.bannerGradient} />
        )}
        <div style={styles.bannerOverlay} />
      </div>

      {/* Profile Info Section */}
      <div style={styles.profileSection}>
        <div style={styles.profileContent}>
          {/* Avatar */}
          <div style={styles.avatarContainer}>
            <UserAvatar
              username={profile.username}
              displayName={profile.displayName}
              avatarUrl={profile.avatarUrl}
              size="2xl"
              isVerified={profile.isVerified}
            />
          </div>

          {/* Info */}
          <div style={styles.infoContainer}>
            {/* Name & Actions Row */}
            <div style={styles.nameRow}>
              <div style={styles.nameGroup}>
                <h1 style={styles.displayName}>{profile.displayName}</h1>
                {isFriend && !isOwnProfile && (
                  <div style={styles.friendBadge}>
                    <SNIcon name="users" size={12} />
                    <span>Friend</span>
                  </div>
                )}
                {profile.isCreator && (
                  <div style={styles.creatorBadge}>
                    <SNIcon name="ai" size={12} />
                    <span>Creator</span>
                  </div>
                )}
              </div>

              <div style={styles.actionButtons}>
                {isOwnProfile ? (
                  <SNButton
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate('/settings')}
                  >
                    <SNIcon name="edit" size={14} />
                    Edit Profile
                  </SNButton>
                ) : (
                  <>
                    <FollowButton
                      isFollowing={isFollowing}
                      isLoading={followLoading}
                      onClick={onFollowToggle}
                      showIcon
                    />
                    <SNButton
                      variant="secondary"
                      size="sm"
                      onClick={handleMessageClick}
                      disabled={isStartingDM}
                    >
                      <SNIcon name="mail" size={14} />
                      {isStartingDM ? 'Opening...' : 'Message'}
                    </SNButton>
                  </>
                )}
                <SNIconButton
                  icon="share"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowShareModal(true)}
                  tooltip="Share profile"
                />
                {onSearchClick && (
                  <SNIconButton
                    icon="search"
                    variant="ghost"
                    size="sm"
                    onClick={onSearchClick}
                    tooltip="Find people"
                  />
                )}
                {/* More options dropdown */}
                <div ref={moreMenuRef} style={styles.moreMenuContainer}>
                  <SNIconButton
                    icon="moreHorizontal"
                    variant="ghost"
                    size="sm"
                    tooltip="More options"
                    onClick={() => setShowMoreMenu(!showMoreMenu)}
                  />
                  {showMoreMenu && (
                    <div style={styles.moreMenu}>
                      {!isOwnProfile && (
                        <>
                          <button
                            style={styles.menuItem}
                            onClick={() => {
                              setShowMoreMenu(false);
                              setShowBlockPanel(true);
                            }}
                          >
                            <SNIcon name="userX" size={14} color="#ef4444" />
                            <span>Block User</span>
                          </button>
                          <button
                            style={styles.menuItem}
                            onClick={() => {
                              setShowMoreMenu(false);
                              // TODO: Implement report modal
                              alert('Report feature coming soon');
                            }}
                          >
                            <SNIcon name="flag" size={14} color="#f59e0b" />
                            <span>Report User</span>
                          </button>
                        </>
                      )}
                      <button
                        style={styles.menuItem}
                        onClick={() => {
                          setShowMoreMenu(false);
                          navigator.clipboard.writeText(profileUrl);
                        }}
                      >
                        <SNIcon name="copy" size={14} />
                        <span>Copy Profile Link</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Username */}
            <p style={styles.username}>@{profile.username}</p>

            {/* Bio */}
            {profile.bio && (
              <p style={styles.bio}>{profile.bio}</p>
            )}

            {/* Meta Info */}
            <div style={styles.metaRow}>
              {profile.website && (
                <a
                  href={profile.website.startsWith('http') ? profile.website : `https://${profile.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={styles.metaLink}
                >
                  <SNIcon name="link" size={14} />
                  <span>{profile.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
                </a>
              )}
              {profile.location && (
                <span style={styles.metaItem}>
                  <SNIcon name="mapPin" size={14} />
                  <span>{profile.location}</span>
                </span>
              )}
              <span style={styles.metaItem}>
                <SNIcon name="calendar" size={14} />
                <span>Joined {formatDate(profile.joinedAt || profile.createdAt)}</span>
              </span>
            </div>

            {/* Social Links */}
            {profile.socialLinks && Object.keys(profile.socialLinks).length > 0 && (
              <div style={styles.socialLinks}>
                {profile.socialLinks.twitter && (
                  <a
                    href={`https://twitter.com/${profile.socialLinks.twitter}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={styles.socialLink}
                    title="Twitter"
                  >
                    <SNIcon name="twitter" size={16} />
                  </a>
                )}
                {profile.socialLinks.github && (
                  <a
                    href={`https://github.com/${profile.socialLinks.github}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={styles.socialLink}
                    title="GitHub"
                  >
                    <SNIcon name="github" size={16} />
                  </a>
                )}
                {profile.socialLinks.instagram && (
                  <a
                    href={`https://instagram.com/${profile.socialLinks.instagram}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={styles.socialLink}
                    title="Instagram"
                  >
                    <SNIcon name="instagram" size={16} />
                  </a>
                )}
                {profile.socialLinks.linkedin && (
                  <a
                    href={`https://linkedin.com/in/${profile.socialLinks.linkedin}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={styles.socialLink}
                    title="LinkedIn"
                  >
                    <SNIcon name="linkedin" size={16} />
                  </a>
                )}
                {profile.socialLinks.youtube && (
                  <a
                    href={`https://youtube.com/@${profile.socialLinks.youtube}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={styles.socialLink}
                    title="YouTube"
                  >
                    <SNIcon name="youtube" size={16} />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Stats */}
        <div style={styles.statsContainer}>
          <ProfileStats
            stats={profile.stats}
            size="md"
            onFollowersClick={handleFollowersClick}
            onFollowingClick={handleFollowingClick}
          />
        </div>
      </div>

      {/* Share Modal */}
      <ShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        type="profile"
        data={{
          url: profileUrl,
          title: `${profile.displayName} (@${profile.username}) | StickerNest`,
          description: profile.bio,
          image: profile.avatarUrl,
        }}
      />

      {/* Followers/Following Modal */}
      <FollowersListModal
        isOpen={showFollowersModal}
        onClose={() => setShowFollowersModal(false)}
        userId={profile.id}
        username={profile.username}
        mode={followersModalMode}
        currentUserId={user?.id}
      />

      {/* Block User Panel */}
      <BlockUserPanel
        isOpen={showBlockPanel}
        onClose={() => setShowBlockPanel(false)}
        mode="block"
        userToBlock={{
          id: profile.id,
          username: profile.username,
          displayName: profile.displayName,
          avatarUrl: profile.avatarUrl,
        }}
        onBlocked={() => {
          // Optionally navigate away or show message
          navigate('/');
        }}
      />

      {/* Friendship Toast */}
      {friendshipToast && (
        <FriendshipToast
          type={friendshipToast.type}
          displayName={friendshipToast.friendDisplayName || profile.displayName}
          avatarUrl={friendshipToast.friendAvatarUrl || profile.avatarUrl}
          onDismiss={() => setFriendshipToast(null)}
          onViewProfile={() => {
            setFriendshipToast(null);
            // Already on profile, just dismiss
          }}
        />
      )}
    </>
  );
};

const styles: Record<string, React.CSSProperties> = {
  bannerContainer: {
    position: 'relative',
    height: 280,
    overflow: 'hidden',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  bannerGradient: {
    width: '100%',
    height: '100%',
    background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.3) 0%, rgba(59, 130, 246, 0.2) 50%, rgba(139, 92, 246, 0.1) 100%)',
  },
  bannerOverlay: {
    position: 'absolute',
    inset: 0,
    background: 'linear-gradient(to top, rgba(10, 10, 18, 1) 0%, rgba(10, 10, 18, 0.5) 50%, rgba(10, 10, 18, 0) 100%)',
  },

  profileSection: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: '0 40px',
    marginTop: -80,
    position: 'relative',
    zIndex: 1,
  },
  profileContent: {
    display: 'flex',
    gap: 32,
    marginBottom: 32,
  },
  avatarContainer: {
    flexShrink: 0,
  },

  infoContainer: {
    flex: 1,
    paddingTop: 40,
  },
  nameRow: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  nameGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  displayName: {
    fontSize: 28,
    fontWeight: 700,
    color: '#f1f5f9',
    margin: 0,
    letterSpacing: '-0.02em',
  },
  creatorBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '4px 10px',
    background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.2) 0%, rgba(168, 85, 247, 0.2) 100%)',
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 600,
    color: '#a78bfa',
  },
  friendBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '4px 10px',
    background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.2) 0%, rgba(244, 114, 182, 0.2) 100%)',
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 600,
    color: '#f472b6',
  },
  actionButtons: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  moreMenuContainer: {
    position: 'relative',
  },
  moreMenu: {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: 8,
    minWidth: 180,
    background: 'rgba(30, 30, 46, 0.98)',
    backdropFilter: 'blur(20px)',
    borderRadius: 12,
    border: '1px solid rgba(139, 92, 246, 0.2)',
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
    overflow: 'hidden',
    zIndex: 100,
  },
  menuItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    padding: '12px 16px',
    background: 'none',
    border: 'none',
    color: '#f1f5f9',
    fontSize: 14,
    textAlign: 'left',
    cursor: 'pointer',
    transition: 'background 0.15s',
  },

  username: {
    fontSize: 16,
    color: '#64748b',
    margin: '0 0 16px',
  },
  bio: {
    fontSize: 15,
    color: '#94a3b8',
    lineHeight: 1.6,
    margin: '0 0 16px',
    maxWidth: 600,
  },

  metaRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 20,
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  metaItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 14,
    color: '#64748b',
  },
  metaLink: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 14,
    color: '#8b5cf6',
    textDecoration: 'none',
    transition: 'opacity 0.15s',
  },

  socialLinks: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  socialLink: {
    width: 36,
    height: 36,
    borderRadius: 8,
    background: 'rgba(255, 255, 255, 0.05)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#94a3b8',
    textDecoration: 'none',
    transition: 'all 0.15s',
  },

  statsContainer: {
    padding: '24px 0',
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
  },
};

export default ProfileHeader;
