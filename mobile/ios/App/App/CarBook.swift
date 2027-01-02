import Foundation

// The car's prayers, its lists and what the phone remembers, with no screens and no sound,
// so that all of it can be tried without an iPhone (mobile/scripts/test-car.sh). The
// prayers come from public/car/prayers.json, which scripts/car.mjs writes from the
// website's own code. The day's readings and hours come from the server, and are cut
// into pieces here exactly as src/lib/narration.ts cuts them: the server turns away words
// it does not know.

// MARK: - The file

struct CarBook: Decodable {
    struct Words: Decodable {
        let t: String
        /// The voice is given other words than the page shows (src/lib/spoken.ts).
        let s: Bool
    }
    struct Part: Decodable { let name, detail, cover: String; let from: Int }
    struct Fixed: Decodable {
        let title, cover, mood, mark: String
        let place: String?
        let parts: [Part]
        /// The number of its words in `texts`, and the seconds of quiet after them.
        let pieces: [[Double]]
    }
    struct Book: Decodable {
        let slug, name, label, title, cover, mood: String
        /// For each chapter, the last verse of every paragraph; negative as `s` above.
        let ends: [[Int]]
        var chapters: Int { ends.count }
    }
    struct Hour: Decodable { let name, key, en, time, cover: String }
    struct Song: Decodable { let title: String; let text: Int; let mood: String; let cover: String }
    struct Loudness: Decodable { let key: String; let gain: Float }

    let texts: [Words]
    let prayers: [String: Fixed]
    let books: [Book]
    let playlist: [String: Song]
    let audiobook: [String]
    let hours: [Hour]
    let week: [String]
    let partRest: Double
    let speeds: [Double]
    let voices: [String: String]
    let voice: String
    let everyday: String
    let loudness: [Loudness]
    /// "1 Jn" as the lectionary has it, and "1 John" as the car says it.
    let short: [String: String]

    static func load(_ file: URL) throws -> CarBook {
        try JSONDecoder().decode(CarBook.self, from: Data(contentsOf: file))
    }

    func book(_ slug: String) -> Book? { books.first { $0.slug == slug } }
    func hour(_ key: String) -> Hour? { hours.first { $0.key == key } }
}

// MARK: - A prayer ready to be read

struct CarPiece: Equatable {
    var text: String
    var rest: Double
    var changed: Bool
}

struct CarPrayer: Equatable {
    struct Part: Equatable {
        var name: String
        var detail: String
        var cover: String
        var from: Int
        var mood: String
        /// "Second decade · The Visitation"
        var line: String {
            if name.isEmpty || detail.hasPrefix(name + " ") { return detail }
            return detail.isEmpty ? name : "\(name) · \(detail)"
        }
    }
    var id: String
    var title: String
    var parts: [Part]
    var pieces: [CarPiece]
    /// Which of the day's four marks it earns; none for the Bible.
    var mark: String?
    /// Where the phone keeps the place: the key the web page uses, without "pw-pos:".
    var place: String?
    /// The chapter before and after, for the Bible and the audiobook.
    var before: String?
    var after: String?

    func part(at piece: Int) -> Int { parts.lastIndex { $0.from <= piece } ?? 0 }
    func pieces(of part: Int) -> Range<Int> {
        let end = part + 1 < parts.count ? parts[part + 1].from : pieces.count
        return parts[part].from..<max(parts[part].from, end)
    }
}

/// About how long a piece takes to say, until its sound has come and the phone knows.
func carSeconds(_ text: String) -> Double { max(0.8, Double(text.utf16.count) / 14) }

// MARK: - The day, from the server

struct CarMass: Decodable {
    struct Answer: Decodable { let say: String?; let reply: String? }
    struct Reading: Decodable {
        let cite, title, body: String
        let paras: [String]?
        let greeting: Answer?
        let intro, introReply, refrain: String?
        let acclamation: Answer?
    }
    struct Step: Decodable { let id, tab, section: String; let reading: Reading }
    struct Day: Decodable { let name: String; let rank: String? }

    let date: String
    let first, psalm, gospel: Reading
    let second: Reading?
    let parts: [Step]?
    let liturgical: Day?

    var steps: [Step] {
        if let parts, !parts.isEmpty { return parts }
        return [("first", "First Reading", first as Reading?), ("psalm", "Psalm", psalm), ("second", "Second Reading", second), ("gospel", "Gospel", gospel)]
            .compactMap { id, name, reading in reading.map { Step(id: id, tab: name, section: id, reading: $0) } }
    }

    /// As readingPieces in src/lib/narration.ts.
    static func pieces(_ section: String, _ r: Reading) -> [CarPiece] {
        let psalm = section == "psalm"
        let join = { (words: [String?]) in words.compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " ") }
        let open = join(["\(r.title).", r.greeting?.say, r.greeting?.reply, r.intro, r.introReply, psalm ? r.refrain : nil])
        let close = join([psalm ? r.refrain : nil, r.acclamation?.say, r.acclamation?.reply])
        let paras = r.paras.flatMap { $0.isEmpty ? nil : $0 } ?? [r.body]
        var all = [CarPiece(text: open, rest: 1.1, changed: CarVoice.changes(open))]
        for (i, text) in paras.enumerated() {
            all.append(CarPiece(text: text, rest: i < paras.count - 1 ? 1.4 : 1.1, changed: CarVoice.changes(text)))
        }
        if !close.isEmpty { all.append(CarPiece(text: close, rest: 0, changed: CarVoice.changes(close))) }
        all[all.count - 1].rest = 2.6
        return all
    }
}

