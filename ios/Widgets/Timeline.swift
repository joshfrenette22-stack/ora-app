import SwiftUI
import WidgetKit

/// What every widget is drawn from.
struct BookEntry: TimelineEntry {
    let date: Date
    let day: Day?               // nil until the day has been fetched once
    let done: Set<String>

    var time: TimeOfDay { .at(date) }

    /// "Thu · Dec 31"
    var dateLine: String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US")
        f.dateFormat = "EEE '·' MMM d"
        return f.string(from: date)
    }

    static let sample = BookEntry(
        date: Calendar.current.date(bySettingHour: 21, minute: 0, second: 0, of: .now) ?? .now,
        day: Day(date: DayStore.iso(), name: "Saint Sylvester I", label: "Christmas season", color: "white", rank: "memorial", rules: [],
                 gospelCite: "Jn 1:1-18", gospelTitle: "A reading from the holy Gospel according to John",
                 gospelText: "In the beginning was the Word, and the Word was with God, and the Word was God. The same was in the beginning with God. All things were made by him: and without him was made nothing that was made. In him was life, and the life was the light of men.",
                 source: ""),
        done: ["readings"])
}

/// One timeline for all six: an entry now and at each moment the words change
/// (the parts of the day, the hours of prayer, midnight), for a day ahead.
struct BookTimeline: TimelineProvider {
    func placeholder(in context: Context) -> BookEntry { .sample }

    func getSnapshot(in context: Context, completion: @escaping (BookEntry) -> Void) {
        if context.isPreview { return completion(.sample) }
        let now = Date()
        completion(BookEntry(date: now, day: DayStore.kept(DayStore.iso(now)) ?? BookEntry.sample.day, done: Ticks.done()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<BookEntry>) -> Void) {
        Task {
            let now = Date()
            let cal = Calendar.current
            let tomorrow = cal.date(byAdding: .day, value: 1, to: now) ?? now
            let days = [await DayStore.load(now), await DayStore.load(tomorrow)]
            let entries = ([now] + TimeOfDay.turns(from: now)).map { at -> BookEntry in
                let isToday = cal.isDate(at, inSameDayAs: now)
                return BookEntry(date: at, day: isToday ? days[0] : days[1], done: Ticks.done(DayStore.iso(at)))
            }
            // Nothing could be fetched or found: look again in half an hour.
            let again = days[0] == nil ? now.addingTimeInterval(30 * 60) : (entries.last?.date ?? now.addingTimeInterval(6 * 3600))
            completion(Timeline(entries: entries, policy: .after(again)))
        }
    }
}
