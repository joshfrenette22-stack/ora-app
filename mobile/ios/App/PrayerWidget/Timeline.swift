import Foundation
import WidgetKit

// Only keys, never an arbitrary route or a string supplied by a day response,
// can cross the app's prayerwarrior:// boundary.
enum Config {
    enum Destination: String {
        case today, morning, angelus, regina, mercy, evening, night, readings, listen
    }

    static func link(_ key: Destination) -> URL {
        URL(string: "prayerwarrior://prayer/\(key.rawValue)")!
    }
}

struct BookEntry: TimelineEntry {
    let date: Date
    let day: Day?
    let done: Set<String>
    let visited: Bool

    init(date: Date, day: Day?, done: Set<String>, visited: Bool? = nil) {
        self.date = date
        self.day = day
        self.done = done
        self.visited = visited ?? (day != nil)
    }

    var time: TimeOfDay { .at(date) }
    var regina: Bool { day?.reginaCaeli ?? DayStore.reginaCaeli(on: date) }
    // Keep a papal number with the name on narrow Home Screen cards.
    var displayName: String {
        guard let name = day?.name else { return "" }
        return name.replacingOccurrences(of: " ([IVXLCDM]+)$", with: "\u{00A0}$1", options: .regularExpression)
    }
    var dateLine: String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "EEE '·' MMM d"
        return f.string(from: date)
    }

    // A gallery sample is never used as a substitute for a missing real day.
    static let sample = BookEntry(
        date: Calendar.current.date(from: DateComponents(year: 2026, month: 12, day: 31, hour: 20)) ?? .now,
        day: Day(date: "2026-12-31", name: "Saint Sylvester I", label: "Christmas season", color: "white",
                 rank: "feria", rules: [], gospelCite: "Jn 1:1-18",
                 gospelTitle: "A reading from the holy Gospel according to John",
                 gospelText: "In the beginning was the Word, and the Word was with God, and the Word was God. The same was in the beginning with God. All things were made by him: and without him was made nothing that was made. In him was life, and the life was the light of men.",
                 source: ""),
        done: ["readings"])
}

struct BookTimeline: TimelineProvider {
    func placeholder(in context: Context) -> BookEntry { .sample }

    func getSnapshot(in context: Context, completion: @escaping (BookEntry) -> Void) {
        if context.isPreview { return completion(.sample) }
        let now = Date()
        let key = DayStore.iso(now)
        let state = WidgetStore.snapshot()
        completion(BookEntry(date: now, day: state.days[key], done: state.done[key] ?? [], visited: state.visited))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<BookEntry>) -> Void) {
        let now = Date()
        guard DayStore.visited else {
            // The app reloads widgets when the book is first opened.
            let blank = BookEntry(date: now, day: nil, done: [])
            return completion(Timeline(entries: [blank], policy: .never))
        }
        Task {
            let cal = Calendar.current
            let midnight = cal.startOfDay(for: cal.date(byAdding: .day, value: 1, to: now) ?? now)
            async let first = DayStore.load(now)
            async let second = DayStore.load(midnight)
            let (today, tomorrow) = await (first, second)
            let state = WidgetStore.snapshot()
            let todayDone = state.done[DayStore.iso(now)] ?? []
            let tomorrowDone = state.done[DayStore.iso(midnight)] ?? []
            let entries = ([now] + TimeOfDay.turns(from: now)).map { at in
                let sameDay = at < midnight
                return BookEntry(date: at, day: sameDay ? today : tomorrow,
                                 done: sameDay ? todayDone : tomorrowDone, visited: true)
            }
            // Entries already span midnight, even if WidgetKit delays a refresh.
            let missing = [today, tomorrow].contains { $0?.gospelText.isEmpty != false }
            let refresh = missing ? min(midnight, now.addingTimeInterval(1800)) : midnight
            completion(Timeline(entries: entries, policy: .after(refresh)))
        }
    }
}
