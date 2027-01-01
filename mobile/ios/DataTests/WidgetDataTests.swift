// Run from the repository root with mobile/ios/DataTests/run.sh.
// The dedicated test store never opens the user's real app group.
#if WIDGET_STORE_TEST
import Foundation

@main
enum WidgetDataTests {
    static func date(_ month: Int, _ day: Int) -> Date {
        Calendar(identifier: .gregorian).date(from: DateComponents(year: 2026, month: month, day: day, hour: 12))!
    }

    static func main() async throws {
        validateSchedule()
        defer { try? FileManager.default.removeItem(at: WidgetStore.folder) }
        let now = Date()
        let iso = DayStore.iso(now)
        let tomorrow = DayStore.offset(1, from: now)
        let text = "A reading from the holy Gospel according to John."
        let sample = Day(date: iso, name: "Saint Sylvester I", label: "Christmas season", color: "white",
                         rank: "feria", rules: [], gospelCite: "Jn 1:1-18", gospelTitle: text,
                         gospelText: "In the beginning was the Word.", source: "Public domain")
        let first = await DayStore.load(now)
        precondition(!DayStore.visited && first == nil)
        Ticks.toggle("hours", iso: iso)
        precondition(Ticks.done(iso).isEmpty)
        var next = sample
        next.date = tomorrow
        let initial = try Ticks.sync(iso: iso, done: ["rosary"], ack: [], days: [sample, next])
        precondition(initial.isEmpty && DayStore.visited)
        precondition(Ticks.done(iso) == ["rosary"] && Ticks.done(tomorrow).isEmpty)
        Ticks.toggle("hours", iso: tomorrow)
        Ticks.toggle("not-a-key", iso: iso)
        precondition(Ticks.done(iso) == ["rosary"] && Ticks.done(tomorrow).isEmpty)
        Ticks.toggle("hours", iso: iso)
        let firstRead = try Ticks.sync(iso: iso, done: ["rosary"], ack: [], days: [])
        precondition(firstRead.count == 1 && firstRead[0].key == "hours" && firstRead[0].on)
        let retried = try Ticks.sync(iso: iso, done: ["rosary"], ack: [], days: [])
        precondition(firstRead == retried && Ticks.done(iso) == ["rosary", "hours"])
        Ticks.toggle("hours", iso: iso)
        let secondRead = try Ticks.sync(iso: iso, done: ["rosary", "hours"], ack: [firstRead[0].id], days: [])
        precondition(secondRead.count == 1 && !secondRead[0].on && Ticks.done(iso) == ["rosary"])
        let final = try Ticks.sync(iso: iso, done: ["rosary", "devotion"], ack: [secondRead[0].id], days: [])
        precondition(final.isEmpty && Ticks.done(iso) == ["rosary", "devotion"])
        DispatchQueue.concurrentPerform(iterations: 17) { _ in Ticks.toggle("readings", iso: iso) }
        precondition(Ticks.done(iso) == ["rosary", "devotion", "readings"])
        precondition(WidgetStore.snapshot().pending.count == 1)
        let prior = Ticks.Change(id: UUID().uuidString, iso: DayStore.offset(-1, from: now), key: "hours", on: true)
        try WidgetStore.update { $0.pending.append(prior) }
        let handoff = try Ticks.sync(iso: iso, done: [], ack: [], days: [])
        precondition(handoff.contains(prior) && Ticks.done(iso) == ["readings"])
        let accepted = try Ticks.sync(iso: iso, done: ["readings"], ack: handoff.map(\.id), days: [])
        precondition(accepted.isEmpty && Ticks.done(iso) == ["readings"])
        do {
            _ = try Ticks.sync(iso: iso, done: ["ignored"], ack: [], days: [])
            preconditionFailure("Invalid prayer accepted")
        } catch WidgetStore.Failure.invalid {}
        print("PASS paired app and widget marks, replay, stale acknowledgements, concurrent taps, date and key checks")

        var missingReading = sample
        missingReading.gospelText = ""
        _ = try Ticks.sync(iso: iso, done: [], ack: [], days: [missingReading])
        let saved = await DayStore.load(now)
        precondition(saved == sample)
        var state = WidgetStore.State()
        for delta in -10...3 {
            var day = sample
            day.date = DayStore.offset(delta, from: now)
            state.keep(day)
        }
        state.trim(at: now)
        precondition(state.days.count == 8 && state.days[tomorrow] == next)
        precondition(state.days[DayStore.offset(-6, from: now)] != nil && state.days[DayStore.offset(-7, from: now)] == nil)
        precondition(!DayStore.reginaCaeli(on: date(4, 4)) && DayStore.reginaCaeli(on: date(4, 5)))
        precondition(DayStore.reginaCaeli(on: date(5, 24)) && !DayStore.reginaCaeli(on: date(5, 25)))
        precondition(mysteries(on: date(12, 31)) == "Luminous")
        precondition(sample.shortName == "St. Sylvester I" && sample.underline == "Christmas season")
        var feast = sample
        feast.rank = "solemnity"
        precondition(feast.underline == "Solemnity")
        for (rule, expected) in [("Holy day of obligation", "Holy day · Mass"), ("No meat today", "No meat"), ("Fast, and no meat today.", "Fast · no meat")] {
            feast.rules = [rule]
            precondition(feast.underline == expected)
        }
        let paragraph = String(repeating: "This is an opening sentence. ", count: 24)
        let excerpt = DayStore.opening(paragraph)
        precondition(excerpt.hasSuffix(".") && (280...330).contains(excerpt.count))
        print("PASS first visit, cache fallback, seven days and tomorrow, Easter and Pentecost, rule priority, excerpt")

        let day = date(12, 31)
        precondition(DayStore.publicDate("2026-12-31", now: day) == day)
        precondition(DayStore.publicDate("2027-01-01", now: day) != nil)
        precondition(DayStore.publicDate("2027-01-02", now: day) == nil)
        precondition(DayStore.publicDate("2026-12-31&id=1", now: day) == nil)
        precondition(DayStore.Endpoint(rawValue: "/api/tts") == nil)
        precondition(DayStore.Endpoint(rawValue: "https://example.com/api/today") == nil)
        let request = MissalRequest.request(.today, date: day)
        precondition(request.url?.absoluteString == "https://ora-app-theta.vercel.app/api/today?date=2026-12-31")
        precondition(request.httpMethod == "GET" && !request.httpShouldHandleCookies && request.httpBody == nil)
        precondition(Set((request.allHTTPHeaderFields ?? [:]).keys.map { $0.lowercased() }) == ["user-agent", "accept"])
        let today = Data(#"{"date":"2026-12-31","liturgical":{"name":"Saint Sylvester I","label":"Christmas season","color":"white","rank":"feria"},"rules":[]}"#.utf8)
        let wrong = Data(#"{"date":"2026-12-30","gospel":{"intro":"Another day","body":"Wrong day","cite":"Jn 1"}}"#.utf8)
        let isolated = try DayStore.decode(date: day, today: today, readings: wrong)
        precondition(isolated.gospelText.isEmpty && isolated.name == sample.name)
        do {
            _ = try DayStore.decode(date: date(12, 30), today: today, readings: nil)
            preconditionFailure("Wrong day accepted")
        } catch WidgetStore.Failure.invalid {}
        print("PASS public GET shape, mismatched response dates withheld")

        if CommandLine.arguments.contains("--public") {
            async let liveToday = MissalRequest.get(.today, date: day)
            async let liveReadings = MissalRequest.get(.readings, date: day)
            let live = try await DayStore.decode(date: day, today: liveToday, readings: liveReadings)
            precondition(live.name == sample.name && live.gospelTitle == text && live.gospelCite == "Jn 1:1-18")
            precondition(live.gospelText.hasSuffix(".") && !live.source.isEmpty)
            print("PASS public Dec 31 response, \(live.gospelText.count)-character excerpt and translation credit")
        }
    }
}
#endif
