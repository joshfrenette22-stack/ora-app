import Foundation

/// The prayer the book puts forward at each time of day. The same rules as the web
/// app's src/lib/goodForNow.ts; change both together.
enum TimeOfDay: String, CaseIterable {
    case morning = "Morning", noon = "Noon", three = "3 PM", evening = "Evening", night = "Night"

    static func at(_ date: Date) -> TimeOfDay {
        let h = Calendar.current.component(.hour, from: date)
        if h < 4 || h >= 20 { return .night }
        if h < 11 { return .morning }
        if h < 14 { return .noon }
        if h < 17 { return .three }
        return .evening
    }

    // The separate "The Hours" checklist subtitle follows the Divine Office
    // (YourDay.tsx and currentHourName), even when the suggestion is a chaplet.
    private static let offices: [(hour: Int, label: String)] = [
        (5, "Morning Prayer"), (8, "Mid-Morning"), (11, "Midday Prayer"),
        (14, "Mid-Afternoon"), (17, "Evening Prayer"), (21, "Night Prayer")
    ]

    static func office(at date: Date) -> String {
        let hour = Calendar.current.component(.hour, from: date)
        return offices.last { $0.hour <= hour }?.label ?? "Night Prayer"
    }

    /// The hour at which each part of the day begins, for the widgets' timeline.
    var startHour: Int { switch self { case .morning: 4; case .noon: 11; case .three: 14; case .evening: 17; case .night: 20 } }

    /// The usual hour to pray it, shown on the Lock Screen.
    var prayAt: (hour: Int, shown: String) { switch self { case .morning: (7, "7:00"); case .noon: (12, "12:00"); case .three: (15, "3:00"); case .evening: (18, "6:00"); case .night: (21, "9:00") } }

    var title: String { switch self { case .morning: "Morning Prayer"; case .noon: "The Angelus"; case .three: "Divine Mercy Chaplet"; case .evening: "Evening Prayer"; case .night: "Night Prayer" } }
    var line: String { switch self { case .morning: "Lauds, to begin the day."; case .noon: "Three verses and a prayer."; case .three: "The hour of mercy."; case .evening: "Vespers, to give thanks for the day."; case .night: "Compline, to end the day." } }
    func destination(regina: Bool) -> Config.Destination {
        switch self {
        case .morning: .morning
        case .noon: regina ? .regina : .angelus
        case .three: .mercy
        case .evening: .evening
        case .night: .night
        }
    }

    var plate: String { switch self { case .morning, .evening: "lectern"; case .noon: "angelus"; case .three: "mercy"; case .night: "compline" } }
    var symbol: String { switch self { case .morning: "sunrise"; case .noon: "sun.max"; case .three: "cross"; case .evening: "sunset"; case .night: "moon" } }

    /// The next time of prayer at or after `date`, and whether it is this very hour.
    static func next(after date: Date) -> (time: TimeOfDay, now: Bool) {
        let h = Calendar.current.component(.hour, from: date)
        for t in allCases where t.prayAt.hour >= h { return (t, t.prayAt.hour == h) }
        return (.morning, false)
    }

    /// Every moment in the next day at which a widget's words change.
    static func turns(from date: Date) -> [Date] {
        let cal = Calendar.current
        let prayers = allCases.flatMap { [$0.prayAt.hour, $0.prayAt.hour + 1] }
        let hours = Set(allCases.map(\.startHour) + prayers + offices.map(\.hour) + [0])
        var out: [Date] = []
        for day in 0...1 {
            guard let base = cal.date(byAdding: .day, value: day, to: cal.startOfDay(for: date)) else { continue }
            for h in hours { if let d = cal.date(bySettingHour: h, minute: 0, second: 0, of: base), d > date { out.append(d) } }
        }
        return out.sorted()
    }
}
