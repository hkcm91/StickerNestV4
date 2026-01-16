# SPEC: Notion Bridge

## Overview
A bridge widget that connects Notion databases to StickerNest's data binding system. This serves as the template for all external bridges.

## Requirements Summary
- **Sync Direction**: Read-only first (pull from Notion)
- **Auth**: OAuth 2.0
- **Caching**: Local cache in Supabase for offline support

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    NOTION BRIDGE FLOW                        │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  Notion API          Bridge Service         StickerNest     │
│  ┌─────────────┐     ┌─────────────┐     ┌─────────────┐    │
│  │   Notion    │────▶│   Notion    │────▶│  DataAPI    │    │
│  │  Database   │     │   Bridge    │     │  (schemas)  │    │
│  └─────────────┘     │   Service   │     └─────────────┘    │
│                      └──────┬──────┘            │           │
│                             │                   │           │
│                             ▼                   ▼           │
│                      ┌─────────────┐     ┌─────────────┐    │
│                      │ Bridge Cache│     │ View Widget │    │
│                      │  (Supabase) │     │  (display)  │    │
│                      └─────────────┘     └─────────────┘    │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## OAuth 2.0 Flow

### 1. Connection Initiation

```typescript
// User clicks "Connect Notion" in bridge settings

async function initiateNotionOAuth(): Promise<void> {
  const state = generateSecureState();
  const redirectUri = `${window.location.origin}/api/auth/notion/callback`;

  // Store state for verification
  sessionStorage.setItem('notion_oauth_state', state);

  const authUrl = new URL('https://api.notion.com/v1/oauth/authorize');
  authUrl.searchParams.set('client_id', NOTION_CLIENT_ID);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('owner', 'user');
  authUrl.searchParams.set('state', state);

  window.location.href = authUrl.toString();
}
```

### 2. Callback Handler (Edge Function)

```typescript
// supabase/functions/notion-oauth-callback/index.ts

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');

  // Exchange code for tokens
  const tokenResponse = await fetch('https://api.notion.com/v1/oauth/token', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${btoa(`${NOTION_CLIENT_ID}:${NOTION_CLIENT_SECRET}`)}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      code,
      redirect_uri: `${SITE_URL}/api/auth/notion/callback`,
    }),
  });

  const tokens = await tokenResponse.json();

  // Store tokens securely in user's profile
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
  await supabase
    .from('user_integrations')
    .upsert({
      user_id: userId,
      provider: 'notion',
      access_token: encrypt(tokens.access_token),
      workspace_id: tokens.workspace_id,
      workspace_name: tokens.workspace_name,
      bot_id: tokens.bot_id,
      expires_at: null, // Notion tokens don't expire
    });

  // Redirect back to app
  return Response.redirect(`${SITE_URL}/settings/integrations?notion=connected`);
});
```

---

## Database Schema

```sql
-- Store user's external integrations
CREATE TABLE user_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,           -- 'notion', 'obsidian', etc.

  -- Encrypted credentials (never exposed to client)
  access_token TEXT,                -- Encrypted
  refresh_token TEXT,               -- Encrypted (if applicable)

  -- Provider-specific metadata
  metadata JSONB DEFAULT '{}',      -- workspace_id, workspace_name, etc.

  -- Status
  status TEXT DEFAULT 'active',     -- 'active', 'expired', 'revoked'
  last_sync_at TIMESTAMPTZ,
  error_message TEXT,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE(user_id, provider)
);

-- Cache external data locally
CREATE TABLE bridge_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  integration_id UUID NOT NULL REFERENCES user_integrations(id) ON DELETE CASCADE,

  -- Source identification
  source_type TEXT NOT NULL,        -- 'notion_database', 'notion_page', etc.
  source_id TEXT NOT NULL,          -- Notion database ID

  -- Cached data
  data JSONB NOT NULL,
  schema JSONB NOT NULL,            -- Inferred schema from Notion properties

  -- Sync metadata
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  etag TEXT,                        -- For conditional requests
  stale_after TIMESTAMPTZ,          -- When to refresh

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE(integration_id, source_type, source_id)
);

-- Indexes
CREATE INDEX idx_bridge_cache_integration ON bridge_cache(integration_id);
CREATE INDEX idx_bridge_cache_stale ON bridge_cache(stale_after);

-- RLS
ALTER TABLE user_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE bridge_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own integrations"
  ON user_integrations FOR ALL
  USING (auth.uid() = user_id);

CREATE POLICY "Users can read own cache"
  ON bridge_cache FOR SELECT
  USING (auth.uid() = user_id);
```

---

## Notion Bridge Service

