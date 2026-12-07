# Zindagi Hub — ₹0 Free-Tier Netlify Deployment Guide (Mobile-Friendly)

## Important Technical Note: Static Drop vs Full Netlify Deploy
- **Netlify Drop (drag-and-drop static ZIP upload)** only serves static HTML/JS/CSS (`dist/`) and **cannot build `package.json` or run `netlify/functions/*`**.
- Because Zindagi Hub protects `GEMINI_API_KEY` on the server (`netlify/functions/ai-chat.ts` and `netlify/functions/ai-plan-tasks.ts`) and proxies `/__/auth/*` and `/__/firebase/*` via `netlify.toml`, you must connect the source files to **Netlify's Free Tier via GitHub** (all doable from a mobile browser at ₹0 — no credit card required).

---

## Step 1: Upload Source Code to a Free GitHub Repository (Mobile Browser)
1. Extract `zindagi-hub-netlify-source.zip` on your phone (using your phone's Files app or ZArchiver).
2. Open [github.com](https://github.com) in Chrome on your phone, sign in, and tap **New repository** (Private or Public, free).
3. Upload the extracted project files (keep the folder structure: `src/`, `public/`, `server/`, `netlify/`, `index.html`, `netlify.toml`, `.nvmrc`, `package.json`, `vite.config.ts`, `tsconfig.json`, `firebase-applet-config.json`, `firestore.rules`, `.env.example`, etc.) and commit.
   - Do **not** commit `.env`, `node_modules/`, `dist/`, or `data/`.

## Step 2: Deploy on Netlify Free Tier (₹0, No Credit Card)
1. Open [app.netlify.com](https://app.netlify.com) in your mobile browser and sign in with GitHub.
2. Tap **Add new site -> Import an existing project -> GitHub** and select your repository.
3. Confirm Netlify auto-detected settings from `netlify.toml` and `.nvmrc`:
   - **Node version**: `22` (`NODE_VERSION = "22"`)
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
   - **Functions directory**: `netlify/functions`
4. Tap **Deploy site**.

## Step 3: Required Netlify Environment Variables (₹0)
1. Get a free Gemini API key from [aistudio.google.com/apikey](https://aistudio.google.com/apikey) (free tier, no billing needed unless you explicitly opt in).
2. In Netlify Dashboard -> **Site configuration -> Environment variables -> Add a variable**:
   - **Key**: `GEMINI_API_KEY`
   - **Value**: your Gemini API key
   - **Important**: Never prefix this key with `VITE_`. It is read only on the server by `netlify/functions/ai-chat.ts` and `netlify/functions/ai-plan-tasks.ts`.
3. Confirm `NODE_VERSION` is `22` (already pinned in `netlify.toml` and `.nvmrc`).
4. Go to **Deploys -> Trigger deploy -> Deploy site** so Netlify Functions pick up the environment variable.

## Step 4: Configure Firebase Spark Free Plan & Google Sign-In
1. Open **Firebase Console** (project **`gen-lang-client-0637910326`**, Firestore DB **`ai-studio-zindagihub-31daedc5-4993-47de-a433-4ecbc157e636`**) on the **Spark (Free)** plan (do not upgrade to Blaze).
2. Go to **Authentication -> Sign-in method** and confirm **Google** is **Enabled** (keep Email/Password disabled).
3. Go to **Authentication -> Settings -> Authorized domains -> Add domain** and add:
   - Your live Netlify hostname (e.g., `your-site-name.netlify.app`), plus any custom domain if used later.
4. In **Google Cloud Console -> APIs & Services -> Credentials**, open Web OAuth Client **`190464649613-bppteki1rr0v8882vk6jm8b69v7g43k8.apps.googleusercontent.com`**:
   - **Authorized JavaScript origins**: add `https://your-site-name.netlify.app` (without trailing slash).
   - **Authorized redirect URIs**: add `https://your-site-name.netlify.app/__/auth/handler` (alongside `https://gen-lang-client-0637910326.firebaseapp.com/__/auth/handler`).
   - This is required because `netlify.toml` proxies `/__/auth/*` and `/__/firebase/*` on your Netlify domain so Android Chrome & iOS Safari popup/redirect Google Sign-In works reliably without third-party cookie failures.
5. If your Firebase Web API key (`AIzaSy...`) has HTTP referrer restrictions in Google Cloud Console, allow `https://your-site-name.netlify.app/*`.

---

## Free-Tier Limits & Serverless Differences
- **Netlify Free Tier**: 10-second serverless function execution limit (`netlify/functions/ai-*` enforces an `8.2s` timeout so errors return cleanly), 125,000 function requests/month, 100 GB bandwidth/month. Rate limiting inside serverless functions is best-effort per warm container instance.
- **Gemini API Free Tier**: Requests per minute (RPM) and requests per day (RPD) are capped. When exceeded, Zindagi AI displays a bilingual wait/retry banner while Daily & Play features remain 100% usable offline.
- **Firebase Spark Free Tier**: Daily quotas apply (up to ~50K reads / 20K writes / 20K deletes per day).
- **Leaderboard in Guest Mode on Netlify**: Because Netlify Functions have no persistent local SQLite disk database, guest users keep their Personal Bests and Recent Game History locally in the browser and are prompted to **Continue with Google** to read/publish scores on the global Cloud Firestore leaderboard.
- **Reminders**: Browser/in-app reminder alerts fire only while Zindagi Hub is open; closed-app background push notifications require a paid/dedicated push backend and are intentionally excluded.