struct CarHour: Decodable {
    struct Block: Decodable { let text: String; let silent: Bool? }
    struct Part: Decodable {
        let label: String
        let ref: String?
        let blocks: [Block]
        /// As hourPartSpeech in src/lib/narration.ts.
        var speech: String { blocks.filter { $0.silent != true }.map(\.text).joined(separator: " ") }
    }
    let date, hour: String
    let parts: [Part]
    let invitatory: [Part]?
}

/// What has come from the server, by its address ("mass/2027-01-02", "hour/2027-01-02/night").
struct CarDays {
    var masses: [String: CarMass] = [:]
    var hours: [String: CarHour] = [:]
    var noSignal = false
}

// MARK: - The voice's address

enum CarVoice {
    static let origin = "https://ora-app-theta.vercel.app"

    // The rules of src/lib/spoken.ts: old spellings the voice is given another word for.
    private static let rules: [NSRegularExpression] = [
        "\\bo[’']er(?=[a-z]*\\b)",
        "\\b(fore)?shew(?=(?:s|n|ed|est|edst|eth|ing|ings|er|bread)?\\b)",
        "\\b(?!(?:he|she|we|you|they|it|who|that|there|how|what|where)[’'])([a-z]{2,})[’']d\\b",
        "(^|[\\s(“—])[’‘](?=t(?:is|was|were|will)\\b)",
        "[æÆœ]",
    ].map { try! NSRegularExpression(pattern: $0, options: .caseInsensitive) }

    /// True when the voice says other words than are on the page; the address then says so too.
    static func changes(_ text: String) -> Bool {
        let all = NSRange(location: 0, length: text.utf16.count)
        return rules.contains { $0.firstMatch(in: text, range: all) != nil }
    }

    /// The same address the web page asks (ttsUrl in PrayerPlayer.tsx), so a clip made for one is there for the other.
    static func address(_ piece: CarPiece, voice: String) -> URL {
        let words = "text=\(form(piece.text))&rate=1&voice=\(form(voice))" + (piece.changed ? "&said=2" : "")
        return URL(string: "\(origin)/api/tts?\(words)")!
    }

    /// As a web form writes it: a space is +, and all but these letters are %XX.
    static func form(_ text: String) -> String {
        var out = ""
        for byte in text.utf8 {
            switch byte {
            case 0x20: out += "+"
            case 0x30...0x39, 0x41...0x5A, 0x61...0x7A, 0x2A, 0x2D, 0x2E, 0x5F: out.unicodeScalars.append(Unicode.Scalar(byte))
            default: out += String(format: "%%%02X", byte)
            }
        }
        return out
    }
}

// MARK: - The day of the Church, as far as the music needs it

enum CarDate {
    static var calendar: Calendar { Calendar(identifier: .gregorian) }

    static func iso(_ date: Date) -> String {
        let p = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", p.year!, p.month!, p.day!)
    }
    static func date(_ iso: String) -> Date? {
        let n = iso.split(separator: "-").compactMap { Int($0) }
        return n.count == 3 ? calendar.date(from: DateComponents(year: n[0], month: n[1], day: n[2], hour: 12)) : nil
    }
    static func add(_ days: Int, to date: Date) -> Date { calendar.date(byAdding: .day, value: days, to: date) ?? date }

    /// Days from Easter Sunday: -46 is Ash Wednesday, 49 is Pentecost.
    static func fromEaster(_ date: Date) -> Int {
        let y = calendar.component(.year, from: date)
        let a = y % 19, b = y / 100, c = y % 100, d = b / 4, e = b % 4
        let g = (b - (b + 8) / 25 + 1) / 3, h = (19 * a + b - d - g + 15) % 30
        let l = (32 + 2 * e + 2 * (c / 4) - h - c % 4) % 7, m = (a + 11 * h + 22 * l) / 451
        let n = h + l - 7 * m + 114
        let easter = calendar.date(from: DateComponents(year: y, month: n / 31, day: n % 31 + 1))!
        return calendar.dateComponents([.day], from: easter, to: calendar.startOfDay(for: date)).day!
    }
    static func reginaCaeli(_ date: Date) -> Bool { (0...49).contains(fromEaster(date)) }

    static func long(_ date: Date) -> String {
        let f = DateFormatter()
        f.calendar = calendar
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "EEEE, MMMM d"
        return f.string(from: date)
    }

    // As moodOfMass and moodOfHour in src/lib/moods.ts.
    static func moodOfMass(_ iso: String, rank: String?) -> String {
        guard let day = date(iso) else { return "hopeful" }
        if (-46 ... -1).contains(fromEaster(day)) { return "solemn" }
        let rank = (rank ?? "").lowercased()
        let great = rank.contains("solemnity") || rank.hasPrefix("feast") || rank.contains("sunday")
        return great || calendar.component(.weekday, from: day) == 1 ? "majestic" : "hopeful"
    }
    static func moodOfHour(_ key: String, _ iso: String) -> String {
        let n = date(iso).map(fromEaster) ?? 0
        if (-3 ... -1).contains(n) { return "solemn" }
        if key == "night" { return "peaceful" }
        if (-46 ... -4).contains(n) { return "solemn" }
        return key == "morning" ? "hopeful" : key == "evening" ? "majestic" : "peaceful"
    }
}

