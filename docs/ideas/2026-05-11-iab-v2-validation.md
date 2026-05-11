---
title: Validate IG-IAB v2 template (x-safari-https escape) on real iPhone
owner: Adam Badar
status: deferred
created_at: 2026-05-11
revisit_after: 2026-05-25
related_prs:
  - https://github.com/Adam-s-Builder-Club/yt-deeplink/tree/feat/v2-iab-template-test
related_research:
  - /Users/adam/Documents/GitHub/Bavi/docs/reviews/audits/iab-iOS-deep-link-research-2026-05-09.md
---

## What's deferred

A new IG-IAB template is deployed behind `?v=2` on `adambadar.com/yt/<slug>?v=2`. Branch `feat/v2-iab-template-test` is pushed to GitHub; production V1 (`adambadar.com/yt/<slug>` with no query param) is untouched.

The validation step (close-friends story post with the `?v=2` link, observe whether `x-safari-https://` actually escapes IG IAB on a current iPhone) was deferred. Until that test runs, V2 stays gated and is not the default.

## Why deferred (not killed)

May 2026 research confirmed:
- Custom schemes (`youtube://`) are silently swallowed by iOS IG IAB. CONFIRMED.
- Programmatic Universal Link navigation does not fire inside WKWebView. CONFIRMED.
- User-tap on plain `https://youtube.com/watch?v=` from inside IG IAB on iOS has a near-zero hit rate (not 30-70% as commonly cited; IG suppresses UL handoff for all third-party domains in IAB).
- `x-safari-https://` is documented in Mandiant's Nov 2025 DarkSword report as a working scheme to force Safari handoff on iOS 15/17/18/26 (not iOS 16). **NOT verified for IG IAB specifically.** This is the experiment.

The v2 template removes the JS auto-fire (definitively net-negative — no UL fire, can interfere with subsequent user tap) and uses two buttons: primary `x-safari-https://www.youtube.com/watch?v=<id>` (escape attempt), secondary plain `https://www.youtube.com/watch?v=<id>` (guaranteed YouTube web fallback inside the IAB).

Android side gets `intent://...?S.browser_fallback_url=...` for graceful fallback when YouTube app isn't installed.

## Current production analytics (claude-code-beginners slug, 60-day window via PostHog project 415768)

Snapshot taken 2026-05-11 14:23 UTC. First click 2026-05-08 19:29 UTC, last click 2026-05-11 08:57 UTC.

| Metric | Count | Share |
|---|---|---|
| Total clicks | 167 | 100% |
| iOS | 99 | 59% |
| Android | 37 | 22% |
| Desktop | 31 | 19% |
| **Instagram IAB** | **105** | **63%** |
| Native browser (Safari/Chrome) | 55 | 33% |
| Facebook IAB | 4 | 2% |
| Twitter IAB | 3 | 2% |

iOS-Instagram (the worst-case IAB) is the modal click. About 70% of traffic is from Canada (Adam's local network), 13% US, 9% India, rest scattered. Referrer is `l.instagram.com` (IG's link wrapper) for 56% of clicks.

Day-over-day decay (standard IG story 24h half-life):
- 2026-05-08: 94
- 2026-05-09: 60
- 2026-05-10: 10
- 2026-05-11: 3 (partial day)

## What we don't know

Click-to-view conversion. The Worker tracks clicks on the redirector, not whether the click actually resulted in a YouTube view or app open. This gap matters because V2's whole point is improving the click→view step. To measure properly, we'd need:
- YouTube Studio traffic-source data filtered by external URL ("youtube.com/watch?v=XFVy8_uTT3Y" referrer)
- Or session-stitching via PostHog + YouTube IFrame Player API analytics on the embed fallback page

Both are out of scope for the v2 experiment. Click-on-button (`btn` vs `btn-secondary`) tracking would be a cheap proxy and could be added when v2 ships.

## Test plan when picked up

1. Take a screenshot of the current `?v=2` interstitial on Adam's iPhone, in IG IAB, story-tap context.
2. Post a close-friends-only story with `adambadar.com/yt/claude-code-beginners?v=2`.
3. Tap own link from inside IG IAB.
4. Tap the big red "Watch on YouTube" button (`x-safari-https://`).
5. Record outcome:
   - **Safari opens** → x-safari-https escapes IG IAB. Confirmed unlock. Promote V2 to default, drop the `?v=2` gate, retire V1 template.
   - **Nothing happens** → IG swallows the scheme. Swap button order (plain `https://` becomes primary, drop the x-safari-https experiment), keep the rest of V2 (cleaner copy, no auto-fire, intent fallback URL).
   - **Confirmation dialog** → partial unlock. Record exact dialog text; may need different framing.
6. Repeat with one Android close-friend tester for the `intent://` + `browser_fallback_url` branch.
7. Decision in chat with Claude; merge or pivot the PR; redeploy.

## Decision tree

```
?v=2 test on real iPhone IG IAB
│
├── x-safari-https:// escapes → V2 promotes to default
│     ├── Drop ?v=2 gate (V2 becomes the only template)
│     ├── Delete renderInAppBrowserPage (V1) from src/template.ts
│     ├── Update README "Honest limits" section
│     └── Open PR, merge to main, redeploy
│
├── x-safari-https:// fails silently → V2 needs button reorder
│     ├── Make https://www.youtube.com/watch?v= primary (guaranteed-something)
│     ├── Drop x-safari-https experiment
│     ├── Keep the rest: no auto-fire, intent fallback URL, cleaner copy
│     └── Open PR, merge, redeploy
│
└── x-safari-https:// pops a confirmation dialog → middle path
      ├── Record exact dialog text + take screenshot
      ├── Maybe acceptable UX, maybe not (depends on the dialog wording)
      └── Decide with Claude based on the actual prompt seen
```

## Adjacent ideas worth queuing once this validates

1. **Click-through-button tracking**: PostHog event for `btn` vs `btn-secondary` taps so we can A/B button copy.
2. **YouTube view-conversion measurement**: pull YouTube Studio traffic-source data once a week and join against PostHog clicks by date.
3. **Multi-platform IAB coverage**: detection in `src/detect.ts` covers Instagram, TikTok, X, Facebook, LinkedIn, Snapchat, Pinterest, Reddit. Once v2 is validated on IG, the same template ships for all of them but each platform may need different escape testing (TikTok WebView behaves differently from IG WKWebView).
4. **Sitemap of yt-deeplink slugs**: when we publish more videos, the slug list grows; consider auto-generating `slugs.json` from a YouTube channel feed.
5. **Embed-in-place fallback**: for the "watch here" button, render an actual YouTube iframe instead of redirecting to youtube.com — viewer never leaves adambadar.com, video plays inline.

## How to revisit

1. `cd ~/Documents/GitHub/yt-deeplink && git checkout feat/v2-iab-template-test`
2. Re-curl the live URL with iOS-IG UA to confirm v2 still rendering:
   ```bash
   curl -s -A 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Instagram 380.0.0.0.0' \
     'https://adambadar.com/yt/claude-code-beginners?v=2' | grep -E 'x-safari|<a class'
   ```
3. Run the close-friends test per "Test plan" above.
4. Re-read May 2026 research at `/Users/adam/Documents/GitHub/Bavi/docs/reviews/audits/iab-iOS-deep-link-research-2026-05-09.md` (if filed) or the research-agent transcript before deciding, since IG IAB behavior has a ~7-day half-life on these claims.
