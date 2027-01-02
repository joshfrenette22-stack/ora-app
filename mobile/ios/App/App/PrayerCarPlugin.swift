import Capacitor
import Foundation

/// Lets the pages and the car share one memory: the places left, the speed, the music and
/// the Bible. It stays on this iPhone.
@objc(PrayerCarPlugin)
final class PrayerCarPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PrayerCarPlugin"
    let jsName = "PrayerCar"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "phonePlaying", returnType: CAPPluginReturnPromise)
    ]
    private var watching: [NSObjectProtocol] = []

    override func load() {
        for (name, event) in [(Notification.Name.carStarted, "carStarted"), (.carMemoryChanged, "carChanged")] {
            watching.append(NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
                self?.notifyListeners(event, data: [:])
            })
        }
    }
    deinit { watching.forEach(NotificationCenter.default.removeObserver) }

    @objc func sync(_ call: CAPPluginCall) {
        guard let values = call.getObject("values") as? [String: String], let ack = call.getArray("ack", String.self),
              values.count <= 2000, values.keys.allSatisfy(CarMemory.known) else {
            call.reject("The places and choices kept by the pages are required.")
            return
        }
        Task { @MainActor in
            let changes = CarStore.shared.exchange(values, acknowledged: Set(ack))
            call.resolve(["changes": changes.map { change -> JSObject in
                var one: JSObject = ["id": change.id, "key": change.key]
                if let value = change.value { one["value"] = value }
                return one
            }])
        }
    }

    @objc func phonePlaying(_ call: CAPPluginCall) {
        Task { @MainActor in
            CarPlayer.shared.yield()
            call.resolve()
        }
    }
}
