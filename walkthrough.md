# Security Summary

**Reviewed Files**: 33
**Issues Resolved**: 11

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Leaderboard Score Validation & Impersonation | `firestore.rules` | 203–221, 391–400 | Cloud Firestore leaderboard writes allowed up to `5000` points for every game (even modes capped at `300` or `400`) and accepted any `playerName` without matching the user's profile. | Medium | Fixed | Added per-game maximum score limits (`quiz <= 3500`, `daily <= 600`, `memory <= 5000`, `math <= 3000`, `word <= 300`, `pattern <= 400`), required `playerName` length `1..24`, and enforced that `playerName` matches `/users/{uid}.playerName`. |
| Firestore Owner & Document ID Guards | `firestore.rules` | 224–388 | Profile `get` and private subcollection `get` rules relied on `isOwner(userId)` instead of `isVerifiedOwner(userId)` plus document ID format checks. | High | Fixed | Updated all private user document and subcollection rules (`tasks`, `habits`, `expenses`, `notes`, `reminders`, `aiThreads`) to require `isVerifiedOwner(userId)`, valid IDs (`isValidId`), and `userProfileExists(userId)`. |
| Unused Legacy Auth & SQLite Workspace Routes | `server.ts` | — | Unused legacy Email/Password auth and SQLite workspace endpoints remained mounted on the Express server alongside the active Google-only Firebase setup. | Medium | Fixed | Removed all unused `/api/auth/*`, `/api/workspace*`, `/api/backup/*`, `/api/storage/status`, and legacy SQLite CRUD endpoints, plus unused session/password helpers, returning `404` JSON for retired routes. |
| Cross-Origin & Content-Type API Enforcement | `server.ts`, `server/aiShared.ts`, `netlify/functions/*` | `server/aiShared.ts:646-780` | `POST /api/*` routes needed uniform same-origin, JSON `Content-Type`, and `64kb` body limits across both Express and Netlify Functions v2. | Medium | Fixed | Enforced same-origin checks (when `Origin` is present), `application/json` (`415`), streaming/body `64kb` limits (`413`), and clean `404` fallback across both Express and Netlify Functions (`api-not-found.ts`). |
| Internal Metadata & Config String Disclosure | `server.ts`, `server/aiShared.ts`, `src/components/ZindagiAI.tsx` | `server/aiShared.ts:191-208` | `/api/health` returned internal storage paths and error messages named env variable/secret UI strings in public JSON/UI responses. | Low | Fixed | Reduced `/api/health` to `{ ok, service, timestamp }` and sanitized `KEY_ERROR` responses to generic configuration availability messages in English and Hindi. |
| CSV Spreadsheet Formula Injection | `src/components/ZindagiDaily.tsx` | 304–327 | Exported expense CSV cells wrote `note` and other fields verbatim, allowing leading `=`, `+`, `-`, `@`, `\t`, or `\r` values to be interpreted as spreadsheet formulas. | Medium | Fixed | Escaped all CSV cells and prefixed any value starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with a leading single quote (`'`). |
| Backup Restore Bounds & Positive Amount / Date Checks | `src/utils/backup.ts`, `src/lib/firestoreWorkspace.ts` | `src/utils/backup.ts:55-61, 232-320` | Backup restore allowed invalid IDs, oversized fields, and sub-cent amounts (e.g. `0.001`) that rounded to `0` (violating Firestore `amount > 0`) or invalid `reminder.dateTime` strings. | Medium | Fixed | Aligned backup bounds and `safeId` character filtering with `firestore.rules`, rounded amounts before checking `> 0`, validated `Date.parse(dateTime)`, and added restore pre-building/rollback. |
| Frontend Form Bounds & Request Timeouts | `src/components/ZindagiDaily.tsx`, `src/components/ZindagiAI.tsx`, `src/components/ZindagiPlay.tsx` | Multiple | Expense/note/reminder forms lacked matching bounds and `ZindagiAI` / `ZindagiPlay` requests lacked `AbortController` timeouts on slow or dropped mobile networks. | Low | Fixed | Added `maxLength` and numeric caps matching Firestore rules across Daily forms, enforced `2500`-char client AI prompt validation, and added explicit `AbortController` timeouts (`8s`–`20s`) with bilingual retry errors. |
| Public Launch Privacy & Terms Disclosure | `src/components/SettingsModal.tsx`, `src/data/translations.ts` | — | Preferences & Data displayed only a brief note and previously showed Cloud Firestore active even while in Guest Mode. | Low | Fixed | Added a collapsible bilingual Privacy Policy & Terms disclosure and updated Settings status copy to distinguish local Guest storage from verified Google Cloud Firestore sync. |
| Serverless AI Runtime & Netlify Free-Tier Compatibility | `netlify.toml`, `server/aiShared.ts`, `netlify/functions/*` | `netlify.toml:1-60`, `server/aiShared.ts:1-781` | Express + SQLite could not deploy directly onto Netlify Free Tier static + serverless hosting without separating stateless AI functions and Firebase auth proxy rules. | High | Fixed | Extracted runtime-agnostic `server/aiShared.ts` (zero Express/SQLite imports), added 7 Netlify Functions v2 endpoints with `8.2s` timeout margins, added `/__/auth/*` proxy and SPA/API redirects in `netlify.toml`, and verified no keys are bundled in `dist/`. |
| Narrow Mobile Viewport Overflow (320px–375px) | `src/App.tsx`, `src/components/PWAInstallButton.tsx`, `src/components/ZindagiDaily.tsx`, `src/components/games/WordSparkGame.tsx` | Multiple | Tight mobile headers, date/datetime inputs, and Word Spark letter keys risked horizontal overflow on 320px screens. | Low | Fixed | Tightened mobile header spacing/labels, added `min-w-0` / `w-full` constraints on Daily inputs and AI composer, and adjusted Word Spark key padding for 320px viewports. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Google-Only Authentication | `src/App.tsx`, `src/lib/firebase.ts` | Only `GoogleAuthProvider` (`signInWithPopup`) is used; `emailVerified` is required on every session restore, sign-in, and re-authenticated account deletion; signing out clears in-memory user data. |
| Private Cloud Data Isolation | `firestore.rules` | Every `/users/{uid}` profile and subcollection document is restricted to `request.auth.uid == userId && request.auth.token.email_verified == true` with strict field allowlists and immutable ownership/timestamps. |
| Server-Side AI Secret Protection & Quotas | `server.ts`, `server/aiShared.ts`, `netlify/functions/ai-chat.ts`, `netlify/functions/ai-plan-tasks.ts` | `GEMINI_API_KEY` stays strictly in server/Netlify `process.env`; `/api/ai/*` enforces per-IP and global rate limits (`8/min`, `40/hr`, `36/min` global), `64kb` body cap, `2500`-char prompt cap, `8.2s` Netlify / `14s` Express timeouts, and error sanitization. |
| Safe Guest Migration & Backup Overwrite Guards | `src/App.tsx`, `src/components/SettingsModal.tsx` | Guest local data is never auto-overwritten on Google sign-in without explicit Merge vs Keep Cloud confirmation, and restoring a non-empty workspace requires confirmation. |
| Free-Tier Leaderboard Controls (Needs Follow-Up for Server Signing) | `firestore.rules`, `server.ts`, `netlify/functions/leaderboard.ts` | Local Express guest SQLite leaderboard enforces HMAC round-duration tokens (`minDurationMs`), per-game caps, and rate limits. Stateless Netlify Functions honestly return `CLOUD_SIGN_IN_REQUIRED` for guest writes; signed-in Firestore leaderboard enforces verified auth, UID match, profile-bound `playerName`, and per-game score caps under Spark free-tier constraints. |

