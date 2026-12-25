# Contributing to Hollow Meridian

Thanks for helping improve the game.

## Before you open a pull request

1. Serve the game locally and check it in Firefox.
2. Run the static checks:

   ```bash
   node scripts/check.mjs
   python3 scripts/check_assets.py
   ```

3. Run the browser smoke test if you have Playwright installed:

   ```bash
   npm ci
   npx playwright install firefox chromium
   npm run package:site
   GAME_TEST_ROOT=dist npm run test:browser
   GAME_TEST_ROOT=dist npm run test:browser -- chromium
   ```

4. Keep the change focused. Update `README.md` or `audit.md` when behavior changes.
5. Do not commit `node_modules/`, `dist/`, screenshots or local editor files.

## Code style

- Plain ES modules and Canvas 2D. No bundler is required.
- Use 2-space indentation and semicolons.
- Keep simulation rules in `js/world.js` and shared hitboxes in `js/combat.js`.
- Put runtime art in `assets/sprites/` through `tools/prepare_sprites.py`; do not add large source strips to runtime code.
- Use shape and sound as well as colour for combat tells.

## Reporting bugs

Open an issue with the bug report template. Include the browser version, steps to reproduce and any console errors. Never include private data or security details in a public issue.

## Releasing

Use `npm ci` and run the checks in the [Getting Started guide](docs/getting-started.md#verify-a-release-locally). The Pages workflow tests the package before uploading it. The repository's Pages source must be set to GitHub Actions. Require the **Static checks** and **Browser smoke tests on Pages artifact** jobs for merges to `main` if you administer repository rules. Confirm the deployed page loads before marking a release ready.