// MARK: - What the phone remembers

/// A copy of what the web pages keep on the phone, since the car can start without them.
/// What is changed in the car waits in `changes` until a page has taken it over.
struct CarMemory: Codable, Equatable {
    struct Change: Codable, Equatable { let id, key: String; let value: String? }

    /// As in the page's own storage: "pw-pos:mercy", "ora-rate", "pw-music"…
    var values: [String: String] = [:]
    /// When each place was last seen to move, to know which prayer was left last.
    var moved: [String: Date] = [:]
    var changes: [Change] = []

    static let places = "pw-pos:"
    static let keys: Set<String> = ["ora-rosary", "ora-rate", "ora-voice", "pw-voice-picked", "pw-music", "ora-playlist", "pw-bible"]
    static func known(_ key: String) -> Bool { keys.contains(key) || key.hasPrefix(places) }

    /// The pages' whole memory. What the car changed and they have not taken over yet stands.
    mutating func take(_ fresh: [String: String], acknowledged: Set<String>, now: Date) {
        changes.removeAll { acknowledged.contains($0.id) }
        let waiting = Set(changes.map { $0.key.hasPrefix("bible:") ? "pw-bible" : $0.key })
        var next = fresh.filter { Self.known($0.key) && !waiting.contains($0.key) }
        for key in waiting { next[key] = values[key] }
        for (key, value) in next where key.hasPrefix(Self.places) && values[key] != value { moved[key] = now }
        moved = moved.filter { next[$0.key] != nil }
        values = next
    }

    private mutating func tell(_ key: String, _ value: String?) {
        // Only the last word on a thing is kept, but every chapter read and every minute counts.
        if key != "bible:read" && key != "listened" { changes.removeAll { $0.key == key } }
        changes.append(Change(id: UUID().uuidString, key: key, value: value))
        if changes.count > 400 { changes.removeFirst(changes.count - 400) }
    }
    private mutating func set(_ key: String, _ value: String?) { values[key] = value; tell(key, value) }

    // ── Places ──
    struct Place: Equatable { var piece: Int; var seconds: Double }
    private static func object(_ text: String?) -> [String: Any]? {
        text.flatMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) as? [String: Any] }
    }
    func place(_ key: String) -> Place? {
        guard let raw = values[Self.places + key] else { return nil }
        if let bare = Int(raw) { return Place(piece: max(0, bare), seconds: 0) } // as older builds wrote it
        guard let kept = Self.object(raw), let i = (kept["i"] as? NSNumber)?.intValue, i >= 0 else { return nil }
        return Place(piece: i, seconds: max(0, (kept["t"] as? NSNumber)?.doubleValue ?? 0))
    }
    mutating func keep(_ key: String, _ place: Place?, now: Date) {
        let value = place.map { "{\"i\":\($0.piece),\"t\":\((max(0, $0.seconds) * 10).rounded() / 10)}" }
        set(Self.places + key, value)
        moved[Self.places + key] = value == nil ? nil : now
    }

    // ── The Rosary ──
    mutating func beganRosary(_ id: String, now: Date) {
        let at = id.split(separator: "/")
        guard at.count > 1 else { return }
        let only = at.count > 2 ? String(at[2]) : "null"
        set("ora-rosary", "{\"set\":\"\(at[1])\",\"only\":\(only),\"at\":\(Int(now.timeIntervalSince1970 * 1000))}")
    }

    // ── Speed, voice, music ──
    var speed: Double {
        let kept = Double(values["ora-rate"] ?? "") ?? 1
        return (0.5...2).contains(kept) ? kept : 1
    }
    mutating func faster(_ speeds: [Double]) {
        let next = speeds.first { $0 > speed + 0.001 } ?? speeds.first ?? 1
        set("ora-rate", next == next.rounded() ? String(Int(next)) : String(next))
    }
    /// A voice that is no longer offered gives way, as in VoiceProvider.tsx.
    func voice(_ book: CarBook) -> String {
        guard let kept = values["ora-voice"], book.voices[kept] != nil else { return book.voice }
        return kept == book.everyday && values["pw-voice-picked"] == nil ? book.voice : kept
    }
    static let moods = ["hopeful", "peaceful", "majestic", "solemn", "contrite"]
    var music: (choice: String, loud: String) {
        let kept = Self.object(values["pw-music"])
        let choice = kept?["choice"] as? String ?? "", loud = kept?["loud"] as? String ?? ""
        return (choice == "none" || Self.moods.contains(choice) ? choice : "matched", ["quiet", "medium", "fuller"].contains(loud) ? loud : "quiet")
    }
    /// None, quiet, medium, fuller, and none again.
    mutating func louder() {
        let (choice, loud) = music
        let next: (String, String)
        if choice == "none" { next = ("matched", "quiet") }
        else if loud == "quiet" { next = (choice, "medium") }
        else if loud == "medium" { next = (choice, "fuller") }
        else { next = ("none", "quiet") }
        set("pw-music", "{\"choice\":\"\(next.0)\",\"loud\":\"\(next.1)\"}")
    }

    var playlist: [String] {
        (values["ora-playlist"].flatMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) as? [String] }) ?? []
    }

    mutating func listened(_ seconds: Int, on iso: String) {
        if seconds > 0 { tell("listened", "\(iso) \(seconds)") }
    }

    // ── The Bible ──
    private func read(_ bible: [String: Any], _ slug: String) -> [Int] { (bible["read"] as? [String: [Int]])?[slug] ?? [] }
    private mutating func changeBible(_ change: (inout [String: Any]) -> Void) {
        var bible = Self.object(values["pw-bible"]) ?? [:]
        change(&bible)
        values["pw-bible"] = (try? JSONSerialization.data(withJSONObject: bible)).map { String(decoding: $0, as: UTF8.self) }
    }
    mutating func opened(_ slug: String, _ chapter: Int) {
        changeBible { $0["place"] = ["book": slug, "chapter": chapter, "verse": 1] as [String: Any] }
        tell("bible:place", "\(slug) \(chapter)")
    }
    mutating func finished(_ slug: String, _ chapter: Int) {
        changeBible { bible in
            var all = bible["read"] as? [String: [Int]] ?? [:]
            all[slug] = Array(Set(all[slug] ?? []).union([chapter])).sorted()
            bible["read"] = all
        }
        tell("bible:read", "\(slug) \(chapter)")
    }
    /// What "Carry on" opens, as carryOn in src/lib/biblePlace.ts: the chapter left, or the next once it is read.
    func bible(_ book: CarBook) -> (slug: String, chapter: Int)? {
        guard let bible = Self.object(values["pw-bible"]), let place = bible["place"] as? [String: Any],
              let slug = place["book"] as? String, let chapter = (place["chapter"] as? NSNumber)?.intValue,
              let n = book.books.firstIndex(where: { $0.slug == slug }), (1...book.books[n].chapters).contains(chapter) else { return nil }
        if !read(bible, slug).contains(chapter) { return (slug, chapter) }
        if chapter < book.books[n].chapters { return (slug, chapter + 1) }
        return n + 1 < book.books.count ? (book.books[n + 1].slug, 1) : (slug, chapter)
    }
}

