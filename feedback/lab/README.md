# Professor’s Lab

Private, read-only research dashboard for the feedback database. Public Type Effectively remains a static site; the Lab is a separate Worker with no public link or read endpoint on the collector.

## Open the Lab

[Professor’s Lab](https://professors-lab.zcheilcz.workers.dev/). It fails closed until configured. In Cloudflare → Workers & Pages → professors-lab → Settings → Variables and Secrets, add a **Secret** named `LAB_PASSWORD`. Use a password-manager-generated random ASCII password of at least 32 characters. Save/deploy, then open the Lab and authenticate as `professor` with that password. Never put the secret in GitHub, URLs, or frontend code. Rotate it by replacing the secret. Browser HTTP Basic Auth may cache credentials until the private window or browser session closes; use a private window on shared devices.

The Worker uses HTTPS, verifies the secret before querying D1, rejects other HTTP methods, prevents caching/framing, and has no cross-origin data access. Cloudflare observability is disabled. Cloudflare Access with an explicit maintainer allowlist is preferred if enabled later. Until then a high-entropy secret is essential; there is no per-client login throttling in this Worker.

## Research workflow

Filter by rolling UTC time range, rendered model version, rating, and written feedback. Inspect a version’s output distributions and fit means, then review low-rated cards and comments in context. Each distribution shows rated sample size; all optional ratings are excluded from mean when absent. Version comparison ignores only the selected version filter. The typing/move distributions count occurrences per card; do not sum them as unique submissions. Export the filtered slice to CSV (maximum 5,000 rows; narrow filters if needed). No editing or deletion is exposed in the Lab.

Submissions are **not** unique visitors or a representative dataset; they are voluntary, unverified observations. Avoid interpreting a low-volume version’s fit average as statistical evidence. Keep raw exports private. Data deletion remains through the authenticated D1 console.

## Deployment

Deploy a separate Cloudflare Worker named `professors-lab`, main module `feedback/lab/worker.mjs`, plus `feedback/lab/analytics.mjs` and `feedback/lab/view.mjs` with the same relative paths. Bind `DB` to existing D1 database `type-effectively-feedback`. Set compatibility date 2026-12-04, disable observability and preview URLs, enable workers.dev, set LAB_PASSWORD separately. Do not expose the D1 API token to the browser. The worker code does not write to D1.

## Before a public launch

- Verify one real submission end-to-end and remove the test entry in D1.
- Confirm the Lab rejects anonymous requests and that the owner can log in.
- Verify managed Turnstile succeeds with a real visitor and rejects replay or invalid tokens. Current collector cap: 1,000 verified submissions per UTC day. CORS alone does not prevent scripted requests.
- Watch submission count, low-fit cards, and comments by rendered version during the launch; distinguish feedback from traffic/conversion metrics.

The Engagement analytics section uses aggregate daily counters, not individual visitor records. The time window applies to UTC calendar dates independently of version, rating and comment filters. Feedback confirmation counts are approximate browser events, separate from verified stored submissions. No change to the private card CSV. Apply the engagement migration before deploying; if counters are unavailable, the feedback dashboard remains accessible.
