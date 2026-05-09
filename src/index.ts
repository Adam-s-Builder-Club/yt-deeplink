import slugMap from "../slugs.json";
import { detectPlatform } from "./detect";
import { writeToCloudflareAnalytics, sendToPostHog, ClickEvent } from "./analytics";
import { renderInAppBrowserPage, renderInAppBrowserPageV2, renderNativeRedirectPage } from "./template";

interface Env {
  ANALYTICS?: AnalyticsEngineDataset;
  POSTHOG_API_KEY?: string;
  POSTHOG_HOST?: string;
  PATH_PREFIX?: string;
  DEFAULT_CHANNEL_URL?: string;
}

const VIDEO_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;

function isValidVideoId(id: string): boolean {
  return VIDEO_ID_PATTERN.test(id);
}

function resolveVideoId(slugOrId: string): { videoId: string; slug: string | null } | null {
  if (isValidVideoId(slugOrId)) {
    return { videoId: slugOrId, slug: null };
  }
  const slugs = slugMap as Record<string, string>;
  const mapped = slugs[slugOrId.toLowerCase()];
  if (mapped && isValidVideoId(mapped)) {
    return { videoId: mapped, slug: slugOrId.toLowerCase() };
  }
  return null;
}

function fireAnalytics(env: Env, ctx: ExecutionContext, event: ClickEvent): void {
  if (env.ANALYTICS) {
    writeToCloudflareAnalytics(env.ANALYTICS, event);
  }
  if (env.POSTHOG_API_KEY) {
    ctx.waitUntil(
      sendToPostHog(
        env.POSTHOG_API_KEY,
        env.POSTHOG_HOST || "https://us.i.posthog.com",
        event,
      ),
    );
  }
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const prefix = (env.PATH_PREFIX || "/yt/").replace(/\/?$/, "/");

    // Bare prefix (e.g. /yt or /yt/) → bounce to the channel.
    if (url.pathname === prefix.slice(0, -1) || url.pathname === prefix) {
      const channel = env.DEFAULT_CHANNEL_URL || "https://youtube.com";
      return Response.redirect(channel, 302);
    }

    // Path must match the configured prefix.
    if (!url.pathname.startsWith(prefix)) {
      return new Response("Not found", { status: 404 });
    }

    const slugOrId = decodeURIComponent(url.pathname.slice(prefix.length).split("/")[0]);
    if (!slugOrId) {
      return Response.redirect(env.DEFAULT_CHANNEL_URL || "https://youtube.com", 302);
    }

    const resolved = resolveVideoId(slugOrId);
    if (!resolved) {
      return new Response(`Unknown video: ${slugOrId}`, {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }

    const { videoId, slug } = resolved;
    const ua = request.headers.get("User-Agent") || "";
    const platform = detectPlatform(ua);
    const cf = (request as unknown as { cf?: IncomingRequestCfProperties }).cf;

    const event: ClickEvent = {
      videoId,
      slug,
      platformOs: platform.os,
      inAppBrowser: platform.inAppBrowser,
      country: cf?.country ?? null,
      city: cf?.city ?? null,
      region: cf?.region ?? null,
      referrer: request.headers.get("Referer"),
      userAgent: ua || null,
      ip: request.headers.get("CF-Connecting-IP"),
      pathname: url.pathname,
      origin: url.origin,
    };
    fireAnalytics(env, ctx, event);

    const youtubeAppScheme = `youtube://watch?v=${videoId}`;
    const webUrl = `https://youtu.be/${videoId}`;
    const intentUrl = `intent://watch?v=${videoId}#Intent;package=com.google.android.youtube;scheme=https;end`;

    const headers = {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    };

    // V2 IAB template gate: ?v=2 selects the new template that uses
    // x-safari-https:// for iOS and intent:// with browser_fallback_url for
    // Android. Test path until close-friends validation, then promote to default.
    const useV2 = url.searchParams.get("v") === "2";

    if (platform.inAppBrowser) {
      if (useV2) {
        const canonicalWebUrl = `https://www.youtube.com/watch?v=${videoId}`;
        const intentUrlWithFallback = `intent://watch?v=${videoId}#Intent;package=com.google.android.youtube;scheme=https;S.browser_fallback_url=${encodeURIComponent(canonicalWebUrl)};end`;
        const primaryEscapeUrl =
          platform.os === "android"
            ? intentUrlWithFallback
            : `x-safari-https://www.youtube.com/watch?v=${videoId}`;

        return new Response(
          renderInAppBrowserPageV2({
            videoId,
            webUrl: canonicalWebUrl,
            primaryEscapeUrl,
            browser: platform.inAppBrowser,
          }),
          { status: 200, headers },
        );
      }

      return new Response(
        renderInAppBrowserPage({
          videoId,
          webUrl,
          youtubeAppScheme,
          intentUrl,
          platform: platform.os,
          browser: platform.inAppBrowser,
        }),
        { status: 200, headers },
      );
    }

    if (platform.os === "ios" || platform.os === "android") {
      const schemeUrl = platform.os === "android" ? intentUrl : youtubeAppScheme;
      return new Response(renderNativeRedirectPage(schemeUrl, webUrl), {
        status: 200,
        headers,
      });
    }

    return Response.redirect(webUrl, 302);
  },
};
