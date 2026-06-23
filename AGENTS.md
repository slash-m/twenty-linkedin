# AGENTS.md

Notes for agents working in this repo. High-signal, non-obvious facts only.

## What this is

Firefox browser extension (Manifest V2) that scrapes a LinkedIn profile page and POSTs it to a Twenty CRM instance via the Twenty REST API. Firefox-only — not Chrome-compatible without porting (uses `browser.*` APIs, `browser_action`, MV2, and `browser_specific_settings.gecko`).

There is **no build step for the extension code itself**. Firefox loads the vanilla JS files directly from `manifest.json`. `web-ext build` just zips those files. No bundler, no transpiler, no `dist/`.

## Verification (there are no tests)

No test framework exists. The verification pipeline — run in this order before considering work done — is:

```bash
npm run lint               # eslint . (root: browser/webextensions env; scripts/: node env)
npm run validate:manifest  # node scripts/validate-manifest.js — checks MV2, gecko.id format, semver
npm run lint:extension     # web-ext lint — Firefox addon lint, stricter than eslint
npm run build              # web-ext build — produces web-ext-artifacts/*.zip
```

CI (`.github/workflows/ci.yml`) runs `lint` and `validate` (manifest + web-ext) in parallel, then `build`. CI uses Node 20, despite the README saying "Node 18+". Local dev needs Node >=18.

`npm start` launches the extension in **Firefox Developer Edition** specifically (not regular Firefox). Use `npm run start:firefox` for regular Firefox.

## Code constraints that bite

- **ESLint is `sourceType: script`, not `module`.** No `import`/`export` in extension code (`background/`, `content/`, `popup/`, `options/`). All code is plain ES2021 loaded via `<script>` or manifest. Only `scripts/` runs under Node.
- **`eslint-plugin-no-unsanitized` is enforced as `error`.** Never use `innerHTML`/`insertAdjacentHTML`/etc. with dynamic content. Use `document.createElement` + `textContent` (see `popup/popup.js:110-135` for the pattern). This is a security-critical rule; don't disable it.
- **Two ESLint configs.** Root `.eslintrc.json` is for extension code (`browser` + `webextensions` env, `no-console: warn`). `scripts/.eslintrc.json` overrides for Node scripts (`node` env, `no-console: off`).
- **Manifest V2 is intentional.** `scripts/validate-manifest.js` explicitly warns if `manifest_version !== 2`. Don't migrate to MV3 without coordinating — `browser_action`, background `scripts`, and the gecko settings all assume MV2.
- **Gecko extension ID `twenty-linkedin@martinschulze.dev`** (`manifest.json`) is the addon's stable identity. Changing it breaks installed users and the AMO listing. Treat as immutable.

## Versioning & releases

- **`manifest.json` and `package.json` versions must stay in sync.** `scripts/update-version.js` updates both atomically; semantic-release calls it during release. Never bump one without the other.
- **Releases are fully automated via `semantic-release`** on push to `main` or `master` (see `release.config.js`). It runs `commit-analyzer` → updates CHANGELOG → bumps version → rebuilds → commits `manifest.json`, `package.json`, `CHANGELOG.md` → publishes a GitHub Release with the built zip.
- **Conventional Commits are required** for auto-versioning to work. Use `feat:`, `fix:`, `chore:`, `BREAKING CHANGE:`, etc. Non-conventional commits won't trigger a release.

## Architecture notes

- **Message flow:** `popup/popup.js` queries the active tab and sends `{action: 'extractProfile'}` to `content/content.js`, which scrapes the DOM and returns a data object. On submit, `popup.js` POSTs directly to `${apiUrl}/people` (and `background/background.js` has a parallel `createPerson` message handler that does the same — both paths exist, popup is the live one).
- **LinkedIn selectors are fragile by design.** `content/content.js` tries many CSS selectors per field and degrades silently to empty strings when none match. LinkedIn ships frequent DOM changes; expect to add new selectors rather than "fixing" existing ones. Don't treat empty extraction as a bug — verify the selectors against a live profile first.
- **Avatars are converted to data URLs via `<canvas>`** (`content/content.js:229`) because LinkedIn's `profile-displayphoto` images are served cross-origin from `media.licdn.com` and can't display directly in the popup. The `*://media.licdn.com/*` permission exists for this. Canvas tainting is handled silently (resolves `null`, popup falls back to initials).
- **Settings** (`apiKey`, `apiUrl`) live in `browser.storage.local`. Default API URL is `https://api.twenty.com/rest`. `background.js:23` and `popup.js:34` both read these independently.

## Don't touch

- `api-docs/` — gitignored reference snapshots of the Twenty REST API. Not shipped, not imported, not maintained here. Regenerated externally; editing in-repo is pointless.
- `web-ext-artifacts/` — build output, gitignored.
- `LICENSE` is AGPL-3.0 — keep it.