// MARK: - Finding a prayer by its name

/// "rosary/Joyful", "rosary/Joyful/2", "mercy", "playlist", "audiobook/chapter-1",
/// "hour/2027-01-02/night", "mass/2027-01-03", "mass/2027-01-03/vigil", and one reading of
/// it "mass/2027-01-03//gospel", "bible/john/3".
extension CarBook {
    func fixed(_ id: String) -> CarPrayer? {
        guard let p = prayers[id] else { return nil }
        var prayer = CarPrayer(
            id: id, title: p.title,
            parts: p.parts.map { .init(name: $0.name, detail: $0.detail, cover: $0.cover, from: $0.from, mood: p.mood) },
            pieces: p.pieces.map { piece(Int($0[0]), rest: $0[1]) }, mark: p.mark, place: p.place)
        if id.hasPrefix("audiobook/"), let n = audiobook.firstIndex(of: String(id.dropFirst(10))) {
            prayer.before = n > 0 ? "audiobook/" + audiobook[n - 1] : nil
            prayer.after = n + 1 < audiobook.count ? "audiobook/" + audiobook[n + 1] : nil
        }
        return prayer
    }
    private func piece(_ n: Int, rest: Double) -> CarPiece { CarPiece(text: texts[n].t, rest: rest, changed: texts[n].s) }

    /// The reader's own order of prayers; nil when it has none.
    func playlist(_ ids: [String]) -> CarPrayer? {
        let songs = ids.compactMap { playlist[$0] }
        guard !songs.isEmpty else { return nil }
        return CarPrayer(
            id: "playlist", title: "My playlist",
            parts: songs.enumerated().map { .init(name: $1.title, detail: "", cover: $1.cover, from: $0, mood: $1.mood) },
            pieces: songs.map { piece($0.text, rest: 0.5) }, mark: "devotion")
    }

    /// A chapter from its verses, divided where src/lib/bibleText.ts divides it.
    func chapter(_ slug: String, _ chapter: Int, verses: [String]) -> CarPrayer? {
        guard let n = books.firstIndex(where: { $0.slug == slug }), books[n].ends.indices.contains(chapter - 1) else { return nil }
        let b = books[n], name = b.name == "Psalm" ? "Psalm \(chapter)" : "Chapter \(chapter)"
        var from = 0
        var pieces = [CarPiece(text: "\(b.title). \(name).", rest: 1.1, changed: false)]
        for end in b.ends[chapter - 1] {
            guard abs(end) > from, abs(end) <= verses.count else { return nil } // another text than it was divided for
            pieces.append(CarPiece(text: verses[from..<abs(end)].joined(separator: " "), rest: 1.4, changed: end < 0))
            from = abs(end)
        }
        func id(_ n: Int, _ c: Int) -> String { "bible/\(books[n].slug)/\(c)" }
        return CarPrayer(
            id: id(n, chapter), title: b.label, parts: [.init(name: name, detail: "", cover: b.cover, from: 0, mood: b.mood)], pieces: pieces,
            before: chapter > 1 ? id(n, chapter - 1) : n > 0 ? id(n - 1, books[n - 1].chapters) : nil,
            after: chapter < b.chapters ? id(n, chapter + 1) : n + 1 < books.count ? id(n + 1, 1) : nil)
    }

