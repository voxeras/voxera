import UIKit
#if canImport(FirebaseCore)
import FirebaseCore
#endif

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    #if canImport(FirebaseCore)
    // GoogleService-Info.plist comes from the Firebase project and is not committed.
    // Without it Firebase stays off and the app runs with in-app notifications only.
    if Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist") != nil {
      FirebaseApp.configure()
    }
    #endif
    // Must run before Firebase Messaging installs its own notification-center delegate
    // (it does so when launching finishes), so Firebase forwards action taps to us.
    PushActionsCenter.shared.install()
    return true
  }
}
