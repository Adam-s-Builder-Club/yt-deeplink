# yt-deeplink

Open-source YouTube deep-link redirector for Cloudflare Workers. Tap a link in Instagram, TikTok, X, or anywhere else: it opens the YouTube app instantly if installed, falls back to the web cleanly if not. Click analytics included out of the box.

Built because every "smartlink" service charges a subscription for what is fundamentally 100 lines of code.

## What it does

- **Pretty slug URLs**: `yourdomain.com/yt/claude-code-beginners` resolves to a video ID via a JSON map you control.
- **Raw video ID URLs work too**: `yourdomain.com/yt/XFVy8_uTT3Y` works without any config.
- **iOS deep linking**: tries `youtube://` URL scheme; opens YouTube app if installed; falls back to `youtu.be` if not.
- **Android deep linking**: uses Android intent URLs (`intent://...package=com.google.android.youtube`) with the same fallback.
- **In-app browser handling**: detects Instagram, TikTok, X, Facebook, LinkedIn, Snapchat, Pinterest, Reddit. Serves a clean "Open in YouTube" page that triggers the scheme on user tap (the only reliable way past in-app browsers).
- **Desktop**: simple 302 to `youtu.be`.
- **Analytics built in**: every click is logged with platform, in-app browser, country, city, referrer, user agent. Two providers supported simultaneously:
  - **Cloudflare Analytics Engine** (free, zero setup, queryable via SQL).
  - **PostHog** (optional, opt-in via env var, gets you pretty dashboards out of the box).

## Honest limits

There is no service that fully bypasses Instagram's in-app browser on iOS. The IAB silently blocks JS-driven URL scheme redirects. The "Open in YouTube" button + user-tap pattern is the best anyone can do. If you click your own link in Instagram and see a button instead of jumping straight to YouTube, that is working as designed.

## Quick start

You need a Cloudflare account and a domain on Cloudflare DNS. The whole thing fits in the free tier.

```bash
git clone https://github.com/Adam-s-Builder-Club/yt-deeplink.git
cd yt-deeplink
npm install
```

### 1. Edit `slugs.json`

Map memorable slugs to YouTube video IDs:

```json
{
  "claude-code-beginners": "XFVy8_uTT3Y",
  "my-second-video": "abcDEF12345"
}
```

You can skip this entirely and just use raw video IDs in your URLs. Slugs are optional sugar.

### 2. Edit `wrangler.toml`

Set your default channel (the bare `/yt/` URL bounces here):

```toml
[vars]
DEFAULT_CHANNEL_URL = "https://youtube.com/@yourhandle"
```

### 3. Deploy

```bash
npx wrangler login          # one-time OAuth into your Cloudflare account
npx wrangler deploy
```

This deploys the Worker but does not yet attach it to your domain.

### 4. Wire the route

In the Cloudflare dashboard:

1. Go to **Workers & Pages** → **yt-deeplink** → **Settings** → **Triggers**.
2. Click **Add route**.
3. Pattern: `yourdomain.com/yt/*`. Pick the zone.
4. Save.

(Or add it to `wrangler.toml`:)

```toml
routes = [{ pattern = "yourdomain.com/yt/*", zone_name = "yourdomain.com" }]
```

Then re-run `npx wrangler deploy`.

### 5. Test

Open `https://yourdomain.com/yt/<your-slug>` on your phone. You should land in the YouTube app (or be offered an "Open in YouTube" button if you are in an in-app browser).

## Analytics

### Cloudflare Analytics Engine (default, free)

Already wired via the `[[analytics_engine_datasets]]` binding in `wrangler.toml`. Every click writes a data point with:

- **Index**: `video_id`
- **Blobs**: `video_id`, `slug`, `platform_os`, `in_app_browser`, `country`, `city`, `region`, `referrer`, `user_agent`
- **Doubles**: `timestamp_ms`