    func mass(_ id: String, _ mass: CarMass) -> CarPrayer? {
        let at = id.components(separatedBy: "/"), only = at.count > 3 ? at[3] : nil
        let mood = CarDate.moodOfMass(at[1], rank: mass.liturgical?.rank)
        var parts: [CarPrayer.Part] = [], pieces: [CarPiece] = []
        for step in mass.steps where only == nil || step.id == only {
            let kind = step.id.components(separatedBy: "-")[0]
            parts.append(.init(name: name(step), detail: cite(step), cover: kind, from: pieces.count, mood: mood))
            pieces += CarMass.pieces(step.section, step.reading)
        }
        guard !parts.isEmpty else { return nil }
        return CarPrayer(id: id, title: "Mass readings", parts: parts, pieces: pieces, mark: only == nil ? "readings" : nil, place: only == nil ? "readings:\(at[1])" : nil)
    }
    func name(_ step: CarMass.Step) -> String { step.tab }

    /// "1 John 2:22–28"; a psalm by its number alone.
    func cite(_ step: CarMass.Step) -> String {
        let cite = step.reading.cite
        guard !cite.isEmpty else { return cite }
        // The book's name ends where the first chapter number follows a space.
        guard let gap = cite.range(of: " [0-9]", options: .regularExpression, range: cite.index(after: cite.startIndex)..<cite.endIndex) else { return cite }
        let book = String(cite[..<gap.lowerBound]), rest = cite[cite.index(after: gap.lowerBound)...]
        let place = (short[book] ?? book) + " " + rest
        return (step.section == "psalm" ? String(place.split(separator: ":")[0]) : place).replacingOccurrences(of: "-", with: "–")
    }

    func hour(_ id: String, _ hour: CarHour) -> CarPrayer? {
        let at = id.components(separatedBy: "/")
        guard at.count > 2, let h = self.hour(at[2]) else { return nil }
        // The Invitatory takes the place of the usual opening.
        let first = at.count > 3 ? hour.invitatory : nil
        let all = first.map { $0 + hour.parts.dropFirst() } ?? hour.parts
        let mood = CarDate.moodOfHour(h.key, at[1])
        return CarPrayer(
            id: id, title: h.name,
            // The Glory Be belongs to the psalm before it, so that Next goes to the next psalm.
            parts: all.enumerated().filter { $0.offset == 0 || $0.element.label != "Glory Be" }.map {
                .init(name: $0.element.label, detail: ($0.element.ref ?? "").replacingOccurrences(of: "-", with: "–"), cover: h.cover, from: $0.offset, mood: mood)
            },
            pieces: all.map { let text = $0.speech; return CarPiece(text: text, rest: partRest, changed: CarVoice.changes(text)) },
            mark: "hours", place: "hours:\(at[1])/\(h.key)\(first == nil ? "" : "/invitatory")")
    }

    /// The prayer a kept place belongs to, if it can still be gone on with today.
    func prayer(ofPlace key: String, now: Date) -> String? {
        if let id = prayers.first(where: { $0.value.place == key })?.key { return id }
        let at = key.components(separatedBy: ":")
        guard at.count == 2 else { return nil }
        if at[0] == "readings" {
            let m = CarMenu.masses(now)
            return m.first { $0.components(separatedBy: "/")[1] == at[1] }
        }
        let parts = at[1].components(separatedBy: "/")
        guard at[0] == "hours", parts.count > 1, parts[0] == CarMenu.dayOf(parts[1], now) else { return nil }
        return "hour/" + at[1]
    }
}

// MARK: - The lists

struct CarRow: Equatable {
    /// A prayer begins at its start, except where the row says that it goes on.
    enum Action: Equatable { case play(String), resume(String), open(String), none }
    var title: String
    var detail = ""
    var picture: String?
    var action: Action
    /// The part being heard, in the list of parts.
    var on = false
}
struct CarSection: Equatable { var title: String?; var rows: [CarRow] }
struct CarScreen: Equatable {
    var title: String
    var sections: [CarSection] = []
    /// Shown by the car when there is nothing to list.
    var empty: [String] = []
}

/// Every list of design/boards/CarPlay.html, for a moment of the day. None is longer than
/// twelve rows, the fewest a car may show.
struct CarMenu {
    let book: CarBook
    let memory: CarMemory
    let days: CarDays
    /// The marks of the day already earned.
    let done: Set<String>
    let now: Date

    static let tabs = ["today", "pray", "readings", "bible"]
    private static let nth = ["First", "Second", "Third", "Fourth", "Fifth"]

    // ── The day ──
    private static func clock(_ now: Date) -> Int { CarDate.calendar.component(.hour, from: now) }
    /// As currentHourName in src/data/content.ts.
    static func hourNow(_ now: Date) -> String {
        switch clock(now) {
        case 5..<8: return "morning"
        case 8..<11: return "midmorning"
        case 11..<14: return "midday"
        case 14..<17: return "midafternoon"
        case 17..<21: return "evening"
        default: return "night"
        }
    }
    /// Night Prayer said after midnight still belongs to the day that has just ended.
    static func dayOf(_ hour: String, _ now: Date) -> String { CarDate.iso(hour == "night" && clock(now) < 4 ? CarDate.add(-1, to: now) : now) }
    /// The Masses to offer, the next first: on a Saturday afternoon, Sunday's comes before the day's own.
    static func masses(_ now: Date) -> [String] {
        let today = "mass/" + CarDate.iso(now)
        let evening = CarDate.calendar.component(.weekday, from: now) == 7 && clock(now) >= 15
        return evening ? ["mass/\(CarDate.iso(CarDate.add(1, to: now)))/vigil", today] : [today]
    }
    /// What the lists want from the server, the soonest needed first.
    static func wanted(_ now: Date) -> [String] { ["hour/\(dayOf(hourNow(now), now))/\(hourNow(now))"] + masses(now) }

