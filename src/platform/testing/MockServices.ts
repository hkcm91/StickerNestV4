/**
 * StickerNest v5 - Mock Services for Testing
 *
 * Mock implementations of platform services for testing purposes.
 * These services simulate real service behavior without making
 * actual network requests or modifying persistent storage.
 *
 * @module platform/testing/MockServices
 * @version 5.0.0
 */

import type {
  IAuthService,
  AuthState,
  AuthSession,
  AuthProvider,
  PlatformUser,
  PlatformResult,
  PlatformError,
  IContentService,
  ContentItem,
  ContentType,
  UploadOptions,
  UploadProgress,
  ListOptions,
  IDataSourceService,
  DataSource,
  DataProvider,
  DataSchema,
  DataQuery,
  DataQueryResult,
  DataCredentials,
  ConnectionStatus,
} from '../types';

import type {
  ICredentialService,
  CredentialType,
  StoredCredential,
  DecryptedCredential,
  CredentialMetadata,
  CredentialGrant,
  CredentialGrantRequest,
  CredentialAccessCheck,
  ApiOperation,
  CredentialPermissionLevel,
  ProxyApiRequest,
  ProxyApiResponse,
  CredentialEvent,
} from '../credentials/types';

import type {
  MockServiceConfig,
  MockAuthConfig,
  MockContentConfig,
  MockDataSourceConfig,
  MockCredentialConfig,
  MockOperationCall,
  MockUser,
  IMockAuthService,
  IMockContentService,
  IMockDataSourceService,
  IMockCredentialService,
  MockApiResponse,
} from './types';

// ============================================================================
// Helpers
// ============================================================================

/**
 * Generate a unique ID
 */
