import Foundation

// Run by test-car.mjs: writes what the car would ask the voice for, and its lists, so that
// they can be held against the website's own.

@main struct CarTest {
    static func main() throws {
        let folder = URL(fileURLWithPath: CommandLine.arguments[1]), bible = URL(fileURLWithPath: CommandLine.arguments[2])
        let book = try CarBook.load(folder.appendingPathComponent("prayers.json"))
        func read<T: Decodable>(_ name: String, _ type: T.Type) throws -> T {
            try JSONDecoder().decode(type, from: Data(contentsOf: folder.appendingPathComponent(name)))
        }
        var said: [String: [[String]]] = [:], parts: [String: [String]] = [:]
        func keep(_ prayer: CarPrayer?) {
            guard let prayer else { return }
            said[prayer.id] = prayer.pieces.map { [CarVoice.address($0, voice: "en-US-Studio-Q").absoluteString, String($0.rest)] }
            parts[prayer.id] = [prayer.title] + prayer.parts.map { "\($0.from) \($0.line) [\($0.cover)] \($0.mood)" }
        }
        for id in book.prayers.keys { keep(book.fixed(id)) }
        keep(book.playlist(book.playlist.keys.sorted()))
        for b in book.books {
            let chapters = try JSONDecoder().decode([[String]].self, from: Data(contentsOf: bible.appendingPathComponent(b.slug + ".json")))
            for n in 1...b.chapters { keep(book.chapter(b.slug, n, verses: chapters[n - 1])) }
        }
        var days = CarDays()
        days.masses = try read("masses.json", [String: CarMass].self)
        days.hours = try read("hours.json", [String: CarHour].self)
        for (id, mass) in days.masses { keep(book.mass(id, mass)) }
        for (id, hour) in days.hours {
            keep(book.hour(id, hour))
            if hour.invitatory != nil { keep(book.hour(id + "/invitatory", hour)) }
        }

        // ── The lists, at the moments drawn on the boards ──
        func at(_ iso: String, _ hour: Int, _ minute: Int = 4) -> Date {
            CarDate.calendar.date(bySettingHour: hour, minute: minute, second: 0, of: CarDate.date(iso)!)!
        }
        func text(_ screen: CarScreen?) -> [String] {
            guard let screen else { return ["(none)"] }
            return ["= " + screen.title] + screen.sections.flatMap { s in
                (s.title.map { ["- " + $0] } ?? []) + s.rows.map { "\($0.title) | \($0.detail) | \($0.picture ?? "") | \($0.action)\($0.on ? " *" : "")" }
            } + screen.empty.map { "! " + $0 }
        }
        var lists: [String: [String]] = [:]
        func menu(_ now: Date, _ memory: CarMemory = CarMemory(), days: CarDays = days, done: Set<String> = []) -> CarMenu {
            CarMenu(book: book, memory: memory, days: days, done: done, now: now)
        }
        let morning = at("2027-01-02", 9)
        var memory = CarMemory()
        memory.take(["pw-pos:divine-mercy": "{\"i\":5,\"t\":0}"], acknowledged: [], now: morning.addingTimeInterval(-7200))
        memory.take(["pw-pos:divine-mercy": "{\"i\":5,\"t\":0}", "pw-pos:rosary:Joyful:all": "{\"i\":36,\"t\":2.5}", "ora-rate": "1.25",
                     "pw-bible": "{\"place\":{\"book\":\"john\",\"chapter\":2,\"verse\":4},\"read\":{\"john\":[2]},\"kept\":[]}"], acknowledged: [], now: morning.addingTimeInterval(-600))
        let m = menu(morning, memory)
        var ids = CarMenu.tabs + ["hours", "psalms", "set/Joyful", "set/Glorious"] + (0..<10).map { "group/\($0)" }
        var seen = Set<String>(), longest = 0
        while let id = ids.popLast() {
            guard seen.insert(id).inserted else { continue }
            guard let screen = m.screen(id) else { fatalError("no screen \(id)") }
            lists[id] = text(screen)
            longest = max(longest, screen.sections.reduce(0) { $0 + $1.rows.count })
            for row in screen.sections.flatMap(\.rows) { if case .open(let next) = row.action { ids.append(next) } }
        }
        lists["longest"] = ["\(longest)"]
        lists["today, prayed"] = text(menu(morning, done: ["rosary"]).screen("today"))
        lists["readings, Saturday evening"] = text(menu(at("2027-01-02", 17)).screen("readings"))
        lists["today, Saturday evening"] = text(menu(at("2027-01-02", 17)).screen("today"))
        lists["readings, Sunday"] = text(menu(at("2027-01-03", 9)).screen("readings"))
        lists["readings, Easter Vigil"] = text(menu(at("2027-03-27", 9)).screen("readings"))
        lists["pray, Easter"] = text(menu(at("2027-03-28", 12)).screen("pray"))
        var none = CarDays(); none.noSignal = true
        lists["today, no signal"] = text(menu(morning, days: none).screen("today"))
        lists["readings, no signal"] = text(menu(morning, days: none).screen("readings"))
        lists["readings, loading"] = text(menu(morning, days: CarDays()).screen("readings"))
        lists["hour after midnight"] = CarMenu.wanted(at("2027-01-03", 1))
        let joyful = book.fixed("rosary/Joyful")!
        lists["the parts"] = text(m.parts(of: joyful, at: joyful.part(at: 36)))
        lists["the parts, audiobook"] = text(m.parts(of: book.fixed("audiobook/\(book.audiobook[20])")!, at: 0))
        var left = CarMemory()
        left.take(["pw-pos:hours:2027-01-02/midmorning": "{\"i\":2,\"t\":0}"], acknowledged: [], now: morning)
        lists["stopped, an hour"] = [menu(morning, left).stopped.map { $0.detail } ?? "none"]
        left.take(["pw-pos:readings:2027-01-02": "{\"i\":4,\"t\":0}"], acknowledged: [], now: morning)
        lists["stopped, the readings"] = [menu(morning, left).stopped.map { $0.detail } ?? "none"]
        lists["stopped, two days on"] = [menu(morning.addingTimeInterval(2 * 86400), left).stopped.map { $0.detail } ?? "none"]

        // ── What is remembered ──
        var notes: [String] = []
        func check(_ name: String, _ ok: Bool) { if !ok { notes.append(name) } }
        memory.keep("divine-mercy", .init(piece: 9, seconds: 1.26), now: morning)
        check("a place kept", memory.values["pw-pos:divine-mercy"] == "{\"i\":9,\"t\":1.3}" && memory.place("divine-mercy")?.piece == 9)
        check("the newest place wins", menu(morning, memory).stopped?.detail == "Divine Mercy · First decade")
        memory.take(["pw-pos:divine-mercy": "{\"i\":5,\"t\":0}", "ora-rate": "1.25"], acknowledged: [], now: morning)
        check("the phone's old copy does not undo the car", memory.place("divine-mercy")?.piece == 9)
        memory.take(["pw-pos:divine-mercy": "{\"i\":11,\"t\":0}", "ora-rate": "1.25"], acknowledged: Set(memory.changes.map(\.id)), now: morning)
        check("once taken over, the phone's word counts", memory.place("divine-mercy")?.piece == 11 && memory.changes.isEmpty)
        check("a bare number, as older builds kept it", { var o = CarMemory(); o.take(["pw-pos:divine-mercy": "7"], acknowledged: [], now: morning); return o.place("divine-mercy")?.piece == 7 }())
        memory.faster(book.speeds); memory.faster(book.speeds)
        check("the speed steps round", memory.values["ora-rate"] == "0.75" && memory.changes.count == 1)
        var loud: [String] = []
        for _ in 0..<5 { loud.append("\(memory.music.choice) \(memory.music.loud)"); memory.louder() }
        check("the music steps round", loud == ["matched quiet", "matched medium", "matched fuller", "none quiet", "matched quiet"])
        check("Jerome reads unless another is picked", memory.voice(book) == "en-US-Studio-Q")
        memory.take(["ora-voice": book.everyday], acknowledged: [], now: morning)
        check("the everyday voice only when picked", memory.voice(book) == book.voice)
        memory.take(["ora-voice": book.everyday, "pw-voice-picked": "1"], acknowledged: [], now: morning)
        check("a picked voice reads", memory.voice(book) == book.everyday)
        memory.take(["ora-voice": "gone"], acknowledged: [], now: morning)
        check("a voice no longer offered gives way", memory.voice(book) == book.voice)
        memory.opened("malachi", 3); memory.finished("malachi", 3)
        check("the Bible goes on", memory.bible(book).map { "\($0)" } == "(slug: \"malachi\", chapter: 4)")
        memory.opened("malachi", 4); memory.finished("malachi", 4)
        check("and into the next book", memory.bible(book)?.chapter == 1 && memory.bible(book)?.slug != "malachi")
        let kept = try JSONDecoder().decode(CarMemory.self, from: JSONEncoder().encode(memory))
        check("it is the same after being put away", kept == memory)
        check("a place is found by its key", book.prayer(ofPlace: "rosary:Sorrowful:3", now: morning) == "rosary/Sorrowful/3")
        check("yesterday's readings are not gone on with", book.prayer(ofPlace: "readings:2027-01-01", now: morning) == nil)

        let moods = ["2027-02-10", "2027-03-25", "2027-03-26", "2027-03-28", "2027-05-16", "2027-06-01", "2027-12-25", "2028-04-16"].flatMap { iso in
            book.hours.map { "\(iso) \($0.key) \(CarDate.moodOfHour($0.key, iso))" } + ["\(iso) mass \(CarDate.moodOfMass(iso, rank: "Feast")) \(CarDate.moodOfMass(iso, rank: "Memorial"))"]
        }
        struct Out: Encodable { let said: [String: [[String]]], parts, lists: [String: [String]], wrong, moods: [String] }
        FileHandle.standardOutput.write(try JSONEncoder().encode(Out(said: said, parts: parts, lists: lists, wrong: notes, moods: moods)))
    }
}
