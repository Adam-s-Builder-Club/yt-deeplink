export type OS = "ios" | "android" | "desktop";
export type InAppBrowser =
  | "instagram"
  | "tiktok"
  | "twitter"
  | "facebook"
  | "linkedin"
  | "snapchat"
  | "pinterest"
  | "reddit"
  | null;

export interface PlatformInfo {
  os: OS;
  inAppBrowser: InAppBrowser;
}

export function detectPlatform(ua: string): PlatformInfo {
  const lower = ua.toLowerCase();

  let os: OS = "desktop";
  if (/iphone|ipod|ipad/.test(lower)) os = "ios";
  else if (/android/.test(lower)) os = "android";
  // iPadOS 13+ reports "macintosh" but with touch support
  else if (/macintosh/.test(lower) && /mobile/.test(lower)) os = "ios";

  let inAppBrowser: InAppBrowser = null;
  if (/instagram/.test(lower)) inAppBrowser = "instagram";
  else if (/tiktok|musically|bytedancewebview|bytelocale/.test(lower)) inAppBrowser = "tiktok";
  else if (/twitter|twitterandroid|com\.twitter/.test(lower)) inAppBrowser = "twitter";
  else if (/fban|fbav|fb_iab|fbios|fb4a/.test(lower)) inAppBrowser = "facebook";
  else if (/linkedinapp/.test(lower)) inAppBrowser = "linkedin";
  else if (/snapchat/.test(lower)) inAppBrowser = "snapchat";
  else if (/pinterest/.test(lower)) inAppBrowser = "pinterest";
  else if (/redditapp/.test(lower)) inAppBrowser = "reddit";

  return { os, inAppBrowser };
}