```typescript
// src/services/bridges/NotionBridgeService.ts

export class NotionBridgeService implements BridgeService {
  private integration: UserIntegration | null = null;

  // === CONNECTION ===

  async connect(): Promise<void> {
    initiateNotionOAuth();
  }

  async disconnect(): Promise<void> {
    await supabase
      .from('user_integrations')
      .delete()
      .eq('user_id', userId)
      .eq('provider', 'notion');
  }

  async getConnectionStatus(): Promise<ConnectionStatus> {
    const { data } = await supabase
      .from('user_integrations')
      .select('*')
      .eq('user_id', userId)
      .eq('provider', 'notion')
      .single();

    if (!data) return { connected: false };

    return {
      connected: true,
      workspaceName: data.metadata.workspace_name,
      lastSyncAt: data.last_sync_at,
    };
  }

  // === DATABASE DISCOVERY ===

  async listDatabases(): Promise<NotionDatabase[]> {
    const response = await this.notionRequest('/v1/search', {
      method: 'POST',
      body: JSON.stringify({
        filter: { property: 'object', value: 'database' },
      }),
    });

    return response.results.map((db: any) => ({
      id: db.id,
      title: db.title[0]?.plain_text ?? 'Untitled',
      icon: db.icon,
      properties: db.properties,
    }));
  }

  async getDatabase(databaseId: string): Promise<NotionDatabase> {
    const response = await this.notionRequest(`/v1/databases/${databaseId}`);
    return this.mapDatabase(response);
  }

  // === SCHEMA INFERENCE ===

  async inferSchema(databaseId: string): Promise<SchemaDefinition> {
    const db = await this.getDatabase(databaseId);

    const fields: FieldDefinition[] = Object.entries(db.properties).map(
      ([name, prop]: [string, any]) => ({
        name: this.slugify(name),
        displayName: name,
        type: this.mapNotionType(prop.type),
        required: false,
        notionProperty: name,  // Store original name for mapping
      })
    );

    return {
      namespace: 'bridge.notion',
      name: databaseId,
      version: 1,
      displayName: db.title,
      fields,
      relationships: [],
      visibility: 'private',
    };
  }

  private mapNotionType(notionType: string): FieldType {
    const typeMap: Record<string, FieldType> = {
      title: 'text',
      rich_text: 'richtext',
      number: 'number',
      select: 'enum',
      multi_select: 'enum_multi',
      date: 'datetime',
      checkbox: 'boolean',
      url: 'url',
      email: 'email',
      files: 'asset_ref',
      relation: 'relation',
    };
    return typeMap[notionType] ?? 'text';
  }

  // === DATA FETCHING ===

  async queryDatabase(
    databaseId: string,
    options?: QueryOptions
  ): Promise<QueryResult> {
    // Check cache first
    const cached = await this.getCached(databaseId);
    if (cached && !this.isStale(cached)) {
      return this.filterCached(cached.data, options);
    }

    // Fetch from Notion
    const response = await this.notionRequest(
      `/v1/databases/${databaseId}/query`,
      {
        method: 'POST',
        body: JSON.stringify(this.buildNotionQuery(options)),
      }
    );

    const data = response.results.map((page: any) =>
      this.mapPageToRecord(page)
    );

    // Update cache
    await this.updateCache(databaseId, data);

    return {
      data,
      count: data.length,
      hasMore: response.has_more,
    };
  }

  private mapPageToRecord(page: any): Record<string, unknown> {
    const record: Record<string, unknown> = {
      id: page.id,
      created_at: page.created_time,
      updated_at: page.last_edited_time,
    };

    for (const [key, prop] of Object.entries(page.properties)) {
      record[this.slugify(key)] = this.extractPropertyValue(prop);
    }

    return record;
  }

  private extractPropertyValue(prop: any): unknown {
    switch (prop.type) {
      case 'title':
        return prop.title[0]?.plain_text ?? '';
      case 'rich_text':
        return prop.rich_text.map((t: any) => t.plain_text).join('');
      case 'number':
        return prop.number;
      case 'select':
        return prop.select?.name ?? null;
      case 'multi_select':
        return prop.multi_select.map((s: any) => s.name);
      case 'date':
        return prop.date?.start ?? null;
      case 'checkbox':
        return prop.checkbox;
      case 'url':
        return prop.url;
      case 'email':
        return prop.email;
      case 'files':
        return prop.files.map((f: any) => f.file?.url ?? f.external?.url);
      default:
        return null;
    }
  }

  // === CACHING ===

  private async getCached(databaseId: string): Promise<CachedData | null> {
    const { data } = await supabase
      .from('bridge_cache')
      .select('*')
      .eq('integration_id', this.integration!.id)
      .eq('source_id', databaseId)
      .single();

    return data;
  }

  private async updateCache(
    databaseId: string,
    data: Record<string, unknown>[]
  ): Promise<void> {
    const staleAfter = new Date(Date.now() + CACHE_TTL_MS);

    await supabase.from('bridge_cache').upsert({
      integration_id: this.integration!.id,
      user_id: userId,
      source_type: 'notion_database',
      source_id: databaseId,
      data,
      schema: await this.inferSchema(databaseId),
      last_synced_at: new Date().toISOString(),
      stale_after: staleAfter.toISOString(),
    });
  }

  private isStale(cached: CachedData): boolean {
    return new Date(cached.stale_after) < new Date();
  }

  // === API HELPERS ===

  private async notionRequest(
    path: string,
    options: RequestInit = {}
  ): Promise<any> {
    // Get decrypted token via edge function (never expose to client)
    const { data: tokenData } = await supabase.functions.invoke(
      'get-notion-token'
    );

    const response = await fetch(`https://api.notion.com${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      throw new NotionAPIError(response.status, await response.text());
    }

    return response.json();
  }

  private slugify(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  }
}

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
```

---

## Bridge Widget UI

```typescript
// src/widgets/builtin/bridges/notion/NotionBridgeWidget.tsx

