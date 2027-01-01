#if WIDGET_STORE_TEST
import Foundation

func validateSchedule() {
    let cal = Calendar.current
    let start = cal.startOfDay(for: WidgetDataTests.date(12, 31))
    func at(_ hour: Int, _ minute: Int = 0) -> Date {
        cal.date(bySettingHour: hour, minute: minute, second: 0, of: start)!
    }

    let windows: [(Range<Int>, TimeOfDay, String)] = [
        (0..<4, .night, "night"), (4..<11, .morning, "morning"),
        (11..<14, .noon, "angelus"), (14..<17, .three, "mercy"),
        (17..<20, .evening, "evening"), (20..<24, .night, "night")
    ]
    for (range, expected, key) in windows {
        for hour in range {
            for minute in [0, 59] {
                let entry = BookEntry(date: at(hour, minute), day: nil, done: [], visited: true)
                precondition(entry.time == expected)
                precondition(!entry.regina)
                precondition(Config.link(entry.time.destination(regina: entry.regina)).absoluteString ==
                             "prayerwarrior://prayer/" + key)
            }
        }
    }
    for day in [WidgetDataTests.date(4, 5), WidgetDataTests.date(5, 24)] {
        let entry = BookEntry(date: day, day: nil, done: [], visited: true)
        precondition(entry.regina && entry.time.destination(regina: entry.regina) == .regina)
    }
    precondition(BookEntry.sample.displayName == "Saint Sylvester\u{00A0}I")
    precondition(BookEntry(date: at(12), day: nil, done: []).visited == false)
    precondition(BookEntry(date: at(12), day: nil, done: []).dateLine == "Thu · Dec 31")
    for key in [Config.Destination.today, .readings, .listen, .regina] {
        precondition(Config.link(key).absoluteString == "prayerwarrior://prayer/" + key.rawValue)
    }

    for (hour, expected) in [(7, TimeOfDay.morning), (12, .noon), (15, .three), (18, .evening), (21, .night)] {
        let before = TimeOfDay.next(after: at(hour - 1, 59))
        let during = TimeOfDay.next(after: at(hour, 59))
        let after = TimeOfDay.next(after: at(hour + 1))
        precondition(before.time == expected && !before.now)
        precondition(during.time == expected && during.now)
        precondition(after.time != expected && !after.now)
    }
    precondition(TimeOfDay.next(after: at(23)).time == .morning)
    for (hour, label) in [(4, "Night Prayer"), (5, "Morning Prayer"), (8, "Mid-Morning"),
                          (11, "Midday Prayer"), (14, "Mid-Afternoon"), (17, "Evening Prayer"), (21, "Night Prayer")] {
        precondition(TimeOfDay.office(at: at(hour)) == label)
    }
    let transitions = Set([0, 4, 5, 7, 8, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22])
    // Cover midnight, New Year, and both daylight-saving changes in Denver.
    for day in [start, WidgetDataTests.date(3, 7), WidgetDataTests.date(10, 31)] {
        let from = cal.date(bySettingHour: 23, minute: 45, second: 0, of: day)!
        let turns = TimeOfDay.turns(from: from)
        precondition(turns.count == transitions.count && turns == turns.sorted())
        precondition(Set(turns.map { cal.component(.hour, from: $0) }) == transitions)
        precondition(turns.allSatisfy { DayStore.iso($0) == DayStore.offset(1, from: from) })
    }
    print("PASS all 24 local hours, Lock Screen times, in-app links, Easter noon, midnight and DST transitions")
}
#endif
