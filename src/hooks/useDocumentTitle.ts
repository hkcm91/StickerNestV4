/**
 * StickerNest v4 - Document Title Hook
 *
 * Hook for setting page titles for SEO and accessibility.
 */

import { useEffect, useRef } from 'react';

const DEFAULT_TITLE = 'StickerNest - Embeddable Widgets for Notion';
const TITLE_SUFFIX = ' | StickerNest';

interface UseDocumentTitleOptions {
  /** Don't add the StickerNest suffix */
  noSuffix?: boolean;
  /** Restore previous title on unmount */
  restoreOnUnmount?: boolean;
}

/**
 * Hook for setting document title
 *
 * @param title - The page title (suffix will be added automatically)
 * @param options - Configuration options
 *
 * @example
 * // Simple usage
 * useDocumentTitle('Browse Widgets');
 * // Result: "Browse Widgets | StickerNest"
 *
 * @example
 * // Without suffix
 * useDocumentTitle('StickerNest - Homepage', { noSuffix: true });
 * // Result: "StickerNest - Homepage"
 */
export function useDocumentTitle(
  title: string,
  options: UseDocumentTitleOptions = {}
): void {
  const { noSuffix = false, restoreOnUnmount = true } = options;
  const previousTitle = useRef<string | null>(null);

  useEffect(() => {
    // Store previous title for restoration
    if (restoreOnUnmount && previousTitle.current === null) {
      previousTitle.current = document.title;
    }

    // Set the new title
    const newTitle = noSuffix ? title : `${title}${TITLE_SUFFIX}`;
    document.title = newTitle;

    return () => {
      if (restoreOnUnmount && previousTitle.current !== null) {
        document.title = previousTitle.current;
      }
    };
  }, [title, noSuffix, restoreOnUnmount]);
}

/**
 * Set meta description for SEO
 *
 * @param description - The meta description content
 */
export function useMetaDescription(description: string): void {
  useEffect(() => {
    let metaTag = document.querySelector('meta[name="description"]');

    if (!metaTag) {
      metaTag = document.createElement('meta');
      metaTag.setAttribute('name', 'description');
      document.head.appendChild(metaTag);
    }

    metaTag.setAttribute('content', description);
  }, [description]);
}

/**
 * Set Open Graph meta tags for social sharing
 */
export function useOpenGraph(options: {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  type?: 'website' | 'article' | 'product';
}): void {
  const { title, description, image, url, type = 'website' } = options;

  useEffect(() => {
    const setOgMeta = (property: string, content: string | undefined) => {
      if (!content) return;

      let metaTag = document.querySelector(`meta[property="${property}"]`);
      if (!metaTag) {
        metaTag = document.createElement('meta');
        metaTag.setAttribute('property', property);
        document.head.appendChild(metaTag);
      }
      metaTag.setAttribute('content', content);
    };

    setOgMeta('og:title', title);
    setOgMeta('og:description', description);
    setOgMeta('og:image', image);
    setOgMeta('og:url', url || window.location.href);
    setOgMeta('og:type', type);
    setOgMeta('og:site_name', 'StickerNest');
  }, [title, description, image, url, type]);
}

/**
 * Combined hook for all SEO metadata
 */
export function useSEO(options: {
  title: string;
  description?: string;
  image?: string;
  noTitleSuffix?: boolean;
}): void {
  const { title, description, image, noTitleSuffix } = options;

  useDocumentTitle(title, { noSuffix: noTitleSuffix });

  if (description) {
    useMetaDescription(description);
  }

  useOpenGraph({
    title,
    description,
    image,
    type: 'website',
  });
}

export default useDocumentTitle;