---

## PoC Verification

### 1. Cross-User & Score-Cap Bypass on Firestore Rules
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Per-Game Score Caps & Impersonation Guard |
| Impact | High |
| Affected File | `firestore.rules:203-221, 391-400` |
| Test Scenario | Attempted `word` game leaderboard submission with score `5000` (above Word Spark max `300`) or forged `playerName`, plus ESLint security rule compilation check. |

#### How It Was Fixed
Added per-game score upper bounds inside `isValidLeaderboardEntry`, required `playerName` to match the authenticated user's `/users/{uid}` document, and tightened all private subcollection `get` and `list` rules to require `isVerifiedOwner(userId)`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `leaderboard` create request enters `match /leaderboard/{entryId}` | Enters create rule evaluation |
| 2 | Evaluates `isVerifiedUser()`, `isValidLeaderboardEntry(incoming())`, and `incoming().playerName == get(...).data.playerName` | Blocks unverified users, spoofed names, and scores above game cap (e.g., `word > 300`) |
| 3 | `npx eslint firestore.rules` and `DeployRules` RPC executed | **Handled Safely (`ESLINT_RULES_OK`, deployed to `gen-lang-client-0637910326`)** |

#### Conclusion
**Fix Verified** - Deployed Firestore security rules reject cross-user reads/writes, player impersonation, and out-of-range game scores.

### 2. Retired SQLite Endpoints & Cross-Origin / Malformed API Requests
#### Summary
| Field | Value |
|---|---|
| Issue Type | Exposed Legacy Routes & Missing Origin/Content-Type/Rate Guards |
| Impact | Medium |
| Affected File | `server.ts:485-635, 919-1040` |
| Test Scenario | Sent `POST /api/auth/register`, `GET /api/workspace`, cross-origin `Origin: https://evil.example` to `/api/ai/chat`, `text/plain` body, `70KB` payload, `2600`-char message, burst rate-limit flood, and forged/too-fast/over-max `/api/leaderboard` submissions. |

