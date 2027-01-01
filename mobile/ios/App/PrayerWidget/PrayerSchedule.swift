import Foundation

/// Public, offline suggestions only. No personal prayer history in the widget.
struct PrayerSlot {
    let hour: Int
    let key: String
    let title: String
    let symbol: String

    var url: URL? { URL(string: "prayerwarrior://prayer/\(key)") }

    // Keys match the app's reminder allowlist. Night Prayer spans midnight.
    static let day = [
        PrayerSlot(hour: 5, key: "morning", title: "Morning Prayer", symbol: "sunrise.fill"),
        PrayerSlot(hour: 12, key: "angelus", title: "The Angelus", symbol: "bell.fill"),
        PrayerSlot(hour: 15, key: "mercy", title: "Divine Mercy Chaplet", symbol: "heart.fill"),
        PrayerSlot(hour: 19, key: "rosary", title: "The Rosary", symbol: "sunset.fill"),
        PrayerSlot(hour: 21, key: "night", title: "Night Prayer", symbol: "moon.stars.fill")
    ]

    static func current(at date: Date, calendar: Calendar = .current) -> PrayerSlot {
        let hour = calendar.component(.hour, from: date)
        return day.last { $0.hour <= hour } ?? day[day.count - 1]
    }

    // Build each date in local wall time, including across the two DST changes.
    static func changes(after date: Date, calendar: Calendar = .current) -> [Date] {
        let today = calendar.startOfDay(for: date)
        return (0...2).flatMap { offset -> [Date] in
            guard let dayStart = calendar.date(byAdding: .day, value: offset, to: today) else { return [] }
            return day.compactMap { slot in
                guard let start = calendar.date(bySettingHour: slot.hour, minute: 0, second: 0, of: dayStart),
                      start > date else { return nil }
                return start
            }
        }
    }
}
