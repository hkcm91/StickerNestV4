/**
 * StyleGallery - Module Exports
 * Re-exports all StyleGallery sub-components for clean imports
 */

export { AddSnippetForm, type AddSnippetFormProps } from './AddSnippetForm';
export { AddPaletteForm, type AddPaletteFormProps } from './AddPaletteForm';
export { CodePreview, type CodePreviewProps } from './CodePreview';
export { PreviewModal, type PreviewModalProps } from './PreviewModal';
export { SnippetCard, type SnippetCardProps } from './SnippetCard';
export {
  extractColors,
  getPlaceholderForType,
  escapeHtml,
  SNIPPET_TYPES
} from './utils';
