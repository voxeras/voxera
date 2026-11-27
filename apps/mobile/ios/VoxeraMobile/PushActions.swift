import Foundation
import React
import UserNotifications

/// Approve / Reject buttons on approval notifications.
///
/// The API sends approval pushes with `aps.category = VOXERA_APPROVAL`. Tapping a button opens
/// the app; the tap is queued here and JS collects it with `takePendingAction()` (on start-up,
/// and whenever the `VoxeraPushAction` event fires).
final class PushActionsCenter: NSObject, UNUserNotificationCenterDelegate {
  static let shared = PushActionsCenter()
  static let category = "VOXERA_APPROVAL"
  static let approve = "VOXERA_APPROVE"
  static let reject = "VOXERA_REJECT"

  private let lock = NSLock()
  private var pending: [String: Any]?

  func install() {
    let approve = UNNotificationAction(
      identifier: Self.approve, title: "Approve", options: [.foreground, .authenticationRequired])
    let reject = UNNotificationAction(
      identifier: Self.reject, title: "Reject", options: [.foreground, .destructive, .authenticationRequired])
    let category = UNNotificationCategory(
      identifier: Self.category, actions: [approve, reject], intentIdentifiers: [], options: [])
    let center = UNUserNotificationCenter.current()
    center.setNotificationCategories([category])
    // Firebase Messaging (when present) wraps this delegate and forwards every response to it.
    center.delegate = self
  }

  func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    didReceive response: UNNotificationResponse,
    withCompletionHandler completionHandler: @escaping () -> Void
  ) {
    let action: String?
    switch response.actionIdentifier {
    case Self.approve: action = "approve"
    case Self.reject: action = "reject"
    default: action = nil
    }
    if let action = action {
      var data: [String: String] = [:]
      for (key, value) in response.notification.request.content.userInfo {
        guard let key = key as? String, let value = value as? String else { continue }
        if key == "aps" || key.hasPrefix("gcm.") || key.hasPrefix("google.") { continue }
        data[key] = value
      }
      store(["action": action, "data": data])
      VoxeraPushActions.notifyPending()
    }
    completionHandler()
  }

  func store(_ value: [String: Any]) {
    lock.lock()
    pending = value
    lock.unlock()
  }

  func take() -> [String: Any]? {
    lock.lock()
    defer { lock.unlock() }
    let value = pending
    pending = nil
    return value
  }
}

@objc(VoxeraPushActions)
class VoxeraPushActions: RCTEventEmitter {
  private static weak var current: VoxeraPushActions?
  private var hasListeners = false

  override init() {
    super.init()
    VoxeraPushActions.current = self
  }

  override static func requiresMainQueueSetup() -> Bool { false }

  override func supportedEvents() -> [String]! { ["VoxeraPushAction"] }

  override func startObserving() { hasListeners = true }

  override func stopObserving() { hasListeners = false }

  static func notifyPending() {
    guard let module = current, module.hasListeners else { return }
    module.sendEvent(withName: "VoxeraPushAction", body: nil)
  }

  /// Debug builds without Firebase: lets developers test notification routing with
  /// `xcrun simctl push`. Release builds ask for permission through Firebase Messaging.
  @objc(requestLocalPermission:rejecter:)
  func requestLocalPermission(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
      resolve(granted)
    }
  }

  @objc(takePendingAction:rejecter:)
  func takePendingAction(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    resolve(PushActionsCenter.shared.take())
  }
}
