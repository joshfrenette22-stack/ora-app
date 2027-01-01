import Capacitor
import FirebaseCore
import FirebaseMessaging
import UIKit
import UserNotifications

/// Announcement registration is independent of all prayer reminders. The
/// bridge receives only the preference, never the APNs or Firebase identifier.
@objc(PrayerAnnouncements)
final class PrayerAnnouncements: CAPPlugin, CAPBridgedPlugin, NotificationHandlerProtocol {
    let identifier = "PrayerAnnouncements"
    let jsName = "PrayerAnnouncements"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setEnabled", returnType: CAPPluginReturnPromise)
    ]

    override func load() {
        bridge?.notificationRouter.pushNotificationHandler = self
        Task { @MainActor in AnnouncementRegistration.shared.restore() }
    }

    @objc func status(_ call: CAPPluginCall) {
        Task { @MainActor in call.resolve(AnnouncementRegistration.shared.status) }
    }

    @objc func setEnabled(_ call: CAPPluginCall) {
        guard let enabled = call.getBool("enabled") else {
            call.reject("Choose whether to receive announcements.")
            return
        }
        Task { @MainActor in AnnouncementRegistration.shared.setEnabled(enabled, call: call) }
    }

    // Use Capacitor's router so local notifications retain their own delegate.
    func willPresent(notification: UNNotification) -> UNNotificationPresentationOptions {
        UserDefaults.standard.bool(forKey: AnnouncementRegistration.preference) ? [.banner, .list, .sound] : []
    }

    func didReceive(response: UNNotificationResponse) {
        // The system opens the app. An announcement can never supply a URL.
    }
}

@MainActor
final class AnnouncementRegistration {
    static let shared = AnnouncementRegistration()
    nonisolated static let preference = "pw-announcements-v1"
    private let pendingRemoval = "pw-announcements-removal-pending"
    private let topic = "prayer-warrior-announcements"
    private let defaults = UserDefaults.standard
    private var operation: UUID?
    private var pendingCall: CAPPluginCall?
    private var waitingForAPNs = false

    // No FirebaseApp.configure() or network access on install, during a
    // device-only reminder opt-in or when querying status for the first time.
    private let options: FirebaseOptions? = {
        // Only the production APNs credential is configured. Local prayer
        // reminders and widgets remain available in development builds.
        #if DEBUG || targetEnvironment(simulator)
        return nil
        #else
        guard let path = Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist"),
              let options = FirebaseOptions(contentsOfFile: path),
              options.bundleID == Bundle.main.bundleIdentifier,
              options.projectID == "prayer-warrior-notifications",
              options.apiKey?.isEmpty == false else { return nil }
        return options
        #endif
    }()

    private var enabled: Bool {
        get { defaults.bool(forKey: Self.preference) }
        set { defaults.set(newValue, forKey: Self.preference) }
    }

    var status: JSObject { ["available": options != nil, "enabled": enabled] }

    func restore() {
        guard operation == nil else { return }
        if enabled {
            setEnabled(true, call: nil)
        } else if defaults.bool(forKey: pendingRemoval) {
            setEnabled(false, call: nil)
        }
    }

    func setEnabled(_ requested: Bool, call: CAPPluginCall?) {
        if requested && options == nil { call?.resolve(status); return }
        if requested && operation != nil {
            call?.reject("Registration is already in progress.")
            return
        }
        if !requested && !enabled && operation == nil && !defaults.bool(forKey: pendingRemoval) {
            call?.resolve(status)
            return
        }

        // Switching off always takes priority, even during a cold-start refresh.
        pendingCall?.reject("Registration was cancelled.")
        let id = UUID()
        operation = id
        pendingCall = call
        waitingForAPNs = false
        DispatchQueue.main.asyncAfter(deadline: .now() + 25) { [weak self] in
            guard let self, self.operation == id else { return }
            self.finish(error: "Check your connection and try again.")
        }

        guard requested else { remove(id); return }
        Task {
            let settings = await UNUserNotificationCenter.current().notificationSettings()
            guard operation == id else { return }
            switch settings.authorizationStatus {
            case .authorized, .provisional, .ephemeral:
                waitingForAPNs = true
                UIApplication.shared.registerForRemoteNotifications()
            default:
                if enabled { remove(id) }
                else { finish(error: "Allow notifications in Settings first.") }
            }
        }
    }

    func didRegister(_ deviceToken: Data) {
        guard let options else { return }
        if !waitingForAPNs {
            // A later system token rotation should also reach Firebase.
            if enabled, FirebaseApp.app() != nil { Messaging.messaging().apnsToken = deviceToken }
            return
        }
        guard let id = operation else { return }
        waitingForAPNs = false
        if FirebaseApp.app() == nil { FirebaseApp.configure(options: options) }
        let messaging = Messaging.messaging()
        messaging.apnsToken = deviceToken
        defaults.set(true, forKey: pendingRemoval)
        Task {
            do {
                try await messaging.register()
                guard operation == id else { return }
                try await messaging.subscribe(toTopic: topic)
                guard operation == id else { return }
                enabled = true
                defaults.removeObject(forKey: pendingRemoval)
                messaging.isAutoInitEnabled = true
                finish()
            } catch {
                guard operation == id else { return }
                finish(error: "Could not register for announcements. Please try again.")
            }
        }
    }

    func didFail() {
        guard waitingForAPNs else { return }
        finish(error: "Apple could not register this phone. Please try again.")
    }

    private func remove(_ id: UUID) {
        enabled = false
        defaults.set(true, forKey: pendingRemoval)
        UIApplication.shared.unregisterForRemoteNotifications()
        guard let options else { finish(); return }
        if FirebaseApp.app() == nil { FirebaseApp.configure(options: options) }
        let messaging = Messaging.messaging()
        messaging.isAutoInitEnabled = false
        Task {
            // Invalidate the registration even if the topic operation fails.
            try? await messaging.unsubscribe(fromTopic: topic)
            guard operation == id else { return }
            do {
                try await messaging.unregister()
                guard operation == id else { return }
                defaults.removeObject(forKey: pendingRemoval)
                finish()
            } catch {
                guard operation == id else { return }
                finish(error: "Announcements are off. We’ll retry removal when you reopen the app.")
            }
        }
    }

    private func finish(error: String? = nil) {
        waitingForAPNs = false
        operation = nil
        if let error {
            if !enabled { UIApplication.shared.unregisterForRemoteNotifications() }
            pendingCall?.reject(error)
        } else {
            pendingCall?.resolve(status)
        }
        pendingCall = nil
    }
}