    private var set: String { book.week[CarDate.calendar.component(.weekday, from: now) - 1] }

    // ── The screens ──
    func screen(_ id: String) -> CarScreen? {
        let at = id.components(separatedBy: "/")
        switch at[0] {
        case "today": return today
        case "pray": return pray
        case "readings": return readings
        case "bible": return bible
        case "set" where at.count > 1: return rosary(at[1])
        case "hours": return hours
        case "group": return at.count > 1 ? Int(at[1]).flatMap(group) : nil
        case "psalms": return CarScreen(title: "Psalms", sections: [.init(title: nil, rows: [(1, 50), (51, 100), (101, 150)].map {
            CarRow(title: "Psalms \($0.0)–\($0.1)", action: .open("book/psalms/\($0.0)/\($0.1)"))
        })])
        case "book" where at.count > 1: return chapters(at[1], at.count > 3 ? (Int(at[2]) ?? 1, Int(at[3]) ?? 1) : nil)
        default: return nil
        }
    }

    /// The prayer left last, unless it was the Bible, which keeps its own place.
    var stopped: CarRow? {
        let day: TimeInterval = 24 * 60 * 60
        let left = memory.moved.filter { now.timeIntervalSince($0.value) < day }.sorted { ($0.value, $1.key) > ($1.value, $0.key) }
        for (key, _) in left {
            let key = String(key.dropFirst(CarMemory.places.count))
            guard let place = memory.place(key), place.piece > 0, let id = book.prayer(ofPlace: key, now: now) else { continue }
            if id.hasPrefix("hour/") {
                guard let h = book.hour(id.components(separatedBy: "/")[2]) else { continue }
                let part = days.hours[CarMenu.source(id)].flatMap { book.hour(id, $0) }.map { $0.parts[$0.part(at: place.piece)].name }
                return CarRow(title: "Carry on", detail: [h.name, part].compactMap { $0 }.joined(separator: " · "), picture: row(h), action: .resume(id))
            }
            if id.hasPrefix("mass/") {
                let part = days.masses[id].flatMap { book.mass(id, $0) }.map { $0.parts[$0.part(at: place.piece)].name }
                return CarRow(title: "Carry on", detail: ["Mass readings", part].compactMap { $0 }.joined(separator: " · "), picture: "chalice", action: .resume(id))
            }
            guard let prayer = book.fixed(id), place.piece < prayer.pieces.count else { continue }
            let part = prayer.parts[prayer.part(at: place.piece)].name
            let first = id.components(separatedBy: "/")[0]
            return CarRow(title: "Carry on", detail: part.isEmpty ? prayer.title : "\(prayer.title) · \(part)", picture: CarMenu.pictures[first] ?? "rosary", action: .resume(id))
        }
        return nil
    }
    private static let pictures = ["rosary": "rosary", "mercy": "mercy", "holyface": "holyface", "protection": "shepherd", "audiobook": "alphonsus"]
    private func row(_ h: CarBook.Hour) -> String { h.key == "night" ? "compline" : "lectern" }

    /// The address on the server of what a prayer is made from: one hour serves with and without its Invitatory.
    static func source(_ id: String) -> String {
        let at = id.components(separatedBy: "/")
        if at[0] == "hour" { return at.prefix(3).joined(separator: "/") }
        return at[0] == "mass" ? at.prefix(at.count > 2 && !at[2].isEmpty ? 3 : 2).joined(separator: "/") : id
    }
    private func missing(_ id: String) -> Bool {
        days.noSignal && days.hours[CarMenu.source(id)] == nil && days.masses[CarMenu.source(id)] == nil
    }

    private var today: CarScreen {
        let key = CarMenu.hourNow(now), id = "hour/\(CarMenu.dayOf(key, now))/\(key)", mass = CarMenu.masses(now)[0]
        let h = book.hour(key)!
        let signal = "Needs a signal"
        let rows = [
            CarRow(title: h.name, detail: missing(id) ? signal : "\(h.en) · now", picture: row(h), action: missing(id) ? .none : .play(id)),
            CarRow(title: "The Rosary", detail: done.contains("rosary") ? "Prayed today" : "\(set) Mysteries", picture: "rosary", action: .play("rosary/\(set)")),
            CarRow(title: "Mass readings", detail: missing(mass) ? signal : days.masses[mass].map(cites) ?? "The Mass of the day", picture: "chalice", action: missing(mass) ? .none : .play(mass)),
        ]
        return CarScreen(title: "Today", sections: (stopped.map { [CarSection(title: "You stopped here", rows: [$0])] } ?? []) + [.init(title: CarDate.long(now), rows: rows)])
    }
    /// "1 Jn 2 · Ps 98 · Jn 1"
    private func cites(_ mass: CarMass) -> String {
        [mass.first, mass.psalm, mass.second, mass.gospel].compactMap { $0.map { String($0.cite.split(separator: ":")[0]) } }.joined(separator: " · ")
    }