export function NotionBridgeWidget() {
  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [databases, setDatabases] = useState<NotionDatabase[]>([]);
  const [selectedDb, setSelectedDb] = useState<string | null>(null);

  const bridge = useMemo(() => new NotionBridgeService(), []);

  useEffect(() => {
    bridge.getConnectionStatus().then(setStatus);
  }, []);

  if (!status?.connected) {
    return (
      <div className="notion-bridge-connect">
        <NotionLogo />
        <h3>Connect to Notion</h3>
        <p>Import databases from your Notion workspace</p>
        <Button onClick={() => bridge.connect()}>
          Connect Notion Account
        </Button>
      </div>
    );
  }

  return (
    <div className="notion-bridge-config">
      <header>
        <NotionLogo />
        <span>Connected to {status.workspaceName}</span>
        <Button variant="ghost" onClick={() => bridge.disconnect()}>
          Disconnect
        </Button>
      </header>

      <section>
        <h4>Select a Database</h4>
        <DatabaseList
          databases={databases}
          selected={selectedDb}
          onSelect={setSelectedDb}
        />
      </section>

      {selectedDb && (
        <section>
          <h4>Schema Preview</h4>
          <SchemaPreview databaseId={selectedDb} bridge={bridge} />
          <Button onClick={() => createBridgeDataSource(selectedDb)}>
            Create Data Source
          </Button>
        </section>
      )}
    </div>
  );
}
```

---

## DataAPI Integration

```typescript
// The bridge exposes data through the standard DataAPI

// Query Notion data like any other schema
const result = await dataAPI.query({
  schema: 'bridge.notion.abc123',  // database ID
});

// Subscribe to updates (triggers cache refresh)
dataAPI.subscribe(
  { schema: 'bridge.notion.abc123' },
  (data) => console.log('Notion data updated', data)
);
```

---

## Files to Create

1. `supabase/functions/notion-oauth-callback/index.ts` - OAuth callback
2. `supabase/functions/get-notion-token/index.ts` - Secure token access
3. `supabase/migrations/XXX_bridge_infrastructure.sql` - DB tables
4. `src/services/bridges/NotionBridgeService.ts` - Core service
5. `src/services/bridges/types.ts` - Bridge interfaces
6. `src/widgets/builtin/bridges/notion/` - Bridge widget UI
7. `src/hooks/useNotionBridge.ts` - React hook
8. `src/tests/NotionBridgeService.test.ts` - Tests

---

## Test Cases

```typescript
describe('NotionBridgeService', () => {
  describe('connection', () => {
    it('initiates OAuth flow', () => {});
    it('stores tokens securely', () => {});
    it('disconnects and clears data', () => {});
  });

  describe('schema inference', () => {
    it('maps Notion property types to StickerNest types', () => {});
    it('handles all Notion property types', () => {});
  });

  describe('data fetching', () => {
    it('fetches database records', () => {});
    it('uses cache when fresh', () => {});
    it('refreshes cache when stale', () => {});
    it('handles pagination', () => {});
  });

  describe('error handling', () => {
    it('handles rate limits gracefully', () => {});
    it('handles expired tokens', () => {});
    it('handles network failures', () => {});
  });
});
```
