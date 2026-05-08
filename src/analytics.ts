export interface ClickEvent {
  videoId: string;
  slug: string | null;
  platformOs: string;
  inAppBrowser: string | null;
  country: string | null;
  city: string | null;
  region: string | null;
  referrer: string | null;
  userAgent: string | null;
  ip: string | null;
  pathname: string;
  origin: string;
}

const TRUNCATE = (s: string | null, max: number): string =>
  s ? (s.length > max ? s.slice(0, max) : s) : "";

export function writeToCloudflareAnalytics(
  dataset: AnalyticsEngineDataset,
  event: ClickEvent,
): void {
  try {
    dataset.writeDataPoint({
      indexes: [event.videoId],
      blobs: [
        event.videoId,
        event.slug ?? "",
        event.platformOs,
        event.inAppBrowser ?? "",
        event.country ?? "",
        event.city ?? "",
        event.region ?? "",
        TRUNCATE(event.referrer, 256),
        TRUNCATE(event.userAgent, 512),
      ],
      doubles: [Date.now()],
    });
  } catch (err) {
    console.error("cf-analytics error", err);
  }
}

export async function sendToPostHog(
  apiKey: string,
  host: string,
  event: ClickEvent,
): Promise<void> {
  try {
    const distinctId = event.ip ? `ip:${event.ip}` : `anon:${crypto.randomUUID()}`;
    const res = await fetch(`${host.replace(/\/$/, "")}/i/v0/e/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        event: "yt_deeplink_click",
        distinct_id: distinctId,
        timestamp: new Date().toISOString(),
        properties: {
          video_id: event.videoId,
          slug: event.slug,
          platform_os: event.platformOs,
          in_app_browser: event.inAppBrowser,
          country: event.country,
          city: event.city,
          region: event.region,
          $referrer: event.referrer,
          $user_agent: event.userAgent,
          $ip: event.ip,
          $current_url: `${event.origin}${event.pathname}`,
        },
      }),
    });
    if (!res.ok) {
      console.error("posthog error", res.status, await res.text());
    }
  } catch (err) {
    console.error("posthog send failed", err);
  }
}