    private var pray: CarScreen {
        let hour = book.hour(CarMenu.hourNow(now))!
        let noon = CarDate.reginaCaeli(now)
            ? CarRow(title: "The Regina Caeli", detail: "Noon, in place of the Angelus", picture: "queen", action: .play("regina"))
            : CarRow(title: "The Angelus", detail: "Morning, noon, evening", picture: "angelus", action: .play("angelus"))
        return CarScreen(title: "Pray", sections: [
            .init(title: "Every day", rows: [
                CarRow(title: "The Rosary", detail: "\(set) today", picture: "rosary", action: .open("set/\(set)")),
                CarRow(title: "The Hours", detail: "\(hour.name) now", picture: "lectern", action: .open("hours")), noon,
            ]),
            .init(title: "Chaplets", rows: [
                CarRow(title: "Divine Mercy", detail: "At 3 PM", picture: "mercy", action: .play("mercy")),
                CarRow(title: "The Holy Face", detail: "In reparation", picture: "holyface", action: .play("holyface")),
            ]),
            .init(title: "For help and protection", rows: [
                CarRow(title: "Prayer to St. Michael", detail: "Defend us in battle", picture: "michael", action: .play("michael")),
                CarRow(title: "The Memorare", detail: "To Our Lady", picture: "motherofgod", action: .play("memorare")),
                CarRow(title: "Prayers for Protection", detail: "St. Michael · Psalm 90", picture: "shepherd", action: .play("protection")),
            ]),
            .init(title: "For the dead", rows: [CarRow(title: "Eternal Rest", detail: "Passing a graveyard", picture: "allsouls", action: .play("eternal"))]),
            .init(title: "More", rows: [
                CarRow(title: "My playlist", detail: "Your own order", picture: "hands", action: .play("playlist")),
                CarRow(title: "Audiobook", detail: "The Practice of the Love of Jesus Christ", picture: "alphonsus", action: .resume("audiobook")),
            ]),
        ])
    }

    /// The audiobook goes on with the chapter left last.
    var audiobook: String {
        let last = memory.moved.filter { $0.key.hasPrefix("pw-pos:practice-love:") }.max { $0.value < $1.value }?.key
        let id = last.map { String($0.dropFirst("pw-pos:practice-love:".count)) }
        return "audiobook/" + (id.flatMap { book.audiobook.contains($0) ? $0 : nil } ?? book.audiobook[0])
    }

    private var readings: CarScreen {
        let ids = CarMenu.masses(now)
        let sections = ids.enumerated().compactMap { n, id -> CarSection? in
            guard let mass = days.masses[id] else { return nil }
            let date = CarDate.date(id.components(separatedBy: "/")[1]).map(CarDate.long) ?? ""
            let name = mass.liturgical?.name ?? "Sunday"
            let sunday = CarDate.calendar.component(.weekday, from: now) == 1
            let title = id.hasSuffix("/vigil") ? "This evening · \(name)" : sunday ? "\(date) · \(name)" : date
            let steps = mass.steps
            let all = steps.count == 3 ? "All three" : steps.count == 4 ? "All four" : "All the readings"
            var rows = [CarRow(title: all, detail: cites(mass), action: .play(id))]
            // On a Saturday evening the day's own Mass is one row; at the Easter Vigil the psalms are left to the list of parts.
            if n == 0 {
                let base = id.components(separatedBy: "/").count > 2 ? id : id + "/"
                rows += steps.filter { steps.count < 8 || $0.section != "psalm" }.map { CarRow(title: book.name($0), detail: book.cite($0), action: .play("\(base)/\($0.id)")) }
            }
            return CarSection(title: title, rows: rows)
        }
        return CarScreen(title: "Readings", sections: sections,
                         empty: days.noSignal ? ["No signal", "Today’s readings will load when it returns."] : ["Loading today", "This takes a moment."])
    }

    private func rosary(_ set: String) -> CarScreen? {
        guard let whole = book.fixed("rosary/\(set)") else { return nil }
        let today = set == self.set
        let decades = whole.parts.filter { !$0.detail.isEmpty }
        var sections = [
            CarSection(title: today ? "Today · \(set) Mysteries" : "The Rosary", rows: [CarRow(title: "The whole Rosary", detail: "Five decades", action: .play("rosary/\(set)"))]),
            CarSection(title: "One decade", rows: decades.enumerated().map { CarRow(title: $1.name, detail: $1.detail, action: .play("rosary/\(set)/\($0)")) }),
        ]
        if today {
            let names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
            sections.append(.init(title: "Another day", rows: ["Joyful", "Luminous", "Sorrowful", "Glorious"].filter { $0 != set }.map { other in
                let on = [1, 2, 3, 4, 5, 6, 0].filter { book.week[$0] == other }.map { names[$0] }
                return CarRow(title: "\(other) Mysteries", detail: on.joined(separator: " · "), action: .open("set/\(other)"))
            }))
        }
        return CarScreen(title: today ? "The Rosary" : "\(set) Mysteries", sections: sections)
    }

    private var hours: CarScreen {
        let current = CarMenu.hourNow(now)
        return CarScreen(title: "The Hours", sections: [.init(title: CarDate.long(now), rows: book.hours.map { h in
            let id = "hour/\(CarMenu.dayOf(h.key, now))/\(h.key)", en = h.en.components(separatedBy: " · ")[0]
            let when = h.time == "Noon" || h.time == "Any hour" ? h.time.lowercased() : h.time
            return CarRow(title: h.name, detail: missing(id) ? "Needs a signal" : "\(en) · \(h.key == current ? "now" : when)", action: missing(id) ? .none : .play(id))
        })])
    }

