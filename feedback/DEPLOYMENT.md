# Git-connected Workers deployments

The public calculator remains on GitHub Pages. Both existing Workers use independent Cloudflare Builds configurations in this repository. No deployment creates or migrates D1; both runtime configurations reference the existing database ID explicitly and use `--no-provision`. Runtime secrets are never committed or set as build variables.

## Cloudflare Builds settings

Connect GitHub account Aetherayel and select only Type-Effectively, then choose the existing Worker (do not create duplicates). For each production connection select main, disable preview builds, and use the following settings:

| Setting | type-effectively-feedback | professors-lab |
|---|---|---|
| Root directory | feedback | feedback/lab |
| Build command | npm --prefix .. test | npm --prefix ../.. test |
| Deploy command | npm run deploy | npm run deploy |
| Watch paths (repository-relative) | feedback/**, src/result-submission.mjs, tests/**, src/**, scripts/**, package.json | feedback/lab/**, tests/**, src/**, scripts/**, package.json |
| Exclude paths | feedback/lab/** | none |
| Preview builds | disabled | disabled |
| Build environment NODE_VERSION | 22.18.0 | 22.18.0 |

Cloudflare automatically installs dependencies from each Worker package. Create/select a Cloudflare Builds API token in the dashboard; do not put its value in GitHub. The `LAB_PASSWORD` runtime secret stays under the Lab Worker's Variables and Secrets. It must exist before first automated Lab deployment. The secret declaration is not a value. The feedback Worker similarly requires the TURNSTILE_SECRET runtime secret, configured directly in Cloudflare. No runtime secrets belong in build variables.

The deploy command uses the Cloudflare CLI and isolated Worker project settings. Worker-only Vite bundles avoid treating the public index.html as assets. The separate GitHub dry-run workflow validates both deployment configs without credentials or production writes. Do not enable auto-deploy until the PR is merged and both dry runs pass. Then verify each deployment and the D1 binding and Lab secret names in Cloudflare; test authenticated Lab access and a real voluntary submission. Deployment does not modify submission data. Watch paths include tests and model source because the build command runs the repository's test suite. No preview deployment should connect to production data.

If Cloudflare Git authorization is missing, use Worker Settings → Builds → Connect, install/authorize the Cloudflare GitHub app for this repository and select/create a build token. A repository connection and a build token UUID are prerequisites for setting up the rest via the Builds API.
