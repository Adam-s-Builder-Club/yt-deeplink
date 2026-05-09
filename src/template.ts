interface TemplateProps {
  videoId: string;
  webUrl: string;
  youtubeAppScheme: string;
  intentUrl: string;
  platform: string;
  browser: string;
}

interface TemplateV2Props {
  videoId: string;
  webUrl: string;
  primaryEscapeUrl: string;
  browser: string;
}

export function renderInAppBrowserPage(props: TemplateProps): string {
  const { webUrl, youtubeAppScheme, intentUrl, platform, browser } = props;
  const primaryUrl = platform === "android" ? intentUrl : youtubeAppScheme;
  const browserLabel = browser.charAt(0).toUpperCase() + browser.slice(1);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="robots" content="noindex">
  <title>Opening YouTube...</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #0f0f0f;
      color: #fff;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 32px 24px;
      text-align: center;
    }
    .logo {
      width: 64px; height: 44px;
      background: #ff0000;
      border-radius: 12px;
      display: flex; align-items: center; justify-content: center;
      margin-bottom: 24px;
    }
    .logo svg { width: 24px; height: 24px; fill: #fff; }
    h1 { font-size: 22px; margin: 0 0 8px; font-weight: 600; }
    p { font-size: 15px; margin: 0 0 28px; color: #aaa; line-height: 1.5; max-width: 320px; }
    .btn {
      background: #ff0000;
      color: #fff;
      padding: 16px 40px;
      border-radius: 999px;
      font-weight: 600;
      text-decoration: none;
      font-size: 16px;
      display: inline-block;
      transition: opacity 0.15s;
    }
    .btn:active { opacity: 0.8; }
    .btn-outline {
      background: transparent;
      border: 1px solid #444;
      color: #ddd;
      padding: 12px 28px;
      border-radius: 999px;
      text-decoration: none;
      font-size: 14px;
      display: inline-block;
      margin-top: 14px;
    }
    .hint {
      font-size: 12px;
      color: #666;
      margin-top: 36px;
      max-width: 320px;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="logo">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
  </div>
  <h1>Opening YouTube</h1>
  <p>Tap below to watch in the YouTube app.</p>
  <a class="btn" href="${primaryUrl}">Open in YouTube</a>
  <a class="btn-outline" href="${webUrl}">Continue in browser</a>
  <p class="hint">If this page stays here, tap the menu (•••) at the top right and choose "Open in browser" to leave ${browserLabel}.</p>
  <script>
    // Best-effort: try the app scheme automatically once on load.
    setTimeout(function () {
      try { window.location.href = ${JSON.stringify(primaryUrl)}; } catch (e) {}
    }, 100);
  </script>
</body>
</html>`;
}

/**
 * V2 in-app browser template (May 2026).
 *
 * Differences from V1:
 *   - Primary button uses `x-safari-https://` scheme on iOS (forces Safari handoff)
 *     or `intent://` with browser_fallback_url on Android, instead of `youtube://`
 *     which IG-IAB silently swallows.
 *   - No JS auto-fire setTimeout. Programmatic navigation does not trigger
 *     iOS Universal Link interception inside WKWebView and can interfere with
 *     subsequent user taps.
 *   - Two buttons total: primary "Watch on YouTube" (escape attempt) and
 *     secondary "Watch here" (guaranteed YouTube web fallback inside the IAB).
 *   - Clearer manual-escape hint at the bottom.
 *
 * Currently gated behind `?v=2` query param for close-friends testing.
 * Promote to default once verified to actually escape IG-IAB on a real iPhone.
 */
export function renderInAppBrowserPageV2(props: TemplateV2Props): string {
  const { webUrl, primaryEscapeUrl, browser } = props;
  const browserLabel = browser.charAt(0).toUpperCase() + browser.slice(1);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="robots" content="noindex">
  <title>Watch on YouTube</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #0f0f0f;
      color: #fff;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 32px 24px;
      text-align: center;
    }
    .logo {
      width: 64px; height: 44px;
      background: #ff0000;
      border-radius: 12px;
      display: flex; align-items: center; justify-content: center;
      margin-bottom: 24px;
    }
    .logo svg { width: 24px; height: 24px; fill: #fff; }
    h1 { font-size: 22px; margin: 0 0 8px; font-weight: 600; }
    p.lead { font-size: 15px; margin: 0 0 28px; color: #aaa; line-height: 1.5; max-width: 320px; }
    .btn {
      background: #ff0000;
      color: #fff;
      padding: 16px 40px;
      border-radius: 999px;
      font-weight: 600;
      text-decoration: none;
      font-size: 16px;
      display: inline-block;
      transition: opacity 0.15s;
      min-width: 220px;
    }
    .btn:active { opacity: 0.8; }
    .btn-secondary {
      background: transparent;
      border: 1px solid #444;
      color: #ddd;
      padding: 14px 32px;
      border-radius: 999px;
      text-decoration: none;
      font-size: 15px;
      display: inline-block;
      margin-top: 14px;
      min-width: 220px;
    }
    .hint {
      font-size: 12px;
      color: #666;
      margin-top: 36px;
      max-width: 320px;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="logo">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
  </div>
  <h1>Watch on YouTube</h1>
  <p class="lead">Tap below to start watching.</p>
  <a class="btn" href="${primaryEscapeUrl}">Watch on YouTube</a>
  <a class="btn-secondary" href="${webUrl}">Watch here</a>
  <p class="hint">If neither button works, tap the menu (•••) at the top right and choose "Open in External Browser" to leave ${browserLabel}.</p>
</body>
</html>`;
}

export function renderNativeRedirectPage(schemeUrl: string, webUrl: string): string {
  const escapedScheme = JSON.stringify(schemeUrl);
  const escapedWeb = JSON.stringify(webUrl);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta http-equiv="refresh" content="1;url=${webUrl}">
  <title>Opening YouTube...</title>
  <script>
    window.location.href = ${escapedScheme};
    setTimeout(function () { window.location.href = ${escapedWeb}; }, 800);
  </script>
</head>
<body style="margin:0;padding:24px;font-family:-apple-system,sans-serif;background:#0f0f0f;color:#fff;">Opening YouTube...</body>
</html>`;
}
