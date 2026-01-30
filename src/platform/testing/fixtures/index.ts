/**
 * StickerNest v5 - Test Fixtures Index
 *
 * Central export point for all test fixtures.
 *
 * @module platform/testing/fixtures
 * @version 5.0.0
 */

// ============================================================================
// User Fixtures
// ============================================================================

export {
  // Individual users
  TEST_USER,
  CREATOR_USER,
  ADMIN_USER,
  DEV_USER,
  NEW_USER,

  // Users with credentials
  TEST_USER_CREDENTIALS,
  CREATOR_USER_CREDENTIALS,
  ADMIN_USER_CREDENTIALS,

  // Collections
  ALL_USER_PROFILES,
  ALL_MOCK_USERS,

  // Utilities
  getUsersByRole,
  generateRandomUser,
  generateRandomUsers,
  generateMockUser,

  // OAuth templates
  GOOGLE_OAUTH_USER,
  GITHUB_OAUTH_USER,
  DISCORD_OAUTH_USER,
} from './users';

// ============================================================================
// Content Fixtures
// ============================================================================

export {
  // Individual content items
  STICKER_CONTENT,
  IMAGE_CONTENT,
  LOTTIE_CONTENT,
  WIDGET_CONTENT,
  CANVAS_CONTENT,
  TEMPLATE_CONTENT,
  DOCUMENT_CONTENT,
  BLOB_CONTENT,

  // Collections
  ALL_CONTENT_ITEMS,
  TEST_USER_CONTENT,
  CREATOR_USER_CONTENT,

  // Utilities
  getContentByType,
  getContentByTag,
  generateRandomContent,
  generateRandomContentList,

  // Mock file creators
  createMockFile,
  createMockImageFile,
  createMockStickerFile,
  createMockLottieFile,
  createMockWidgetFile,
  createMockFileOfSize,
} from './content';

// ============================================================================
// Data Source Fixtures
// ============================================================================

export {
  // Individual data sources
  NOTION_DATA_SOURCE,
  JSON_DATA_SOURCE,
  CSV_DATA_SOURCE,
  LOCAL_DATA_SOURCE,
  AIRTABLE_DATA_SOURCE,
  DISCONNECTED_DATA_SOURCE,
  ERROR_DATA_SOURCE,

  // Collections
  ALL_DATA_SOURCES,
  CONNECTED_DATA_SOURCES,

  // Utilities
  getDataSourcesByProvider,
  getDataSourcesByStatus,

  // Sample data
  PRODUCTS_DATA,
  CUSTOMERS_DATA,
  NOTES_DATA,
  NOTION_TASKS_DATA,
  DATA_SOURCE_DATA,

  // Credential templates
  NOTION_CREDENTIALS,
  AIRTABLE_CREDENTIALS,
  JSON_DATA_CREDENTIALS,
  CSV_DATA_CREDENTIALS,

  // Generators
  generateRandomDataSource,
  generateRandomRecords,
  createMockDataSourceSetup,
} from './dataSources';