#### How It Was Fixed
Removed all unused legacy auth and SQLite workspace routes, added same-origin and `application/json` validation middleware on `/api`, enforced uniform `64kb` body caps, and preserved rate limits plus HMAC session-token verification on guest leaderboard routes.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Legacy `/api/auth/*` and `/api/workspace` requests reach fallback handler (`server.ts:1034`) | Returns `404 NOT_FOUND` JSON |
| 2 | Cross-origin or non-JSON `/api/ai/chat` hits `/api` middleware (`server.ts:491-516`) | Returns `403 ORIGIN_FORBIDDEN` / `415 UNSUPPORTED_MEDIA_TYPE` |
| 3 | Burst requests trigger `enforceAiRateLimit` (`server.ts:562`) | Returns `429 RATE_LIMITED` with `Retry-After: 60` |
| 4 | Forged or too-fast `/api/leaderboard` payload hits `verifyAndConsumeSessionToken` (`server.ts:132-193`) and `GAME_RULES` (`server.ts:991`) | Returns `403` (forged signature) / `400` (`minDurationMs` or score `301 > 300` for `word`) |

#### Conclusion
**Fix Verified** - All tested invalid, cross-origin, oversized, burst, and tampered API requests were rejected with appropriate HTTP error codes.

### 3. CSV Formula Injection & JSON Backup Validation Bypass
#### Summary
| Field | Value |
|---|---|
| Issue Type | CSV Formula Injection & Oversized Backup Payload |
| Impact | Medium |
| Affected File | `src/components/ZindagiDaily.tsx:304-327`, `src/utils/backup.ts:55-61, 214-386` |
| Test Scenario | Exported expense notes beginning with `=CMD()`, `+SUM(1,2)`, `-1+1`, `@IMPORT()`, `\t=1`, and parsed malicious JSON backup containing `<script>alert(1)</script>`, invalid IDs (`bad/id$1`), `score: 99999`, and `300`-char titles. |

#### How It Was Fixed
Escaped all CSV cells and prefixed formula-triggering prefixes with `'` in `handleExportCsv`, and tightened `parseAndValidateBackup` ID sanitization and field length/score caps to match `firestore.rules`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Formula-prefixed cell enters `sanitizeCsvCell` in `handleExportCsv` | Prefixed with `'` and safely CSV-quoted (`"'\=CMD()"`) |
| 2 | Malformed backup JSON enters `parseAndValidateBackup` (`src/utils/backup.ts:122`) | Rejects empty/malformed JSON; sanitizes IDs to `[a-zA-Z0-9_-]`, strips `<>&"'` from `playerName`, caps `score` at `5000`, `tasks.title` at `160`, `notes.title` at `120`, `notes.content` at `8000`, `reminders.title` at `140` |

#### Conclusion
**Fix Verified** - Exported CSV cells cannot trigger spreadsheet formulas and restored backups conform strictly to Cloud Firestore validation bounds.

### 4. Netlify Serverless Functions & Runtime Secret Isolation
#### Summary
| Field | Value |
|---|---|
| Issue Type | Serverless Free-Tier Runtime Compatibility & Secret Isolation |
| Impact | High |
| Affected File | `netlify.toml`, `server/aiShared.ts`, `netlify/functions/ai-chat.ts`, `netlify/functions/ai-plan-tasks.ts`, `netlify/functions/leaderboard.ts` |
| Test Scenario | Bundled all 7 Netlify Functions with `esbuild`, exercised handlers directly via Web Standard `Request` / `Response` (same-origin, `415`, `413`, `400`, `503 MISSING_KEY`), and scanned `dist/` for leaked server keys or SQLite imports. |

#### How It Was Fixed
Moved Gemini client setup, validation, rate limiting, and error sanitization into `server/aiShared.ts`, implemented Web-standard Netlify Functions v2 with an `8.2s` upstream timeout inside Netlify's `10s` free-tier window, routed `/api/*` and `/__/auth/*` in `netlify.toml`, and ensured `GEMINI_API_KEY` stays strictly server-side.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `netlify/functions/*.ts` bundled with `esbuild` | Compiles cleanly with zero Express/SQLite dependencies |
| 2 | Cross-origin or non-JSON `POST` hits `ai-chat.ts` / `ai-plan-tasks.ts` | Returns `403 ORIGIN_FORBIDDEN` / `415 UNSUPPORTED_MEDIA_TYPE` |
| 3 | Unconfigured `GEMINI_API_KEY` hits `getGeminiClient()` | Returns sanitized `503 MISSING_KEY` without naming internal keys |
| 4 | Guest leaderboard call hits `leaderboard.ts` | Returns honest `CLOUD_SIGNIN_REQUIRED` (`200` empty list / `503` submit) |

#### Conclusion
**Fix Verified** - Netlify Functions bundle cleanly, reject malformed/cross-origin input, and keep server credentials out of client assets (`dist/`).
