# StickerNest Notion Public Integration

## Integration Details

- **Integration Name**: StickerNest
- **Integration Type**: Public
- **Integration ID**: `2f0d872b-594c-8052-a463-003782fb6a65`
- **Workspace**: Kimber Maddox's Notion

## OAuth Credentials

```
NOTION_CLIENT_ID=2f0d872b-594c-8052-a463-003782fb6a65
NOTION_CLIENT_SECRET=secret_HGZP2Fnjm1YcPBZuvoWdoAyOBBLzWiKyL8nCGPLsUEj
```

## URLs Configured

| Field | Value |
|-------|-------|
| Website | https://stickernest-frontend.vercel.app |
| Tagline | Interactive canvas and widget platform - sync your Notion databases to create dynamic dashboards |
| Privacy Policy | https://stickernest-frontend.vercel.app/privacy |
| Terms of Use | https://stickernest-frontend.vercel.app/terms |
| Support Email | support@stickernest.com |
| Redirect URI | https://stickernest-frontend.vercel.app/auth/callback |

## Authorization URL

Use this URL to initiate the OAuth flow:

```
https://api.notion.com/v1/oauth/authorize?client_id=2f0d872b-594c-8052-a463-003782fb6a65&response_type=code&owner=user&redirect_uri=https%3A%2F%2Fstickernest-frontend.vercel.app%2Fauth%2Fcallback
```

## Integration Dashboard

Manage your integration at:
https://www.notion.so/profile/integrations/public/2f0d872b-594c-8052-a463-003782fb6a65

## Setup Instructions for Production

1. Add the following environment variables to Vercel:
   - `NOTION_CLIENT_ID`: `2f0d872b-594c-8052-a463-003782fb6a65`
   - `NOTION_CLIENT_SECRET`: `secret_HGZP2Fnjm1YcPBZuvoWdoAyOBBLzWiKyL8nCGPLsUEj`

2. The callback URL `/auth/callback` already exists in your app router

3. Update your Notion API service to use these credentials for public OAuth

## Notes

- Logo: Currently using Notion's default ghost logo. Upload a 512x512 logo at the dashboard link above
- Created: January 22, 2026
