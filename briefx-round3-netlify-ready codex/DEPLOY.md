# briefX: saved briefs, sign-in, read-only client links and server-side hybrid AI

## What is in this folder
- `index.html`: the briefX app. The Saved tab has sign-in, cloud save and client links. Hybrid mode calls the server; it has no key field.
- `share.html`: the read-only page a client opens. The client can read the brief and reply; they cannot edit it.
- `netlify/functions/briefs.js`: signed-in brief storage, client links and reply viewing. Each user only reaches their own records.
- `netlify/functions/share.js`: public read and reply endpoint for a client link.
- `netlify/functions/ai.js`: the hybrid AI pass. It holds the provider key on the server, checks sign-in and limits, and returns items that the browser then checks against the request text.
- `lib/`: storage and HTTP helpers.
- `netlify.toml`, `package.json`: build settings. `@netlify/blobs` is pinned to 11.1.10.
- `test/`: backend, AI proxy and browser tests. Run with `node test/backend.test.js`, `node test/ai.test.js`, then `node test/e2e.js` and `node test/hybrid-e2e.js` (these need Playwright).
- `source/`: the pieces `index.html` is built from (`app-src.html`, `cloud.part.html`, `build.py`).

## Deploy on Netlify
1. Put these files in the repository root.
2. Connect the repository to the Netlify site. Netlify runs `npm install` during the build, which installs the Blobs package, and deploys the functions. Do not deploy by dragging the folder in, because that does not install packages.
3. In **Project configuration → Identity**, enable Identity. Choose whether new users must confirm their email; keeping confirmation on is recommended.
4. The project pins the build to Node 22.12.0 for the included Netlify Blobs SDK. In **Project configuration → Environment variables**, set `AWS_LAMBDA_JS_RUNTIME` to `nodejs22.x` if the site function runtime is independently pinned to an older version.
5. In **Project configuration → Environment variables**, add:
   - `AI_API_KEY`: the provider key. Mark it as secret. Use a new key, not one that has been pasted into a chat.
   - `AI_PROVIDER`: `anthropic` (default) or `openai`.
   - `AI_MODEL` (optional): for example `claude-sonnet-5-5`. Leave blank for the default.
   - `AI_BASE_URL` (optional): only for a compatible gateway.
   - `AI_ENABLED`: set to `off` to switch hybrid mode off for everyone.
6. Redeploy. Then check each feature: sign in, save a brief, create a client link and open it in a private window, and run an analysis with hybrid mode on.

## Limits to know about
- Hybrid mode needs a signed-in user. Each user gets 20 AI passes a day. Failed calls count too. Requests are limited to 6,000 characters.
- The provider key is never sent to the browser. The server also drops any AI item whose evidence is not in the request. The browser still checks every item, so an invented claim cannot reach the brief.
- The daily limit is counted per user in storage. Two calls made at the same moment can each slip past the limit by one.
- The client link is unlisted, not private: anyone who has the link can read the brief and reply. Turn it off with **Turn off link**.
- The app will not save a brief to the cloud while privacy mode is on, or while the request contains sensitive values (emails, phone numbers, Aadhaar, PAN, card or bank numbers, passwords). Mask those first.
- A client link shows the version last saved. Replies are capped at 100 per link and 1,000 characters each. Replies are not moderated.
- Each user can keep up to 100 saved briefs. A brief is limited to about 250,000 characters.
- Sessions last about an hour. Sign in again when the panel asks.
- The AI calls were tested against a local mock provider. Test once against your real provider after you set the key, because the reply format of a live model can differ.
- Not included: password reset in the app itself, email notifications, team sharing, read-only links that update live, and Tamil or Hindi OCR.



