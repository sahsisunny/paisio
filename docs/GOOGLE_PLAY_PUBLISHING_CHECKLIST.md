# Google Play Store Publishing Checklist & AI Runbook (Expo / React Native)

Use this checklist as a reusable runbook for publishing any new Android app to the Google Play Store. An AI coding assistant can read this file and automatically inspect your repo, prepare assets, generate copy, configure signing, and build a release `.aab`.

---

## 0. How an AI Assistant Should Use This Guide

When asked to *"prepare this app for Google Play Store"*, inspect the project first (`package.json`, `app.json`, `eas.json`, permissions, storage/auth/network libraries, privacy policy URL) and then complete Sections **2 → 6** tailored to the app.

---

## 1. Prerequisites & Realistic Go-Live Timeline

### Account & Policy Prerequisites
- **Google Play Console Account**: One-time **\$25 USD** registration fee at `play.google.com/console`.
- **Identity Verification**:
  - *Personal account*: Government ID + proof of address + phone/email verification.
  - *Organization account*: Business docs + **D-U-N-S number**.
- **Closed Testing Gate (New Personal Accounts Only)**:
  - Personal accounts created **on or after Nov 13, 2023** must run a **Closed Testing** track with at least **12 opted-in testers** continuously for **14 consecutive days** (testers should install and open the app) before Production access unlocks.
  - *Organization accounts* and *pre-Nov 2023 personal accounts* skip this gate.

### Typical Timeline to Live
- **New Personal Account**: ~**3 to 4 weeks** (ID verification ~2–3 days + **14-day** Closed Testing + Production access review 2–7 days + App review 2–7 days).
- **Organization / Established Account**: ~**3 to 10 days** (Verification + Production review).
- **Rule of thumb**: Never edit the store listing or upload a new build while a submission is **"In review"** — doing so resets the review queue timer.

---

## 2. App Configuration Checklist (`app.json` / `eas.json`)

Verify these before building:
- [ ] **`expo.name`**: Clean app display name (<= 30 chars recommended).
- [ ] **`expo.version`**: Semantic version string (e.g., `"1.0.0"` or `"1.1.0"`).
- [ ] **`expo.android.package`**: Unique reverse-domain package ID you own (e.g., `com.<yourhandle>.<appname>` — **cannot be changed after first Play Store upload**).
- [ ] **`expo.android.versionCode`**: Integer incremented on every upload (`1`, `2`, `3`, ...).
- [ ] **`expo.android.permissions`**: Only request permissions the app actually uses (remove unused `CAMERA`, `LOCATION`, `READ_EXTERNAL_STORAGE`, etc.).
- [ ] **`eas.json`**: Ensure `build.production.android.buildType` is `"app-bundle"` (Google Play requires `.aab`, not `.apk`).
- [ ] **Typecheck, lint & tests pass**: Run `npx tsc --noEmit`, `npx expo lint`, `npx expo-doctor`, and the test suite.

---

## 3. Store Listing Assets & Copy

Create a `store-assets/` folder (or similar) with all required Play Console materials:

### A. Required Graphics
- [ ] **App Icon (`512 × 512` px PNG, 32-bit, max 1 MB)**
  - Play Console rejects `1024 × 1024` icons. Resize from `assets/icon.png`:
    ```bash
    mkdir -p store-assets
    sips -z 512 512 assets/icon.png --out store-assets/icon-512.png
    ```
- [ ] **Feature Graphic (`1024 × 500` px PNG or JPG, max 15 MB)**
  - Can be generated programmatically by rendering a `1024 × 500` HTML banner with the app's brand colors, tagline, and icon via headless Google Chrome:
    ```bash
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
      --headless=new --disable-gpu --window-size=1024,500 \
      --force-device-scale-factor=1 --hide-scrollbars \
      --screenshot=store-assets/feature-graphic-1024x500.png \
      "file:///ABS/PATH/TO/feature-graphic.html"
    ```
- [ ] **Phone Screenshots (minimum 2, recommended 4–8)**
  - 16:9 or 9:16 aspect ratio, min 320 px, max 3840 px (PNG or JPG). Capture clean flows from simulator/device.

### B. Store Listing Text (Policy-Compliant)
*Avoid superlatives ("#1", "Best"), keyword stuffing, unverified claims, or misleading emojis.*
- [ ] **App name** (max 30 chars)
- [ ] **Short description** (max 80 chars) — summarize core value clearly.
- [ ] **Full description** (max 4,000 chars) — bulleted key features + privacy/offline behavior + any required disclaimer (e.g., for manual finance trackers: clarify it does not connect to banks or issue loans).
- [ ] **Release notes** (wrapped in language tags, e.g. `<en-US>...</en-US>`).

---

## 4. Play Console Questionnaires & Policy Declarations

Answer each section accurately based on the app's actual code and dependencies:

### A. Store Settings & Contact Details
- **App or game**: `App` (or `Game`)
- **Category**: Match primary purpose (e.g., `Finance`, `Productivity`, `Utilities`, `Health & Fitness`).
- **Tags** (up to 5): Filter by category; avoid regulated tags (*Banking*, *Loans*, *Payments*) unless the app actually provides those regulated services.
- **Email address \***: Public support email (required).
- **Phone number**: Leave blank unless you want a public support phone number on Google Play.
- **Website**: Public app landing page or repository URL.

