import Foundation

/// "Your day": the four things to pray and which are ticked. The web app keeps the
/// real record (src/lib/journey.ts). The app copies it here for the widget, and a
/// tick made on the widget waits here until the app next opens and hands it over.
enum Ticks {
    static let keys: [(key: String, name: String, path: String)] = [
        ("readings", "Mass readings", "/readings"), ("rosary", "The Rosary", "/rosary"),
        ("hours", "The Hours", "/hours"), ("devotion", "A devotion", "/pray"),
    ]
    private static var box: UserDefaults { UserDefaults(suiteName: Config.appGroup) ?? .standard }

    static func done(_ iso: String = DayStore.iso()) -> Set<String> {
        Set(box.stringArray(forKey: "done-\(iso)") ?? [])
    }

    /// From the web app: what is ticked for a day.
    static func set(_ done: [String], iso: String) {
        box.set(done, forKey: "done-\(iso)")
        let floor = DayStore.iso(Calendar.current.date(byAdding: .day, value: -3, to: .now) ?? .now)
        for k in box.dictionaryRepresentation().keys where k.hasPrefix("done-") && String(k.dropFirst(5)) < floor { box.removeObject(forKey: k) }
    }

    /// From the widget: tick or untick one, and remember to tell the web app.
    static func toggle(_ key: String) {
        let iso = DayStore.iso()
        var now = done(iso)
        let on = !now.contains(key)
        if on { now.insert(key) } else { now.remove(key) }
        box.set(Array(now), forKey: "done-\(iso)")
        var waiting = box.array(forKey: "waiting") as? [[String: String]] ?? []
        waiting.append(["iso": iso, "key": key, "on": on ? "1" : "0"])
        box.set(waiting, forKey: "waiting")
    }

    /// The hand-over failed: keep these for next time, ahead of any made since.
    static func putBack(_ list: [[String: String]]) {
        guard !list.isEmpty else { return }
        box.set(list + (box.array(forKey: "waiting") as? [[String: String]] ?? []), forKey: "waiting")
    }

    /// The widget's ticks the web app has not heard of yet; reading them empties the list.
    static func takeWaiting() -> [[String: String]] {
        let waiting = box.array(forKey: "waiting") as? [[String: String]] ?? []
        box.removeObject(forKey: "waiting")
        return waiting
    }
}
