import Capacitor
import Foundation

@objc(MissalWidgetsPlugin)
final class MissalWidgetsPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "MissalWidgetsPlugin"
    let jsName = "MissalWidgets"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "publicDay", returnType: CAPPluginReturnPromise)
    ]

    // The app's widget requests use the same cookie-free transport as the
    // extension. No arbitrary path, URL, query, header or body is accepted.
    @objc func publicDay(_ call: CAPPluginCall) {
        guard let endpoint = call.getString("endpoint").flatMap(DayStore.Endpoint.init(rawValue:)),
              let iso = call.getString("date"),
              let date = DayStore.publicDate(iso) else {
            call.reject("Unknown widget date or endpoint.")
            return
        }
        Task {
            do {
                let data = try await MissalRequest.get(endpoint, date: date)
                guard let body = String(data: data, encoding: .utf8) else { throw WidgetStore.Failure.invalid }
                call.resolve(["body": body])
            } catch {
                call.reject("The public day is unavailable.")
            }
        }
    }

    @objc func sync(_ call: CAPPluginCall) {
        guard let iso = call.getString("iso"),
              let done = call.getArray("done", String.self),
              let ack = call.getArray("ack", String.self) else {
            call.reject("A date, prayer marks and acknowledgements are required.")
            return
        }
        do {
            let days = try call.getArray("days").map {
                try JSONDecoder().decode([Day].self, from: JSONSerialization.data(withJSONObject: $0))
            } ?? []
            let changes = try Ticks.sync(iso: iso, done: done, ack: ack, days: days)
            call.resolve(["changes": changes.map { edit -> JSObject in
                ["id": edit.id, "iso": edit.iso, "key": edit.key, "on": edit.on]
            }])
        } catch {
            call.reject("Prayer marks could not be synchronized with widgets.")
        }
    }
}
