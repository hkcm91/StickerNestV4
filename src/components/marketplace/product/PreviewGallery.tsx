/**
 * StickerNest v4 - Preview Gallery
 *
 * Screenshot/video carousel for product previews.
 */

import React, { useState } from 'react';

interface PreviewGalleryProps {
  images: string[];
  video?: string;
  productName: string;
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  mainPreview: {
    width: '100%',
    aspectRatio: '16/9',
    borderRadius: 12,
    overflow: 'hidden',
    background: 'rgba(0, 0, 0, 0.3)',
    position: 'relative',
  },
  mainImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  mainVideo: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  thumbnails: {
    display: 'flex',
    gap: 8,
    overflowX: 'auto',
    paddingBottom: 4,
  },
  thumbnail: {
    width: 80,
    height: 52,
    borderRadius: 8,
    overflow: 'hidden',
    cursor: 'pointer',
    border: '2px solid transparent',
    transition: 'border-color 0.2s, transform 0.2s',
    flexShrink: 0,
    background: 'rgba(0, 0, 0, 0.3)',
  },
  thumbnailActive: {
    borderColor: '#8b5cf6',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  videoThumbnail: {
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.3) 0%, rgba(99, 102, 241, 0.3) 100%)',
    fontSize: 20,
  },
  playButton: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: 64,
    height: 64,
    borderRadius: '50%',
    background: 'rgba(139, 92, 246, 0.9)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    border: 'none',
    transition: 'transform 0.2s, background 0.2s',
    fontSize: 24,
    color: '#fff',
    boxShadow: '0 4px 20px rgba(139, 92, 246, 0.4)',
  },
  placeholder: {
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#64748b',
    fontSize: 48,
    background: 'linear-gradient(135deg, #1a1a24 0%, #0f0f19 100%)',
  },
  nav: {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    width: 40,
    height: 40,
    borderRadius: '50%',
    background: 'rgba(0, 0, 0, 0.6)',
    border: 'none',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'background 0.2s',
    fontSize: 18,
  },
  navPrev: {
    left: 12,
  },
  navNext: {
    right: 12,
  },
  indicator: {
    display: 'flex',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    background: 'rgba(255, 255, 255, 0.2)',
    cursor: 'pointer',
    transition: 'background 0.2s',
  },
  dotActive: {
    background: '#8b5cf6',
  },
};

export const PreviewGallery: React.FC<PreviewGalleryProps> = ({
  images,
  video,
  productName,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);

  // Combine video and images
  const items = video ? ['video', ...images] : images;

  if (items.length === 0) {
    return (
      <div style={styles.container}>
        <div style={styles.mainPreview}>
          <div style={styles.placeholder}>🖼️</div>
        </div>
      </div>
    );
  }

  const currentItem = items[activeIndex];
  const isVideo = currentItem === 'video';

  const handlePrev = () => {
    setActiveIndex((prev) => (prev > 0 ? prev - 1 : items.length - 1));
    setIsVideoPlaying(false);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev < items.length - 1 ? prev + 1 : 0));
    setIsVideoPlaying(false);
  };

  const handleThumbnailClick = (index: number) => {
    setActiveIndex(index);
    setIsVideoPlaying(false);
  };

  return (
    <div style={styles.container}>
      {/* Main Preview */}
      <div style={styles.mainPreview}>
        {isVideo ? (
          <>
            {isVideoPlaying ? (
              <video
                src={video}
                style={styles.mainVideo}
                controls
                autoPlay
                onEnded={() => setIsVideoPlaying(false)}
              />
            ) : (
              <>
                <div style={styles.placeholder}>🎬</div>
                <button
                  style={styles.playButton}
                  onClick={() => setIsVideoPlaying(true)}
                >
                  ▶
                </button>
              </>
            )}
          </>
        ) : (
          <img
            src={currentItem}
            alt={`${productName} preview ${activeIndex + 1}`}
            style={styles.mainImage}
            loading="lazy"
          />
        )}

        {/* Navigation arrows */}
        {items.length > 1 && (
          <>
            <button
              style={{ ...styles.nav, ...styles.navPrev }}
              onClick={handlePrev}
              aria-label="Previous"
            >
              ←
            </button>
            <button
              style={{ ...styles.nav, ...styles.navNext }}
              onClick={handleNext}
              aria-label="Next"
            >
              →
            </button>
          </>
        )}
      </div>

      {/* Thumbnails */}
      {items.length > 1 && (
        <div style={styles.thumbnails}>
          {items.map((item, index) => (
            <button
              key={index}
              style={{
                ...styles.thumbnail,
                ...(activeIndex === index ? styles.thumbnailActive : {}),
              }}
              onClick={() => handleThumbnailClick(index)}
              aria-label={item === 'video' ? 'Video' : `Preview ${index + 1}`}
            >
              {item === 'video' ? (
                <div style={styles.videoThumbnail}>▶</div>
              ) : (
                <img
                  src={item}
                  alt=""
                  style={styles.thumbnailImage}
                  loading="lazy"
                />
              )}
            </button>
          ))}
        </div>
      )}

      {/* Dots indicator (mobile-friendly) */}
      {items.length > 1 && items.length <= 6 && (
        <div style={styles.indicator}>
          {items.map((_, index) => (
            <button
              key={index}
              style={{
                ...styles.dot,
                ...(activeIndex === index ? styles.dotActive : {}),
              }}
              onClick={() => handleThumbnailClick(index)}
              aria-label={`Go to preview ${index + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default PreviewGallery;