Query via the [Cloudflare Analytics Engine SQL API](https://developers.cloudflare.com/analytics/analytics-engine/sql-api/):

```bash
curl "https://api.cloudflare.com/client/v4/accounts/<account_id>/analytics_engine/sql" \
  -H "Authorization: Bearer <api_token>" \
  -d "SELECT blob1 AS video_id, blob3 AS platform, blob5 AS country, count() AS clicks
      FROM yt_deeplink_clicks
      WHERE timestamp > now() - INTERVAL '7' DAY
      GROUP BY video_id, platform, country
      ORDER BY clicks DESC"
```

For pretty charts, point Grafana at the SQL endpoint or build a tiny dashboard.

### PostHog (optional, richer dashboards)

Set the secret:

```bash
npx wrangler secret put POSTHOG_API_KEY
# paste your project token (phc_...)
```

Optionally override the host (defaults to `https://us.i.posthog.com`):

```bash
npx wrangler secret put POSTHOG_HOST
# e.g. https://eu.i.posthog.com
```

Every click sends a `yt_deeplink_click` event with these properties:

- `video_id`, `slug`, `platform_os`, `in_app_browser`
- `country`, `city`, `region`
- `$referrer`, `$user_agent`, `$ip`, `$current_url`

PostHog auto-detects geo from IP, so insights, funnels, world maps, and breakdowns all work without further config.

## Architecture

```
User taps link in Instagram
        │
        ▼
yourdomain.com/yt/claude-code-beginners
        │
        ▼
┌──────────────────────────────────────┐
│  Cloudflare Worker (yt-deeplink)     │
│                                       │
│  1. Parse path → slug or raw ID      │
│  2. Resolve via slugs.json            │
│  3. Detect platform + in-app browser  │
│  4. Fire analytics (CF AE + PostHog)  │
│  5. Choose redirect strategy          │
└──────────────────────────────────────┘
        │
        ├── Desktop: 302 → youtu.be
        ├── iOS native browser: try youtube://, fall back to youtu.be
        ├── Android native browser: try intent://, fall back to youtu.be
        └── In-app browser: HTML page with "Open in YouTube" button
```

## File map

```
yt-deeplink/
├── src/
│   ├── index.ts          # Worker entry, request routing
│   ├── detect.ts         # User agent + in-app browser classification
│   ├── analytics.ts      # Cloudflare Analytics Engine + PostHog senders
│   └── template.ts       # HTML response templates
├── slugs.json            # Edit this: slug → video ID map
├── wrangler.toml         # Cloudflare Worker config
├── package.json
├── tsconfig.json
└── README.md
```

## Development

```bash
npm install
npm run dev         # local Worker at http://localhost:8787
npm run typecheck
npm run deploy
npm run tail        # stream production logs
```

Test the local Worker:

```bash
curl -i http://localhost:8787/yt/claude-code-beginners
curl -i -A "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Instagram 312.0.0" \
  http://localhost:8787/yt/claude-code-beginners
```

## Customization

- **Path prefix**: change `PATH_PREFIX` in `wrangler.toml` if you want `/v/` or `/watch/` instead of `/yt/`.
- **Add slugs**: edit `slugs.json`, redeploy. No code change needed.
- **Different fallback for desktop**: edit `src/index.ts`, the desktop branch returns `Response.redirect(webUrl, 302)`. Change to `youtube.com/watch?v=...` if you prefer the full site.
- **More in-app browsers**: edit `src/detect.ts`. The list covers the major platforms but is easy to extend.
- **Different YouTube URL**: edit the `webUrl` const in `src/index.ts` if you want `youtube.com/watch?v=` instead of `youtu.be/`.

## Why this exists

I posted a YouTube video to Instagram. Tapping the link in Instagram opened an in-app browser, then redirected to mobile YouTube web. Friction. Looked at the deep-link services, they all wanted $9-$29/mo for what is essentially this file. Built it in an afternoon. Open-sourced it.

If this saves you a subscription, give it a ⭐ on GitHub.

## License

MIT. Use it for anything.
