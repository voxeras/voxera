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
The API already registers devices (`POST /api/v1/notifications/devices`) and sends through FCM. The app skips push until Firebase is added.

1. Create a Firebase project, then add an iOS app (`com.voxera.mobile`) and an Android app (`com.voxera.mobile`).
2. Download `GoogleService-Info.plist` into `apps/mobile/ios/VoxeraMobile/`, and `google-services.json` into `apps/mobile/android/app/`.
3. For iOS, upload an **APNs auth key (.p8)** under Firebase → Project settings → Cloud Messaging.
4. On the API, set the **service-account (HTTP v1)** credentials: `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY`. Do **not** use `FCM_SERVER_KEY`; Google shut down that legacy API in 2024.
5. Ask engineering to finish the wiring: add `@react-native-firebase/app` and `@react-native-firebase/messaging`, apply the Google Services Gradle plugin, and call `FirebaseApp.configure()` in `AppDelegate`. `src/services/push.ts` already requests permission and registers the token once the module is present.

## 5. Store listing checklist
- Privacy policy URL and support URL.
- App Privacy / Data safety answers: account email and name, workspace content you post, and device push token. No tracking.
- A demo account for App Review, on a plan that includes Inbox (reviewers will open it).
- The app deliberately has no purchase or upgrade links (App Store 3.1.1 and Play billing policy). Plans are managed on the web.
