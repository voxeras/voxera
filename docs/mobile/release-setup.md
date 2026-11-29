# Mobile release setup

Steps only an account owner can do. Everything else is already in the code.

## 1. Production API URL
Release builds always use `PRODUCTION_API_URL` in `apps/mobile/src/config.ts`. It's currently `https://voxera-api-wuvl.onrender.com`. Change it there if the API moves to a custom domain. Debug builds use the local API and can override it in Settings; release builds cannot.

## 2. Android signing (Play Store)
Release builds are left **unsigned** until an upload key is configured, so a debug-signed build can never be uploaded by mistake.

```bash
keytool -genkeypair -v -storetype PKCS12 -keystore voxera-upload.keystore -alias voxera-upload -keyalg RSA -keysize 2048 -validity 10000
```

Keep the keystore **out of the repo** (`*.keystore` is git-ignored). Then add these to `~/.gradle/gradle.properties`, or to your CI secrets:

```
VOXERA_UPLOAD_STORE_FILE=/absolute/path/to/voxera-upload.keystore
VOXERA_UPLOAD_STORE_PASSWORD=...
VOXERA_UPLOAD_KEY_ALIAS=voxera-upload
VOXERA_UPLOAD_KEY_PASSWORD=...
```

Enrol in **Play App Signing** when you first upload, so Google holds the app-signing key and a lost upload key can be reset.

## 3. iOS signing (App Store)
In Xcode, under VoxeraMobile → Signing & Capabilities, choose your Apple Developer team and the bundle ID `com.voxera.mobile`, then archive with the Release scheme. Add the **Push Notifications** capability once step 4 is done.

## 4. Push notifications (Firebase Cloud Messaging)
Push is fully wired in the code. Until the Firebase files below are added, the app builds and runs normally with push turned off (Firebase isn't started, no permission prompt is shown) and the API skips sending.

1. Create a Firebase project, then add an **iOS app** (bundle ID `com.voxera.mobile`) and an **Android app** (package `com.voxera.mobile`).
2. Download the two config files and put them here. **Never commit them**; both paths are git-ignored:
   - `GoogleService-Info.plist` → `apps/mobile/ios/VoxeraMobile/GoogleService-Info.plist` (a build phase copies it into the app when present; you don't add it to Xcode).
   - `google-services.json` → `apps/mobile/android/app/google-services.json` (the Google Services Gradle plugin is applied only when this file exists).
3. iOS: in Firebase → Project settings → Cloud Messaging, upload an **APNs auth key (.p8)** from your Apple Developer account. In Xcode, keep the **Push Notifications** capability (already in `VoxeraMobile.entitlements`); set `aps-environment` to `production` for App Store builds, or let Xcode's automatic signing do it.
4. API: in Firebase → Project settings → Service accounts, **Generate new private key**. Put the whole JSON file in the API's `FIREBASE_SERVICE_ACCOUNT_JSON` environment variable (one line is fine). That's the only push setting; it uses the FCM **HTTP v1** API. The old `FCM_SERVER_KEY` / `FCM_*` settings are gone.
5. Rebuild the app (`cd apps/mobile/ios && pod install`, then run it). After sign-in the app asks for notification permission and registers the device with `POST /api/v1/notifications/devices`.

What the user gets:
- Notifications for approvals, new comments and due conversations, and posts that went live or failed.
- Tapping one opens the approval, the conversation or the post (`voxera://approvals/<id>`, `voxera://inbox/<id>`, `voxera://history/<id>`).
- Approval notifications have **Approve** and **Reject** buttons. They open the app (after unlock), record the decision in the notification's own workspace, and show the request. On iOS this is the `VOXERA_APPROVAL` notification category; on Android the API sends approval pushes as data-only messages and `VoxeraMessagingService` draws the buttons.
- Devices whose tokens FCM rejects are removed automatically.

### Testing notifications without Firebase (iOS simulator)
Debug builds without Firebase still ask for notification permission after sign-in (release builds only ask through Firebase), so notification handling can be tested locally:

- **Approve / Reject and deep links:** open `voxera://approvals/<request id>?action=approve` (or `reject`), `voxera://inbox/<conversation id>` or `voxera://history/<post id>` with `xcrun simctl openurl booted "<link>"`. Android's notification buttons use exactly these links. If several builds on the simulator register the `voxera` scheme, iOS may open a different one; test on a simulator with only this build installed.
- **The notification itself:** `xcrun simctl push booted com.voxera.mobile payload.apns` with a payload like the one below shows the banner with the Voxera approval category (swipe left on it and tap *View* to see Approve / Reject on a device). Tapping the body only routes once Firebase is configured, because Firebase Messaging reports notification taps.

```json
{"aps":{"alert":{"title":"Approval needed","body":"QA post"},"category":"VOXERA_APPROVAL"},
 "gcm.message_id":"local-test","category":"approval","approvalRequestId":"<request id>","link":"voxera://approvals/<request id>"}
```

## 5. Toolchain
- React Native **0.88.1**, React 19.3. The New Architecture is always on (React Native removed the old one in 0.82); every native dependency supports it.
- **Node 22.13 or newer** for the mobile app (`nvm use 22`). The rest of the monorepo still runs on Node 20. Xcode reads the Node path from `ios/.xcode.env.local` (git-ignored), e.g. `export NODE_BINARY=$HOME/.nvm/versions/node/v22.23.3/bin/node`.
- iOS: Xcode 26.2+, CocoaPods 1.16. The Podfile uses dynamic frameworks because React Native Firebase v27 installs Firebase through Swift Package Manager.
- Android: Gradle 9.4.1, Android Gradle Plugin 9, compile SDK 37, target SDK 36, min SDK 24, NDK 27.1, Kotlin 2.2, JDK 17. Edge-to-edge is on.

## 6. Tests
- `pnpm --filter @voxera/mobile test`: unit tests for notification routing.
- Maestro UI flows (sign-in, Compose, Approve) live in `apps/mobile/.maestro`. Install Maestro (https://maestro.mobile.dev) and run against a debug build, copy `.maestro/test-account.example.env` to `.maestro/test-account.local.env` with a test account on your local API (one with at least one pending approval for the Approve flow), start the API and the app, then from `apps/mobile` run `pnpm e2e`. Tip: in debug builds React Native treats typed keys as dev shortcuts when no text field has focus (`r r` reloads, `i` opens the inspector), so wait for a field to focus before typing.

## 7. Store listing checklist
- Privacy policy URL and support URL.
- App Privacy / Data safety answers: account email and name, workspace content you post, and device push token. No tracking.
- A demo account for App Review, on a plan that includes Inbox (reviewers will open it).
- The app deliberately has no purchase or upgrade links (App Store 3.1.1 and Play billing policy). Plans are managed on the web.

## Enterprise SSO on mobile

SSO never puts tokens in a `voxera://` link, because any app or web page can open those.
1. The app calls `POST /api/v1/enterprise/sso/mobile/start` with the organization slug. It gets the IdP login URL, a handoff id and a one-time secret, and keeps the secret in memory.
2. After SSO, the API redirects to `voxera://auth?handoff=<id>`. The link carries no tokens.
3. The app ignores any handoff it didn't start, and trades its own for tokens with `POST /api/v1/enterprise/sso/mobile/exchange`. The exchange works once, within 10 minutes.

**Release note:** app versions before this change used `?appReturn=1` and expected tokens in the link. The API now refuses that and shows "Update the Voxera app to sign in with SSO." Ship this app version before or together with the API.
