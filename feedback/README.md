# Private result feedback

The static GitHub Pages calculator loads Cloudflare Turnstile only after a personal-build visitor opens the private feedback panel and consents. The card is sent only when they press Submit. The payload is the exported **Personality Card** fields (not the trained card), optional 1–5 fit rating, optional comment, and a random request ID for idempotency. Cloudflare D1 adds a UTC timestamp. No name, email, raw scores, share URL, IP or user-agent is stored by this application. Hosting infrastructure may process ordinary network metadata. Comments may contain identifying information: visitors are asked not to provide it. Random samples are excluded in the UI.

## Maintainer access

The separate [Professor’s Lab](lab/README.md) provides a private browser dashboard, filters, individual card inspection and CSV export. The SQL console remains available for direct analysis and deletion.

Cloudflare dashboard → Workers & Pages → D1 → type-effectively-feedback → Console. Query:
```sql
SELECT submitted_at, fit, json_extract(card_json,'$.title') AS archetype,
       json_extract(card_json,'$.identity') AS identity,
       json_extract(card_json,'$.tritype') AS tritype,
       json_extract(card_json,'$.types') AS types,
       json_extract(card_json,'$.renderVersion') AS model_version, feedback, card_json
FROM submissions ORDER BY submitted_at DESC;
```
Distribution and rating summaries:
```sql
SELECT json_extract(card_json,'$.renderVersion') AS model_version,
       count(*) AS submissions, count(fit) AS rated, avg(fit) AS mean_fit
FROM submissions GROUP BY model_version;
```
Delete records no longer needed through the authenticated console. Keep exports private. Treat feedback as voluntary, unverified, self-selected observations, not a representative population or unique-user metric. Public GitHub issues remain separate.

## Deployment
D1 schema is in schema.sql. Worker entrypoint feedback/worker.mjs imports src/result-submission.mjs; deploy both modules with matching relative paths, DB binding named DB, compatibility date 2026-12-04, workers.dev enabled, observability/logging disabled. The frontend uses the HTTPS worker endpoint in src/feedback-ui.mjs. The endpoint accepts the GitHub Pages origin only and has no public read route. A managed Turnstile widget validates each new submission with server-side Siteverify (production hostname aetherayel.github.io and action submit_feedback). Tokens are single-use; an idempotent retry requires fresh verification. The token, IP, and secret are not stored in D1. The worker uses the existing runtime secret TURNSTILE_SECRET; no value is committed. The 1,000-record UTC daily cap remains a storage guard, not traffic-rate protection. The cap applies after verification. Cached pre-verification clients must refresh. After merging, verify a real browser submission and a rejected replay; no raw card data is sent to Siteverify.

## Aggregate engagement analytics
The separate POST /event endpoint accepts exactly one fixed event name. Daily counters are atomic, bounded to 10,000 per event/day, with no event-level logs or visitor identifiers. Browser tracking is once per milestone per page load, on the production hostname only; no scores, full URLs, raw referrers, IP addresses or cookies are stored by the application. GPC, DNT and the footer opt-out disable future analytics. Analytics failure never blocks generation or feedback. Only coarse referral categories are sent. Counts are approximate, can be inflated by bots or undercounted by blockers, and are not unique visitors or a measured person-level funnel. Apply feedback/migrations/0001_engagement_daily.sql to the existing D1 database before deploying. Never clear feedback records when resetting aggregate counters.
