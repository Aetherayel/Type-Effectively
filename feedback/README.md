# Private result feedback

The static GitHub Pages calculator sends nothing until a personal-build visitor opens the private feedback panel, consents, and presses Submit. The payload is the exported **Personality Card** fields (not the trained card), optional 1–5 fit rating, optional comment, and a random request ID for idempotency. Cloudflare D1 adds a UTC timestamp. No name, email, raw scores, share URL, IP or user-agent is stored by this application. Hosting infrastructure may process ordinary network metadata. Comments may contain identifying information: visitors are asked not to provide it. Random samples are excluded in the UI.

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
D1 schema is in schema.sql. Worker entrypoint feedback/worker.mjs imports src/result-submission.mjs; deploy both modules with matching relative paths, DB binding named DB, compatibility date 2026-12-04, workers.dev enabled, observability/logging disabled. The frontend uses the HTTPS worker endpoint in src/feedback-ui.mjs. The endpoint accepts the GitHub Pages origin only and has no public read route. Origin checks are not authentication; a daily 100-record cap limits storage abuse, not all traffic. If abuse grows, add Turnstile or rate limiting before increasing limits.
