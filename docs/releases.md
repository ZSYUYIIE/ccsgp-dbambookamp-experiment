# Cek Daun releases

[Production](../app/) · [Beta](../beta/) · [Archive](../archive/)

The production installation stays at /app/. Existing /mobile-test/ installations follow the same releases with their own installation identity. /test-page/ remains the original comparison tool and links to production. The pre-release CLIP app lives at /archive/legacy-clip/. Keep the original app icons and the old mobile binary available for existing installs.

## Prepare a candidate

Train on a development branch. Keep candidate weights and experiments out of the deployed channels until reviewed. In a release branch edit scripts/field/, including trained-heads.json and prompts.json as appropriate. The encoder URL in the input config resolves from mobile-test/. Give a changed encoder a new filename and record its SHA-256. The release builder copies it to encoders/ under its digest. Keep the SigLIP revision pinned.

Use Node 24. For example, run `node scripts/release.mjs beta v2 1.0.1 1.0.0` for an app-only update. The arguments are a unique release ID starting with v, app version and model version. Bump the model version when classifier weights or encoder settings change. Every build gets its own snapshot before publication. Never edit or reuse a published ID.

Review the generated diff. Commit the source, archive, encoders and beta changes to the Pages main branch. Production pointers remain unchanged. Open /beta/ online, exercise both checks and batch photos, reopen offline, and compare probability scores on the regression set and fresh sources. Keep the test records with the candidate. The initial release smoke test uses Playwright and Chrome via `node scripts/test-release.mjs` and simulates v1 to v2 on localhost. Run it on a checkout of the initial v1 release.

## Promote or restore

After testing, run `node scripts/release.mjs promote v2`. It verifies the frozen beta snapshot and copies its production and compatibility entry points. Commit app/ and mobile-test/ to main. No training or rebuild runs during promotion. Previous releases already have complete snapshots and independent installation scopes.

For rollback use `node scripts/release.mjs rollback v1` and commit the resulting production and compatibility files. Beta stays independent. Do not delete archived assets, including older encoders. The legacy build command npm run build writes to ignored legacy-preview/ only.

## Installed devices

The service worker checks on launch, when the page becomes visible and when connectivity returns. Versions and updates also offers a manual check. The worker stages the new page, code and classifier bundle before activation. Failed staging leaves the previous worker active. An open page keeps its loaded version until reload. Export results before reloading. GitHub Pages caches may delay publication.

Quick check reuses a verified local encoder by digest. Detailed check reuses the pinned Transformers.js cache. A changed encoder requires a user download when that mode is selected. A new installation or browser storage eviction can require downloads again. Keep an archived installation available offline by opening it and preparing each needed mode while online.