function generateId(): string {
  return `mock-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Delay for specified milliseconds
 */
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Create a mock platform error
 */
function createError(code: string, message: string, recoverable = true): PlatformError {
  return { code, message, recoverable };
}

/**
 * Log mock operation if verbose mode is enabled
 */
function logOperation(name: string, operation: string, args: unknown[], verbose?: boolean): void {
  if (verbose) {
    console.log(`[${name}] ${operation}`, args);
  }
}

// ============================================================================
// Base Mock Service
// ============================================================================

/**
 * Base class for mock services
 */
abstract class BaseMockService {
  protected config: MockServiceConfig;
  protected callHistory: MockOperationCall[] = [];
  protected operationCount = 0;

  constructor(config: MockServiceConfig = {}) {
    this.config = {
      delay: 0,
      shouldFail: false,
      verbose: false,
      ...config,
    };
  }

  /**
   * Record a mock operation call
   */
  protected recordCall(
    operation: string,
    args: unknown[],
    result?: unknown,
    error?: unknown,
    durationMs = 0
  ): void {
    this.callHistory.push({
      operation,
      args,
      result,
      error,
      timestamp: new Date().toISOString(),
      durationMs,
    });
    this.operationCount++;
  }

  /**
   * Check if operation should fail
   */
  protected shouldOperationFail(): boolean {
    if (this.config.shouldFail) return true;
    if (this.config.failAfter && this.operationCount >= this.config.failAfter) {
      return true;
    }
    return false;
  }

  /**
   * Apply configured delay
   */
  protected async applyDelay(): Promise<void> {
    if (this.config.delay && this.config.delay > 0) {
      await delay(this.config.delay);
    }
  }

  /**
   * Get call history
   */
  getCallHistory(): MockOperationCall[] {
    return [...this.callHistory];
  }

  /**
   * Clear call history
   */
  clearHistory(): void {
    this.callHistory = [];
  }

  /**
   * Update configuration
   */
  configure(config: MockServiceConfig): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Reset mock service to initial state
   */
  abstract reset(): void;
}

// ============================================================================
// MockAuthService
// ============================================================================

/**
 * Mock implementation of IAuthService for testing
 */
export class MockAuthService extends BaseMockService implements IAuthService, IMockAuthService {
  private state: AuthState;
  private subscribers: Set<(state: AuthState) => void> = new Set();
  private users: Map<string, MockUser> = new Map();
  private mockConfig: MockAuthConfig;
  private initialState: AuthState;
  private forcedError: PlatformError | null = null;

  constructor(config: MockAuthConfig = {}) {
    super(config);
    this.mockConfig = config;

    // Default initial state
    this.initialState = {
      isAuthenticated: false,
      isLoading: false,
      user: null,
      session: null,
      error: null,
      ...config.initialState,
    };

    this.state = { ...this.initialState };

    // Add pre-configured users
    if (config.users) {
      config.users.forEach(user => this.users.set(user.email, user));
    }
  }

  // ============================================================================
  // IAuthService Implementation
  // ============================================================================

  getState(): AuthState {
    return { ...this.state };
  }

  subscribe(callback: (state: AuthState) => void): () => void {
    this.subscribers.add(callback);
    callback(this.state);
    return () => {
      this.subscribers.delete(callback);
    };
  }

  async signIn(email: string, password: string): Promise<PlatformResult<AuthSession>> {
    const startTime = Date.now();
    logOperation('MockAuthService', 'signIn', [email, '***'], this.config.verbose);

    await this.applyDelay();

    if (this.forcedError) {
      const error = this.forcedError;
      this.recordCall('signIn', [email], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    if (this.shouldOperationFail()) {
      const error = this.config.failureError || createError('AUTH_FAILED', 'Mock auth failure');
      this.recordCall('signIn', [email], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    const user = this.users.get(email);
    if (!user || user.password !== password) {
      const error = createError('INVALID_CREDENTIALS', 'Invalid email or password');
      this.recordCall('signIn', [email], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    const session = this.createSession(user.profile, 'email');
    this.updateState({
      isAuthenticated: true,
      isLoading: false,
      user: user.profile,
      session,
      error: null,
    });

    this.recordCall('signIn', [email], session, undefined, Date.now() - startTime);
    return { success: true, data: session };
  }

  async signUp(email: string, password: string, username: string): Promise<PlatformResult<AuthSession>> {
    const startTime = Date.now();
    logOperation('MockAuthService', 'signUp', [email, '***', username], this.config.verbose);

    await this.applyDelay();

    if (this.forcedError) {
      const error = this.forcedError;
      this.recordCall('signUp', [email, username], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    if (this.shouldOperationFail()) {
      const error = this.config.failureError || createError('SIGNUP_FAILED', 'Mock signup failure');
      this.recordCall('signUp', [email, username], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    if (this.users.has(email)) {
      const error = createError('EMAIL_EXISTS', 'Email already registered');
      this.recordCall('signUp', [email, username], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    const profile: PlatformUser = {
      id: generateId(),
      email,
      username,
      role: 'user',
      createdAt: new Date().toISOString(),
    };

    this.users.set(email, { email, password, profile });

    const session = this.createSession(profile, 'email');
    this.updateState({
      isAuthenticated: true,
      isLoading: false,
      user: profile,
      session,
      error: null,
    });

    this.recordCall('signUp', [email, username], session, undefined, Date.now() - startTime);
    return { success: true, data: session };
  }

  async signOut(): Promise<PlatformResult<void>> {
    const startTime = Date.now();
    logOperation('MockAuthService', 'signOut', [], this.config.verbose);

    await this.applyDelay();

    this.updateState({
      isAuthenticated: false,
      isLoading: false,
      user: null,
      session: null,
      error: null,
    });

    this.recordCall('signOut', [], undefined, undefined, Date.now() - startTime);
    return { success: true };
  }

  async signInWithOAuth(provider: AuthProvider): Promise<PlatformResult<AuthSession>> {
    const startTime = Date.now();
    logOperation('MockAuthService', 'signInWithOAuth', [provider], this.config.verbose);

    await this.applyDelay();

    if (provider === 'demo') {
      return this.signInDevMode();
    }

    if (this.forcedError) {
      const error = this.forcedError;
      this.recordCall('signInWithOAuth', [provider], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    if (this.shouldOperationFail()) {
      const error = this.config.failureError || createError('OAUTH_FAILED', 'Mock OAuth failure');
      this.recordCall('signInWithOAuth', [provider], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    // Create mock OAuth user
    const profile: PlatformUser = {
      id: generateId(),
      email: `mock-${provider}@test.com`,
      username: `mock-${provider}-user`,
      role: 'user',
      createdAt: new Date().toISOString(),
      metadata: { provider },
    };

    const session = this.createSession(profile, provider);
    this.updateState({
      isAuthenticated: true,
      isLoading: false,
      user: profile,
      session,
      error: null,
    });

    this.recordCall('signInWithOAuth', [provider], session, undefined, Date.now() - startTime);
    return { success: true, data: session };
  }

  async refreshSession(): Promise<PlatformResult<AuthSession>> {
    const startTime = Date.now();
    logOperation('MockAuthService', 'refreshSession', [], this.config.verbose);

    await this.applyDelay();

    if (!this.state.session) {
      const error = createError('NO_SESSION', 'No session to refresh');
      this.recordCall('refreshSession', [], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    const newSession = this.createSession(
      this.state.session.user,
      this.state.session.provider
    );

    this.updateState({ session: newSession });

    this.recordCall('refreshSession', [], newSession, undefined, Date.now() - startTime);
    return { success: true, data: newSession };
  }

  getSession(): AuthSession | null {
    return this.state.session;
  }

  isSessionValid(): boolean {
    if (!this.state.session) return false;
    return this.state.session.expiresAt > Date.now();
  }

  getAccessToken(): string | null {
    return this.state.session?.accessToken || null;
  }

  isDevModeAvailable(): boolean {
    return this.mockConfig.devModeAvailable !== false;
  }

  async signInDevMode(): Promise<PlatformResult<AuthSession>> {
    const startTime = Date.now();
    logOperation('MockAuthService', 'signInDevMode', [], this.config.verbose);

    await this.applyDelay();

    if (!this.isDevModeAvailable()) {
      const error = createError('DEV_MODE_UNAVAILABLE', 'Dev mode not available');
      this.recordCall('signInDevMode', [], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    const devUser: PlatformUser = {
      id: 'dev-user-mock',
      email: 'dev@mock.local',
      username: 'MockDevUser',
      role: 'creator',
      createdAt: new Date().toISOString(),
      metadata: { isDevMode: true },
    };

    const session = this.createSession(devUser, 'demo');
    this.updateState({
      isAuthenticated: true,
      isLoading: false,
      user: devUser,
      session,
      error: null,
    });

    this.recordCall('signInDevMode', [], session, undefined, Date.now() - startTime);
    return { success: true, data: session };
  }

  // ============================================================================
  // IMockAuthService Implementation
  // ============================================================================

  setAuthState(state: Partial<AuthState>): void {
    this.updateState(state);
  }

  addUser(user: MockUser): void {
    this.users.set(user.email, user);
  }

  removeUser(email: string): void {
    this.users.delete(email);
  }

  expireSession(): void {
    if (this.state.session) {
      this.updateState({
        session: {
          ...this.state.session,
          expiresAt: Date.now() - 1000,
        },
      });
    }
  }

  simulateError(error: PlatformError): void {
    this.forcedError = error;
  }

  reset(): void {
    this.state = { ...this.initialState };
    this.callHistory = [];
    this.operationCount = 0;
    this.forcedError = null;
    this.users.clear();
    if (this.mockConfig.users) {
      this.mockConfig.users.forEach(user => this.users.set(user.email, user));
    }
    this.notifySubscribers();
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private createSession(user: PlatformUser, provider: AuthProvider): AuthSession {
    const expiryMs = this.mockConfig.sessionExpiryMs || 3600000;
    return {
      user,
      accessToken: `mock-token-${generateId()}`,
      refreshToken: `mock-refresh-${generateId()}`,
      expiresAt: Date.now() + expiryMs,
      provider,
    };
  }

  private updateState(newState: Partial<AuthState>): void {
    this.state = { ...this.state, ...newState };
    this.notifySubscribers();
  }

  private notifySubscribers(): void {
    this.subscribers.forEach(callback => {
      try {
        callback(this.state);
      } catch (error) {
        console.error('[MockAuthService] Subscriber error:', error);
      }
    });
  }
}

// ============================================================================
// MockContentService
// ============================================================================

/**
 * Mock implementation of IContentService for testing
 */
export class MockContentService extends BaseMockService implements IContentService, IMockContentService {
  private content: Map<string, ContentItem> = new Map();
  private progressCallbacks: Set<(progress: UploadProgress) => void> = new Set();
  private mockConfig: MockContentConfig;
  private userId: string;

  constructor(userId: string, config: MockContentConfig = {}) {
    super(config);
    this.userId = userId;
    this.mockConfig = config;

    // Add initial content
    if (config.initialContent) {
      config.initialContent.forEach(item => this.content.set(item.id, item));
    }
  }

  // ============================================================================
  // IContentService Implementation
  // ============================================================================

  async upload(file: File, options: UploadOptions = {}): Promise<PlatformResult<ContentItem>> {
    const startTime = Date.now();
    logOperation('MockContentService', 'upload', [file.name, options], this.config.verbose);

    await this.applyDelay();

    if (this.shouldOperationFail()) {
      const error = this.config.failureError || createError('UPLOAD_FAILED', 'Mock upload failure');
      this.recordCall('upload', [file.name], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    // Validate file size
    const maxSize = this.mockConfig.maxFileSize || 500 * 1024 * 1024;
    if (file.size > maxSize) {
      const error = createError('FILE_TOO_LARGE', `File exceeds max size of ${maxSize} bytes`);
      this.recordCall('upload', [file.name], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    // Simulate progress
    if (this.mockConfig.simulateProgress) {
      await this.simulateProgressSequence(file.size);
    }

    const item: ContentItem = {
      id: generateId(),
      ownerId: this.userId,
      type: options.type || this.detectType(file),
      name: options.name || file.name,
      mimeType: file.type,
      size: file.size,
      url: `https://mock-storage.test/${this.userId}/${generateId()}/${file.name}`,
      tags: options.tags || [],
      metadata: options.metadata || {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.content.set(item.id, item);
    this.recordCall('upload', [file.name], item, undefined, Date.now() - startTime);
    return { success: true, data: item };
  }

  async get(id: string): Promise<PlatformResult<ContentItem>> {
    const startTime = Date.now();
    logOperation('MockContentService', 'get', [id], this.config.verbose);

    await this.applyDelay();

    const item = this.content.get(id);
    if (!item) {
      const error = createError('NOT_FOUND', `Content item ${id} not found`);
      this.recordCall('get', [id], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    this.recordCall('get', [id], item, undefined, Date.now() - startTime);
    return { success: true, data: item };
  }

  async list(options: ListOptions = {}): Promise<PlatformResult<ContentItem[]>> {
    const startTime = Date.now();
    logOperation('MockContentService', 'list', [options], this.config.verbose);

    await this.applyDelay();

    let items = Array.from(this.content.values())
      .filter(item => item.ownerId === this.userId);

    // Filter by type
    if (options.type) {
      const types = Array.isArray(options.type) ? options.type : [options.type];
      items = items.filter(item => types.includes(item.type));
    }

    // Filter by tags
    if (options.tags?.length) {
      items = items.filter(item =>
        options.tags!.some(tag => item.tags.includes(tag))
      );
    }

    // Sort
    const sortField = options.orderBy || 'createdAt';
    const sortDir = options.orderDirection || 'desc';
    items.sort((a, b) => {
      const aVal = String(a[sortField as keyof ContentItem] || '');
      const bVal = String(b[sortField as keyof ContentItem] || '');
      const cmp = aVal.localeCompare(bVal);
      return sortDir === 'desc' ? -cmp : cmp;
    });

    // Pagination
    const offset = options.offset || 0;
    const limit = options.limit || 50;
    items = items.slice(offset, offset + limit);

    this.recordCall('list', [options], items, undefined, Date.now() - startTime);
    return { success: true, data: items };
  }

  async update(id: string, updates: Partial<ContentItem>): Promise<PlatformResult<ContentItem>> {
    const startTime = Date.now();
    logOperation('MockContentService', 'update', [id, updates], this.config.verbose);

    await this.applyDelay();

    const item = this.content.get(id);
    if (!item) {
      const error = createError('NOT_FOUND', `Content item ${id} not found`);
      this.recordCall('update', [id], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    const updated: ContentItem = {
      ...item,
      ...updates,
      id: item.id,
      ownerId: item.ownerId,
      updatedAt: new Date().toISOString(),
    };

    this.content.set(id, updated);
    this.recordCall('update', [id], updated, undefined, Date.now() - startTime);
    return { success: true, data: updated };
  }

  async delete(id: string): Promise<PlatformResult<void>> {
    const startTime = Date.now();
    logOperation('MockContentService', 'delete', [id], this.config.verbose);

    await this.applyDelay();

    if (!this.content.has(id)) {
      const error = createError('NOT_FOUND', `Content item ${id} not found`);
      this.recordCall('delete', [id], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    this.content.delete(id);
    this.recordCall('delete', [id], undefined, undefined, Date.now() - startTime);
    return { success: true };
  }

  async getPublicUrl(id: string): Promise<PlatformResult<string>> {
    const result = await this.get(id);
    if (!result.success) {
      return { success: false, error: result.error };
    }
    return { success: true, data: result.data?.url || '' };
  }

  async getSignedUrl(id: string, expiresIn = 3600): Promise<PlatformResult<string>> {
    const result = await this.get(id);
    if (!result.success) {
      return { success: false, error: result.error };
    }
    return {
      success: true,
      data: `${result.data?.url}?token=mock-signed-token&expires=${Date.now() + expiresIn * 1000}`,
    };
  }

  onProgress(callback: (progress: UploadProgress) => void): () => void {
    this.progressCallbacks.add(callback);
    return () => {
      this.progressCallbacks.delete(callback);
    };
  }

  // ============================================================================
  // IMockContentService Implementation
  // ============================================================================

  addContent(items: ContentItem[]): void {
    items.forEach(item => this.content.set(item.id, item));
  }

  removeContent(id: string): void {
    this.content.delete(id);
  }

  getAllContent(): ContentItem[] {
    return Array.from(this.content.values());
  }

  simulateUploadProgress(progress: UploadProgress): void {
    this.progressCallbacks.forEach(callback => {
      try {
        callback(progress);
      } catch (error) {
        console.error('[MockContentService] Progress callback error:', error);
      }
    });
  }

  reset(): void {
    this.content.clear();
    this.callHistory = [];
    this.operationCount = 0;
    if (this.mockConfig.initialContent) {
      this.mockConfig.initialContent.forEach(item => this.content.set(item.id, item));
    }
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private detectType(file: File): ContentType {
    if (file.type.startsWith('image/svg')) return 'sticker';
    if (file.type.startsWith('image/')) return 'image';
    if (file.name.endsWith('.lottie') || file.name.endsWith('.json')) return 'lottie';
    if (file.type === 'application/zip') return 'widget';
    return 'blob';
  }

  private async simulateProgressSequence(fileSize: number): Promise<void> {
    const stages = [
      { percentage: 0, status: 'pending' as const },
      { percentage: 25, status: 'uploading' as const },
      { percentage: 50, status: 'uploading' as const },
      { percentage: 75, status: 'uploading' as const },
      { percentage: 90, status: 'processing' as const },
      { percentage: 100, status: 'complete' as const },
    ];

    for (const stage of stages) {
      this.simulateUploadProgress({
        loaded: Math.floor(fileSize * stage.percentage / 100),
        total: fileSize,
        percentage: stage.percentage,
        status: stage.status,
      });
      await delay(50);
    }
  }
}

// ============================================================================
// MockDataSourceService
// ============================================================================

/**
 * Mock implementation of IDataSourceService for testing
 */
export class MockDataSourceService extends BaseMockService implements IDataSourceService, IMockDataSourceService {
  private sources: Map<string, DataSource> = new Map();
  private sourceData: Map<string, Record<string, unknown>[]> = new Map();
  private connectionStatuses: Map<string, ConnectionStatus> = new Map();
  private lastSyncTimes: Map<string, Date> = new Map();
  private subscribers: Map<string, Set<(result: DataQueryResult) => void>> = new Map();
  private mockConfig: MockDataSourceConfig;
  private userId: string;

  constructor(userId: string, config: MockDataSourceConfig = {}) {
    super(config);
    this.userId = userId;
    this.mockConfig = config;

    // Add initial sources
    if (config.initialSources) {
      config.initialSources.forEach(source => {
        this.sources.set(source.id, source);
        this.connectionStatuses.set(source.id, source.connectionStatus);
      });
    }

    // Add initial data
    if (config.initialData) {
      Object.entries(config.initialData).forEach(([sourceId, data]) => {
        this.sourceData.set(sourceId, data);
      });
    }
  }

  // ============================================================================
  // IDataSourceService Implementation
  // ============================================================================

  async connect(provider: DataProvider, credentials: DataCredentials): Promise<PlatformResult<DataSource>> {
    const startTime = Date.now();
    logOperation('MockDataSourceService', 'connect', [provider], this.config.verbose);

    await this.applyDelay();

    if (this.shouldOperationFail()) {
      const error = this.config.failureError || createError('CONNECTION_FAILED', 'Mock connection failure');
      this.recordCall('connect', [provider], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    const supportedProviders = this.mockConfig.supportedProviders || ['json', 'csv', 'local'];
    if (!supportedProviders.includes(provider)) {
      const error = createError('UNSUPPORTED_PROVIDER', `Provider ${provider} not supported`);
      this.recordCall('connect', [provider], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    const id = generateId();
    const source: DataSource = {
      id,
      name: (credentials.name as string) || `${provider} source`,
      provider,
      connectionStatus: 'connected',
      createdAt: new Date().toISOString(),
    };

    // Store data if provided
    if (credentials.data) {
      this.sourceData.set(id, credentials.data as Record<string, unknown>[]);
      source.schema = this.inferSchemaFromData(credentials.data as Record<string, unknown>[]);
    }

    this.sources.set(id, source);
    this.connectionStatuses.set(id, 'connected');

    this.recordCall('connect', [provider], source, undefined, Date.now() - startTime);
    return { success: true, data: source };
  }

  async disconnect(sourceId: string): Promise<PlatformResult<void>> {
    const startTime = Date.now();
    logOperation('MockDataSourceService', 'disconnect', [sourceId], this.config.verbose);

    await this.applyDelay();

    this.connectionStatuses.set(sourceId, 'disconnected');
    this.sources.delete(sourceId);
    this.sourceData.delete(sourceId);

    this.recordCall('disconnect', [sourceId], undefined, undefined, Date.now() - startTime);
    return { success: true };
  }

  getConnectionStatus(sourceId: string): ConnectionStatus {
    return this.connectionStatuses.get(sourceId) || 'disconnected';
  }

  async listSources(): Promise<PlatformResult<DataSource[]>> {
    const startTime = Date.now();
    logOperation('MockDataSourceService', 'listSources', [], this.config.verbose);

    await this.applyDelay();

    const sources = Array.from(this.sources.values());
    this.recordCall('listSources', [], sources, undefined, Date.now() - startTime);
    return { success: true, data: sources };
  }

  async getSource(id: string): Promise<PlatformResult<DataSource>> {
    const startTime = Date.now();
    logOperation('MockDataSourceService', 'getSource', [id], this.config.verbose);

    await this.applyDelay();

    const source = this.sources.get(id);
    if (!source) {
      const error = createError('NOT_FOUND', `Data source ${id} not found`);
      this.recordCall('getSource', [id], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    this.recordCall('getSource', [id], source, undefined, Date.now() - startTime);
    return { success: true, data: source };
  }

  async getSchema(sourceId: string): Promise<PlatformResult<DataSchema>> {
    const source = this.sources.get(sourceId);
    if (!source) {
      return { success: false, error: createError('NOT_FOUND', 'Source not found') };
    }
    if (source.schema) {
      return { success: true, data: source.schema };
    }
    return this.inferSchema(sourceId);
  }

  async inferSchema(sourceId: string): Promise<PlatformResult<DataSchema>> {
    const data = this.sourceData.get(sourceId);
    if (!data || data.length === 0) {
      return { success: true, data: { fields: [] } };
    }

    const schema = this.inferSchemaFromData(data);
    return { success: true, data: schema };
  }

  async query<T = Record<string, unknown>>(
    sourceId: string,
    query?: DataQuery
  ): Promise<PlatformResult<DataQueryResult<T>>> {
    const startTime = Date.now();
    logOperation('MockDataSourceService', 'query', [sourceId, query], this.config.verbose);

    await this.applyDelay();

    if (this.shouldOperationFail()) {
      const error = this.config.failureError || createError('QUERY_FAILED', 'Mock query failure');
      this.recordCall('query', [sourceId, query], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    let items = this.sourceData.get(sourceId) || [];

    // Apply filters
    if (query?.filter?.length) {
      items = items.filter(item => {
        return query.filter!.every(f => {
          const value = item[f.field];
          switch (f.operator) {
            case 'eq': return value === f.value;
            case 'ne': return value !== f.value;
            case 'contains': return String(value).includes(String(f.value));
            case 'gt': return (value as number) > (f.value as number);
            case 'lt': return (value as number) < (f.value as number);
            default: return true;
          }
        });
      });
    }

    // Apply sorting
    if (query?.sort?.length) {
      items = [...items].sort((a, b) => {
        for (const s of query.sort!) {
          const aVal = String(a[s.field] || '');
          const bVal = String(b[s.field] || '');
          const cmp = aVal.localeCompare(bVal);
          if (cmp !== 0) {
            return s.direction === 'desc' ? -cmp : cmp;
          }
        }
        return 0;
      });
    }

    const total = items.length;

    // Apply pagination
    const offset = query?.offset || 0;
    const limit = query?.limit || 50;
    items = items.slice(offset, offset + limit);

    const result: DataQueryResult<T> = {
      items: items as T[],
      total,
      hasMore: offset + items.length < total,
    };

    this.recordCall('query', [sourceId, query], result, undefined, Date.now() - startTime);
    return { success: true, data: result };
  }

  subscribe<T = Record<string, unknown>>(
    sourceId: string,
    query: DataQuery,
    callback: (result: DataQueryResult<T>) => void
  ): () => void {
    const key = `${sourceId}:${JSON.stringify(query)}`;

    if (!this.subscribers.has(key)) {
      this.subscribers.set(key, new Set());
    }

    this.subscribers.get(key)!.add(callback as (result: DataQueryResult) => void);

    // Initial query
    this.query<T>(sourceId, query).then(result => {
      if (result.success && result.data) {
        callback(result.data);
      }
    });

    return () => {
      this.subscribers.get(key)?.delete(callback as (result: DataQueryResult) => void);
    };
  }

  async sync(sourceId: string): Promise<PlatformResult<void>> {
    const startTime = Date.now();
    logOperation('MockDataSourceService', 'sync', [sourceId], this.config.verbose);

    await this.applyDelay();

    this.lastSyncTimes.set(sourceId, new Date());
    this.recordCall('sync', [sourceId], undefined, undefined, Date.now() - startTime);
    return { success: true };
  }

  getLastSyncTime(sourceId: string): Date | null {
    return this.lastSyncTimes.get(sourceId) || null;
  }

  // ============================================================================
  // IMockDataSourceService Implementation
  // ============================================================================

  addSource(source: DataSource, data?: Record<string, unknown>[]): void {
    this.sources.set(source.id, source);
    this.connectionStatuses.set(source.id, source.connectionStatus);
    if (data) {
      this.sourceData.set(source.id, data);
    }
  }

  removeSource(sourceId: string): void {
    this.sources.delete(sourceId);
    this.sourceData.delete(sourceId);
    this.connectionStatuses.delete(sourceId);
  }

  setSourceData(sourceId: string, data: Record<string, unknown>[]): void {
    this.sourceData.set(sourceId, data);
  }

  setConnectionStatus(sourceId: string, status: ConnectionStatus): void {
    this.connectionStatuses.set(sourceId, status);
    const source = this.sources.get(sourceId);
    if (source) {
      source.connectionStatus = status;
    }
  }

  reset(): void {
    this.sources.clear();
    this.sourceData.clear();
    this.connectionStatuses.clear();
    this.lastSyncTimes.clear();
    this.subscribers.clear();
    this.callHistory = [];
    this.operationCount = 0;

    if (this.mockConfig.initialSources) {
      this.mockConfig.initialSources.forEach(source => {
        this.sources.set(source.id, source);
        this.connectionStatuses.set(source.id, source.connectionStatus);
      });
    }

    if (this.mockConfig.initialData) {
      Object.entries(this.mockConfig.initialData).forEach(([sourceId, data]) => {
        this.sourceData.set(sourceId, data);
      });
    }
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private inferSchemaFromData(data: Record<string, unknown>[]): DataSchema {
    if (!data.length) return { fields: [] };

    const fields = Object.keys(data[0]).map(name => ({
      name,
      type: this.inferFieldType(data[0][name]),
      required: false,
    }));

    return { fields };
  }

  private inferFieldType(value: unknown): 'string' | 'number' | 'boolean' | 'date' | 'object' | 'array' {
    if (typeof value === 'number') return 'number';
    if (typeof value === 'boolean') return 'boolean';
    if (Array.isArray(value)) return 'array';
    if (value instanceof Date) return 'date';
    if (typeof value === 'object' && value !== null) return 'object';
    return 'string';
  }
}

// ============================================================================
// MockCredentialService
// ============================================================================

/**
 * Mock implementation of ICredentialService for testing
 */
export class MockCredentialService extends BaseMockService implements ICredentialService, IMockCredentialService {
  private credentials: Map<string, StoredCredential> = new Map();
  private grants: Map<string, CredentialGrant> = new Map();
  private eventListeners: Set<(event: CredentialEvent) => void> = new Set();
  private mockConfig: MockCredentialConfig;
  private userId: string;

  constructor(userId: string, config: MockCredentialConfig = {}) {
    super(config);
    this.userId = userId;
    this.mockConfig = config;

    // Add initial credentials
    if (config.initialCredentials) {
      config.initialCredentials.forEach(cred => this.credentials.set(cred.id, cred));
    }

    // Add initial grants
    if (config.initialGrants) {
      config.initialGrants.forEach(grant => this.grants.set(grant.id, grant));
    }
  }

  // ============================================================================
  // ICredentialService Implementation
  // ============================================================================

  async storeCredential(
    type: CredentialType,
    data: DecryptedCredential,
    name: string,
    metadata?: Partial<CredentialMetadata>
  ): Promise<PlatformResult<StoredCredential>> {
    const startTime = Date.now();
    logOperation('MockCredentialService', 'storeCredential', [type, name], this.config.verbose);

    await this.applyDelay();

    if (this.shouldOperationFail()) {
      const error = this.config.failureError || createError('STORE_FAILED', 'Mock store failure');
      this.recordCall('storeCredential', [type, name], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    const now = new Date().toISOString();
    const credential: StoredCredential = {
      id: generateId(),
      userId: this.userId,
      type,
      name,
      encryptedData: '[MOCK_ENCRYPTED]',
      metadata: { ...metadata, stats: { totalRequests: 0 } },
      createdAt: now,
      updatedAt: now,
      isActive: true,
    };

    this.credentials.set(credential.id, credential);
    this.emitEvent({ type: 'credential:stored', payload: { credential } });

    this.recordCall('storeCredential', [type, name], credential, undefined, Date.now() - startTime);
    return { success: true, data: credential };
  }

  async updateCredential(
    credentialId: string,
    updates: {
      data?: DecryptedCredential;
      name?: string;
      metadata?: Partial<CredentialMetadata>;
      isActive?: boolean;
    }
  ): Promise<PlatformResult<StoredCredential>> {
    const startTime = Date.now();
    logOperation('MockCredentialService', 'updateCredential', [credentialId, updates], this.config.verbose);

    await this.applyDelay();

    const credential = this.credentials.get(credentialId);
    if (!credential) {
      const error = createError('NOT_FOUND', 'Credential not found');
      this.recordCall('updateCredential', [credentialId], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    if (updates.name !== undefined) credential.name = updates.name;
    if (updates.isActive !== undefined) credential.isActive = updates.isActive;
    if (updates.metadata) {
      credential.metadata = { ...credential.metadata, ...updates.metadata };
    }
    credential.updatedAt = new Date().toISOString();

    this.emitEvent({ type: 'credential:updated', payload: { credential } });

    this.recordCall('updateCredential', [credentialId], credential, undefined, Date.now() - startTime);
    return { success: true, data: credential };
  }

  async deleteCredential(credentialId: string): Promise<PlatformResult<void>> {
    const startTime = Date.now();
    logOperation('MockCredentialService', 'deleteCredential', [credentialId], this.config.verbose);

    await this.applyDelay();

    if (!this.credentials.has(credentialId)) {
      const error = createError('NOT_FOUND', 'Credential not found');
      this.recordCall('deleteCredential', [credentialId], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    // Delete associated grants
    Array.from(this.grants.values())
      .filter(grant => grant.credentialId === credentialId)
      .forEach(grant => {
        this.grants.delete(grant.id);
        this.emitEvent({ type: 'grant:revoked', payload: { grantId: grant.id } });
      });

    this.credentials.delete(credentialId);
    this.emitEvent({ type: 'credential:deleted', payload: { credentialId } });

    this.recordCall('deleteCredential', [credentialId], undefined, undefined, Date.now() - startTime);
    return { success: true };
  }

  async listCredentials(): Promise<PlatformResult<StoredCredential[]>> {
    const startTime = Date.now();
    logOperation('MockCredentialService', 'listCredentials', [], this.config.verbose);

    await this.applyDelay();

    const credentials = Array.from(this.credentials.values()).map(cred => ({
      ...cred,
      encryptedData: '[ENCRYPTED]',
    }));

    this.recordCall('listCredentials', [], credentials, undefined, Date.now() - startTime);
    return { success: true, data: credentials };
  }

  async getCredential(credentialId: string): Promise<PlatformResult<StoredCredential>> {
    const startTime = Date.now();
    logOperation('MockCredentialService', 'getCredential', [credentialId], this.config.verbose);

    await this.applyDelay();

    const credential = this.credentials.get(credentialId);
    if (!credential) {
      const error = createError('NOT_FOUND', 'Credential not found');
      this.recordCall('getCredential', [credentialId], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    const result = { ...credential, encryptedData: '[ENCRYPTED]' };
    this.recordCall('getCredential', [credentialId], result, undefined, Date.now() - startTime);
    return { success: true, data: result };
  }

  async hasCredentialType(type: CredentialType): Promise<PlatformResult<boolean>> {
    const hasType = Array.from(this.credentials.values()).some(
      cred => cred.type === type && cred.isActive
    );
    return { success: true, data: hasType };
  }

  async grantWidgetAccess(
    credentialId: string,
    request: CredentialGrantRequest,
    options?: {
      permissionLevel?: CredentialPermissionLevel;
      allowedOperations?: ApiOperation[];
      dailyLimit?: number;
      expiresAt?: string | null;
      notes?: string;
    }
  ): Promise<PlatformResult<CredentialGrant>> {
    const startTime = Date.now();
    logOperation('MockCredentialService', 'grantWidgetAccess', [credentialId, request], this.config.verbose);

    await this.applyDelay();

    const credential = this.credentials.get(credentialId);
    if (!credential) {
      const error = createError('NOT_FOUND', 'Credential not found');
      this.recordCall('grantWidgetAccess', [credentialId], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    const now = new Date().toISOString();
    const grant: CredentialGrant = {
      id: generateId(),
      userId: this.userId,
      credentialId,
      credentialType: credential.type,
      widgetId: request.widgetId,
      widgetName: request.widgetName,
      canvasId: request.canvasId,
      permissionLevel: options?.permissionLevel ?? 'standard',
      allowedOperations: options?.allowedOperations ?? request.requestedOperations,
      dailyRequestLimit: options?.dailyLimit ?? 1000,
      dailyRequestsUsed: 0,
      dailyResetAt: new Date().toISOString().split('T')[0] + 'T00:00:00.000Z',
      totalRequests: 0,
      createdAt: now,
      expiresAt: options?.expiresAt ?? null,
      isActive: true,
      notes: options?.notes,
    };

    this.grants.set(grant.id, grant);
    this.emitEvent({ type: 'grant:created', payload: { grant } });

    this.recordCall('grantWidgetAccess', [credentialId], grant, undefined, Date.now() - startTime);
    return { success: true, data: grant };
  }

  async revokeWidgetAccess(grantId: string): Promise<PlatformResult<void>> {
    const startTime = Date.now();
    logOperation('MockCredentialService', 'revokeWidgetAccess', [grantId], this.config.verbose);

    await this.applyDelay();

    const grant = this.grants.get(grantId);
    if (!grant) {
      const error = createError('NOT_FOUND', 'Grant not found');
      this.recordCall('revokeWidgetAccess', [grantId], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    grant.isActive = false;
    this.emitEvent({ type: 'grant:revoked', payload: { grantId } });

    this.recordCall('revokeWidgetAccess', [grantId], undefined, undefined, Date.now() - startTime);
    return { success: true };
  }

  async updateGrant(
    grantId: string,
    updates: Partial<Pick<CredentialGrant,
      'permissionLevel' | 'allowedOperations' | 'dailyRequestLimit' |
      'expiresAt' | 'isActive' | 'notes'
    >>
  ): Promise<PlatformResult<CredentialGrant>> {
    const startTime = Date.now();
    logOperation('MockCredentialService', 'updateGrant', [grantId, updates], this.config.verbose);

    await this.applyDelay();

    const grant = this.grants.get(grantId);
    if (!grant) {
      const error = createError('NOT_FOUND', 'Grant not found');
      this.recordCall('updateGrant', [grantId], undefined, error, Date.now() - startTime);
      return { success: false, error };
    }

    Object.assign(grant, updates);
    this.emitEvent({ type: 'grant:updated', payload: { grant } });

    this.recordCall('updateGrant', [grantId], grant, undefined, Date.now() - startTime);
    return { success: true, data: grant };
  }

  async checkWidgetAccess(
    widgetId: string,
    canvasId: string,
    credentialType: CredentialType,
    operation: ApiOperation
  ): Promise<CredentialAccessCheck> {
    const credential = Array.from(this.credentials.values()).find(
      cred => cred.type === credentialType && cred.isActive
    );

    if (!credential) {
      return {
        hasAccess: false,
        reason: 'no-credential',
        message: `No ${credentialType} credential configured`,
      };
    }

    const grant = Array.from(this.grants.values()).find(
      g => g.credentialId === credential.id &&
           g.widgetId === widgetId &&
           g.canvasId === canvasId &&
           g.isActive
    );

    if (!grant) {
      return {
        hasAccess: false,
        reason: 'no-grant',
        message: 'Widget has not been granted access to this credential',
      };
    }

    if (!grant.allowedOperations.includes(operation)) {
      return {
        hasAccess: false,
        grant,
        reason: 'operation-denied',
        message: `Operation '${operation}' is not allowed`,
      };
    }

    return {
      hasAccess: true,
      grant,
      message: 'Access granted',
    };
  }

  async getWidgetGrants(widgetId: string, canvasId: string): Promise<PlatformResult<CredentialGrant[]>> {
    const grants = Array.from(this.grants.values()).filter(
      g => g.widgetId === widgetId && g.canvasId === canvasId
    );
    return { success: true, data: grants };
  }

  async getCredentialGrants(credentialId: string): Promise<PlatformResult<CredentialGrant[]>> {
    const grants = Array.from(this.grants.values()).filter(
      g => g.credentialId === credentialId
    );
    return { success: true, data: grants };
  }

  async proxyApiCall<T = unknown>(
    widgetId: string,
    canvasId: string,
    request: ProxyApiRequest
  ): Promise<ProxyApiResponse<T>> {
    const startTime = Date.now();
    logOperation('MockCredentialService', 'proxyApiCall', [widgetId, request], this.config.verbose);

    await this.applyDelay();

    // Check access
    const accessCheck = await this.checkWidgetAccess(
      widgetId,
      canvasId,
      request.credentialType,
      request.operation
    );

    if (!accessCheck.hasAccess) {
      this.emitEvent({
        type: 'proxy:error',
        payload: {
          widgetId,
          credentialType: request.credentialType,
          error: accessCheck.message,
        },
      });

      return {
        success: false,
        status: 403,
        error: {
          code: 'NO_ACCESS',
          message: accessCheck.message,
          retryable: false,
        },
        durationMs: Date.now() - startTime,
      };
    }

    // Check for mock response
    const mockResponse = this.mockConfig.mockApiResponses?.[request.credentialType]?.[request.operation];

    if (mockResponse) {
      if (mockResponse.latencyMs) {
        await delay(mockResponse.latencyMs);
      }

      const durationMs = Date.now() - startTime;

      if (mockResponse.shouldFail) {
        this.emitEvent({
          type: 'proxy:error',
          payload: {
            widgetId,
            credentialType: request.credentialType,
            error: mockResponse.error || 'Mock API error',
          },
        });

        return {
          success: false,
          status: mockResponse.status || 500,
          error: {
            code: 'MOCK_ERROR',
            message: mockResponse.error || 'Mock API error',
            retryable: false,
          },
          durationMs,
        };
      }

      // Update grant stats
      if (accessCheck.grant) {
        accessCheck.grant.dailyRequestsUsed++;
        accessCheck.grant.totalRequests++;
      }

      this.emitEvent({
        type: 'proxy:success',
        payload: { widgetId, credentialType: request.credentialType, durationMs },
      });

      return {
        success: true,
        status: mockResponse.status || 200,
        data: mockResponse.data as T,
        durationMs,
        tokensUsed: mockResponse.tokensUsed,
      };
    }

    // Default mock response
    const durationMs = Date.now() - startTime;

    if (accessCheck.grant) {
      accessCheck.grant.dailyRequestsUsed++;
      accessCheck.grant.totalRequests++;
    }

    this.emitEvent({
      type: 'proxy:success',
      payload: { widgetId, credentialType: request.credentialType, durationMs },
    });

    return {
      success: true,
      status: 200,
      data: { mock: true, operation: request.operation } as T,
      durationMs,
    };
  }

  onCredentialEvent(callback: (event: CredentialEvent) => void): () => void {
    this.eventListeners.add(callback);
    return () => {
      this.eventListeners.delete(callback);
    };
  }

  // ============================================================================
  // IMockCredentialService Implementation
  // ============================================================================

  addCredential(credential: StoredCredential): void {
    this.credentials.set(credential.id, credential);
  }

  removeCredential(credentialId: string): void {
    this.credentials.delete(credentialId);
  }

  addGrant(grant: CredentialGrant): void {
    this.grants.set(grant.id, grant);
  }

  removeGrant(grantId: string): void {
    this.grants.delete(grantId);
  }

  setMockApiResponse(
    credentialType: CredentialType,
    operation: ApiOperation,
    response: MockApiResponse
  ): void {
    if (!this.mockConfig.mockApiResponses) {
      this.mockConfig.mockApiResponses = {};
    }
    if (!this.mockConfig.mockApiResponses[credentialType]) {
      this.mockConfig.mockApiResponses[credentialType] = {};
    }
    this.mockConfig.mockApiResponses[credentialType]![operation] = response;
  }

  reset(): void {
    this.credentials.clear();
    this.grants.clear();
    this.eventListeners.clear();
    this.callHistory = [];
    this.operationCount = 0;

    if (this.mockConfig.initialCredentials) {
      this.mockConfig.initialCredentials.forEach(cred => this.credentials.set(cred.id, cred));
    }

    if (this.mockConfig.initialGrants) {
      this.mockConfig.initialGrants.forEach(grant => this.grants.set(grant.id, grant));
    }
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private emitEvent(event: CredentialEvent): void {
    this.eventListeners.forEach(listener => {
      try {
        listener(event);
      } catch (error) {
        console.error('[MockCredentialService] Event listener error:', error);
      }
    });
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a mock auth service
 */
export function createMockAuthService(config?: MockAuthConfig): MockAuthService {
  return new MockAuthService(config);
}

/**
 * Create a mock content service
 */
export function createMockContentService(userId: string, config?: MockContentConfig): MockContentService {
  return new MockContentService(userId, config);
}

/**
 * Create a mock data source service
 */
export function createMockDataSourceService(userId: string, config?: MockDataSourceConfig): MockDataSourceService {
  return new MockDataSourceService(userId, config);
}

/**
 * Create a mock credential service
 */
export function createMockCredentialService(userId: string, config?: MockCredentialConfig): MockCredentialService {
  return new MockCredentialService(userId, config);
}

/**
 * Create all mock services for a user
 */
export function createMockPlatformServices(
  userId: string,
  config?: {
    auth?: MockAuthConfig;
    content?: MockContentConfig;
    data?: MockDataSourceConfig;
    credentials?: MockCredentialConfig;
  }
): {
  auth: MockAuthService;
  content: MockContentService;
  data: MockDataSourceService;
  credentials: MockCredentialService;
} {
  return {
    auth: createMockAuthService(config?.auth),
    content: createMockContentService(userId, config?.content),
    data: createMockDataSourceService(userId, config?.data),
    credentials: createMockCredentialService(userId, config?.credentials),
  };
}
