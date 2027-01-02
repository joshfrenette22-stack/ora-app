import AuthenticationServices
import Capacitor
import Security
import UIKit

@objc(PrayerAccount)
final class PrayerAccount: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PrayerAccount"
    let jsName = "PrayerAccount"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "prepare", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise)
    ]

    @objc func open(_ call: CAPPluginCall) {
        guard let url = call.getString("url").flatMap(AccountLinks.start) else {
            call.reject("This sign-in request is not recognized.")
            return
        }
        Task { @MainActor in
            guard let window = self.bridge?.viewController?.viewIfLoaded?.window else {
                call.reject("Open the app to sign in.")
                return
            }
            PhoneSignIn.shared.open(url, window: window, call: call)
        }
    }

    @objc func prepare(_ call: CAPPluginCall) { AccountStorage.perform(.prepare, call) }
    @objc func read(_ call: CAPPluginCall) { AccountStorage.perform(.read, call) }
    @objc func write(_ call: CAPPluginCall) { AccountStorage.perform(.write, call) }
    @objc func remove(_ call: CAPPluginCall) { AccountStorage.perform(.remove, call) }
}

@MainActor
private final class PhoneSignIn: NSObject, ASWebAuthenticationPresentationContextProviding {
    static let shared = PhoneSignIn()
    private var session: ASWebAuthenticationSession?
    private var anchor: UIWindow?

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        anchor ?? ASPresentationAnchor()
    }

    func open(_ url: URL, window: UIWindow, call: CAPPluginCall) {
        guard session == nil else {
            call.reject("A sign-in is already open.", "BUSY")
            return
        }
        let attempt = ASWebAuthenticationSession(url: url, callbackURLScheme: AccountLinks.scheme) { callback, error in
            Task { @MainActor in
                self.session = nil
                self.anchor = nil
                if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin {
                    call.reject("Sign-in was cancelled.", "CANCELLED")
                } else if error == nil, let safe = callback.flatMap(AccountLinks.finish) {
                    call.resolve(["url": safe])
                } else {
                    call.reject("Sign-in could not finish. Please try again.")
                }
            }
        }
        anchor = window
        session = attempt
        attempt.presentationContextProvider = self
        if !attempt.start() {
            session = nil
            anchor = nil
            call.reject("The sign-in screen could not open.")
        }
    }
}

/// No access group is specified. Only this app, never its widgets, can read
/// these items. All SecItem operations run on the same background queue.
private enum AccountStorage {
    enum Operation { case prepare, read, write, remove }
    private enum Failure: Error { case unavailable }
    private static let service = "com.joshfrenette.prayerwarrior.account.v1"
    private static let initialized = "pw-keychain-initialized-v1"
    private static let queue = DispatchQueue(label: service)
    private static let limits = ["pw-auth": 65536, "pw-auth-code-verifier": 1024]

    static func perform(_ op: Operation, _ call: CAPPluginCall) {
        let requested = op == .prepare ? "pw-auth-code-verifier" : call.getString("key")
        guard let key = requested, let limit = limits[key] else {
            call.reject("Unknown account field.")
            return
        }
        let value = call.getString("value")
        queue.async {
            do {
                // Keychain items can survive uninstall. Fail closed if the old
                // installation cannot be cleared (for example, while locked).
                if !UserDefaults.standard.bool(forKey: initialized) {
                    for name in limits.keys { try remove(name) }
                    UserDefaults.standard.set(true, forKey: initialized)
                }
                switch op {
                case .prepare:
                    guard let verifier = AccountPKCE.verifier() else { throw Failure.unavailable }
                    // auth-js serializes storage values with JSON.stringify.
                    try write(key, data: JSONEncoder().encode(verifier))
                    call.resolve(["challenge": AccountPKCE.challenge(for: verifier)])
                case .read:
                    if let stored = try read(key, limit: limit) { call.resolve(["value": stored]) }
                    else { call.resolve(["value": NSNull()]) }
                case .write:
                    guard let value, !value.isEmpty, value.utf8.count <= limit else {
                        call.reject("Invalid account data.")
                        return
                    }
                    try write(key, data: Data(value.utf8))
                    call.resolve()
                case .remove:
                    try remove(key)
                    call.resolve()
                }
            } catch {
                call.reject("Account storage is unavailable. Unlock the phone and try again.")
            }
        }
    }

    private static func query(_ key: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: service, kSecAttrAccount as String: key,
         kSecAttrSynchronizable as String: false]
    }

    private static func read(_ key: String, limit: Int) throws -> String? {
        var request = query(key)
        request[kSecReturnData as String] = true
        request[kSecMatchLimit as String] = kSecMatchLimitOne
        var item: CFTypeRef?
        let status = SecItemCopyMatching(request as CFDictionary, &item)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess, let data = item as? Data, !data.isEmpty, data.count <= limit,
              let value = String(data: data, encoding: .utf8) else { throw Failure.unavailable }
        return value
    }

    private static func write(_ key: String, data: Data) throws {
        var request = query(key)
        let changes: [String: Any] = [kSecValueData as String: data,
                                      kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly]
        let status = SecItemUpdate(request as CFDictionary, changes as CFDictionary)
        if status == errSecSuccess { return }
        guard status == errSecItemNotFound else { throw Failure.unavailable }
        request.merge(changes) { _, new in new }
        guard SecItemAdd(request as CFDictionary, nil) == errSecSuccess else { throw Failure.unavailable }
    }

    private static func remove(_ key: String) throws {
        let status = SecItemDelete(query(key) as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else { throw Failure.unavailable }
    }
}