### B. Privacy Policy & App Access
- [ ] **Privacy Policy URL**: Must be live, public HTTPS URL (e.g. `https://<app>.<domain>/privacy`) describing exact data stored/collected, permissions used, and contact email.
- [ ] **App Access**:
  - No login required → *"All functionality is available without special access"*.
  - Login required → Provide working demo credentials and step-by-step reviewer instructions.

### C. Content Ratings (IARC)
- Select category (`All other app types` for standard utility/productivity/finance apps).
- Answer truthfully about violence, sexuality, profanity, controlled substances, user-generated content/chat, location sharing, digital purchases, and age-restricted goods.
- Click **Save → Next → Submit**.

### D. Target Audience & Ads
- **Target age group**: Select `18 and over` for finance/utility apps unless specifically built for children (selecting under-13 triggers Google Play Families Policy).
- **Appeal to children**: `No` (unless designed for children).
- **Ads**: `No` if no ad SDKs (AdMob, etc.) are installed; `Yes` if ads exist.

### E. Financial Features Declaration
- **Manual/offline trackers & calculators** (no bank APIs, no real money transfers, no wallets, no regulated lending/crypto/trading):
  - Select **"My app doesn't provide any financial features"**.
- **Apps with real payments, bank aggregation, lending, wallets, or crypto**:
  - Check only the exact regulated features provided and prepare required regulatory/license documentation.

### F. Data Safety Form
Inspect actual SDKs and permissions in `package.json` and `app.json`:
- **Offline-only / SQLite / AsyncStorage apps** with no analytics/crash SDKs and no backend:
  - Declare that the app does **not** collect or share user data with third parties.
- **Apps with auth, cloud DB, analytics, crash reporting, or push notifications**:
  - Declare each collected data type (e.g., Email, User ID, Crash logs, Device tokens), whether it is encrypted in transit, and provide an **Account/Data Deletion URL** if user accounts exist.

---

## 5. Build & Sign the Release `.aab`

> **Critical**: Google Play requires every future update of an app to be signed with the **exact same upload key**. Back up the `.jks` keystore and passwords securely outside the git repo!

### Option A: Build Locally with Gradle (Fastest, No Cloud Queue)
1. **Generate an upload keystore (one-time per app, store outside git)**:
   ```bash
   mkdir -p ~/Desktop/<app>-keystore && chmod 700 ~/Desktop/<app>-keystore
   PASS=$(openssl rand -hex 16)
   keytool -genkeypair -v \
     -keystore ~/Desktop/<app>-keystore/<app>-upload.jks \
     -alias <app>-upload \
     -keyalg RSA -keysize 2048 -validity 10000 \
     -storepass "$PASS" -keypass "$PASS" \
     -dname "CN=<Your Name>, OU=Mobile, O=<Your Org>, L=<City>, S=<State>, C=<CountryCode>"
   printf "KEYSTORE=%s/Desktop/<app>-keystore/<app>-upload.jks\nALIAS=<app>-upload\nSTORE_PASS=%s\nKEY_PASS=%s\n" \
     "$HOME" "$PASS" "$PASS" > ~/Desktop/<app>-keystore/keystore.info.txt
   chmod 600 ~/Desktop/<app>-keystore/*
   ```
2. **Generate native Android project**:
   ```bash
   CI=1 npx expo prebuild --platform android --clean
   ```
3. **Build signed release `.aab`**:
   ```bash
   source ~/Desktop/<app>-keystore/keystore.info.txt
   cd android
   ./gradlew bundleRelease \
     -Pandroid.injected.signing.store.file="$KEYSTORE" \
     -Pandroid.injected.signing.store.password="$STORE_PASS" \
     -Pandroid.injected.signing.key.alias="$ALIAS" \
     -Pandroid.injected.signing.key.password="$KEY_PASS"
   ```
4. **Copy & verify `.aab`**:
   ```bash
   cp android/app/build/outputs/bundle/release/app-release.aab store-assets/<app>-<version>.aab
   jarsigner -verify store-assets/<app>-<version>.aab
   ```
   Confirm `jar verified.` appears in the output.

### Option B: Build with EAS Cloud (Personal Expo Account)
```bash
npx eas-cli@latest whoami   # Ensure you are on the right Expo account
npx eas-cli@latest build --platform android --profile production
```

---

## 6. Upload & Release Submission

1. Go to **Testing → Closed testing** *(if new personal account)* or **Production** *(if exempt/already approved)*.
2. Click **Create new release**:
   - Upload `store-assets/<app>-<version>.aab`.
   - Confirm **Release name** (e.g. `1 (1.0.0)`).
   - Paste `<en-US>...</en-US>` **Release notes**.
   - Click **Next → Save**.
3. Complete any remaining **Dashboard** items (countries/regions, privacy policy, store listing).
4. Submit changes via **Publishing overview → Send changes for review**.
5. *(For new personal accounts)* Invite **12+ testers** via Google Group or email list, share the opt-in link, have them install and open the app, and maintain **12+ active testers for 14 consecutive days** before applying for Production access.