    // ── The Bible ──
    private static let groups: [(name: String, first: String, last: String)] = [
        ("The Gospels and Acts", "matthew", "acts"), ("Letters of Saint Paul", "romans", "colossians"), ("More letters of Saint Paul", "1-thessalonians", "hebrews"),
        ("Other letters and Revelation", "james", "revelation"), ("The Law", "genesis", "deuteronomy"), ("History", "joshua", "2-chronicles"), ("More history", "ezra", "2-maccabees"),
        ("Wisdom", "job", "sirach"), ("The Prophets", "isaiah", "hosea"), ("More Prophets", "joel", "malachi"),
    ]
    private func books(_ n: Int) -> [CarBook.Book] {
        let g = CarMenu.groups[n]
        guard let a = book.books.firstIndex(where: { $0.slug == g.first }), let z = book.books.firstIndex(where: { $0.slug == g.last }), a <= z else { return [] }
        return book.books[a...z].filter { $0.slug != "psalms" } // the Psalms have a row of their own
    }
    private var bible: CarScreen {
        func row(_ n: Int) -> CarRow {
            let all = books(n)
            return CarRow(title: CarMenu.groups[n].name, detail: "\(all.first?.label ?? "") to \(all.last?.label ?? "")", picture: all.first.map(picture), action: .open("group/\(n)"))
        }
        var sections: [CarSection] = []
        if let (slug, chapter) = memory.bible(book), let b = book.book(slug) {
            sections.append(.init(title: "You stopped here", rows: [CarRow(title: "Carry on", detail: "\(b.label) · \(word(b)) \(chapter)", picture: picture(b), action: .play("bible/\(slug)/\(chapter)"))]))
        }
        sections.append(.init(title: "New Testament", rows: (0..<4).map(row)))
        sections.append(.init(title: "Old Testament", rows: [CarRow(title: "Psalms", detail: "All 150", picture: book.book("psalms").map(picture), action: .open("psalms"))] + (4..<10).map(row)))
        return CarScreen(title: "Bible", sections: sections)
    }
    /// Every book has its own engraving; a group shows its first book's.
    private func picture(_ b: CarBook.Book) -> String { "bible-\(b.slug)" }
    private func word(_ b: CarBook.Book) -> String { b.name == "Psalm" ? "Psalm" : "Chapter" }
    private func group(_ n: Int) -> CarScreen? {
        guard CarMenu.groups.indices.contains(n) else { return nil }
        return CarScreen(title: CarMenu.groups[n].name, sections: [.init(title: nil, rows: books(n).map { b in
            b.chapters == 1 ? CarRow(title: b.label, detail: "One chapter", picture: picture(b), action: .play("bible/\(b.slug)/1"))
                : CarRow(title: b.label, detail: "\(b.chapters) chapters", picture: picture(b), action: .open("book/\(b.slug)"))
        })])
    }
    /// Twelve chapters and more go in tens; one or two left over join the ten before them.
    static func tens(_ from: Int, _ to: Int) -> [(Int, Int)] {
        var all = stride(from: from, through: to, by: 10).map { ($0, min($0 + 9, to)) }
        if all.count > 1, let last = all.last, last.1 - last.0 < 2 { all.removeLast(); all[all.count - 1].1 = last.1 }
        return all
    }
    private func chapters(_ slug: String, _ span: (Int, Int)?) -> CarScreen? {
        guard let b = book.book(slug) else { return nil }
        let from = max(1, span?.0 ?? 1), to = min(b.chapters, span?.1 ?? b.chapters)
        guard from <= to else { return nil }
        let some = from == to ? "\(from)" : "\(from)–\(to)"
        let title = b.name == "Psalm" ? "Psalms \(some)" : span == nil ? b.label : "\(b.label) \(some)"
        let rows = to - from >= 12
            ? CarMenu.tens(from, to).map { a, z in CarRow(title: "\(word(b))s \(a == z ? "\(a)" : "\(a)–\(z)")", action: .open("book/\(slug)/\(a)/\(z)")) }
            : (from...to).map { CarRow(title: "\(word(b)) \($0)", action: .play("bible/\(slug)/\($0)")) }
        return CarScreen(title: title, sections: [.init(title: nil, rows: rows)])
    }

    /// The list behind "The parts": the prayer's own, or the audiobook's chapters. Nil when there is nothing to choose.
    func parts(of prayer: CarPrayer, at part: Int) -> CarScreen? {
        var rows: [CarRow]
        if prayer.id.hasPrefix("audiobook/") {
            rows = book.audiobook.map { CarRow(title: book.prayers["audiobook/" + $0]?.parts[0].name ?? "", action: .play("audiobook/" + $0), on: "audiobook/" + $0 == prayer.id) }
        } else if prayer.parts.count > 1 {
            rows = prayer.parts.enumerated().map { CarRow(title: $1.name, detail: $1.detail, action: .play("#\($0)"), on: $0 == part) }
        } else { return nil }
        // Twelve of a longer list, with the one being heard among them.
        let first = max(0, min((rows.firstIndex { $0.on } ?? 0) - 5, rows.count - 12))
        rows = Array(rows[first..<min(first + 12, rows.count)])
        return CarScreen(title: "The parts", sections: [.init(title: nil, rows: rows)])
    }
}
