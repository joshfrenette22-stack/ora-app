import Foundation

/// The day in the Church, as /api/today gives it, with the Gospel's opening lines
/// from /api/readings. Kept in the shared group so the widgets work with no signal.
struct Day: Codable, Equatable {
    var date: String            // 2026-12-31
    var name: String            // Saint Sylvester I
    var label: String           // Christmas season
    var color: String           // white, violet, red, rose, green
    var rank: String            // solemnity, feast, memorial, ...
    var rules: [String]         // "Fast", "No meat", "Holy day"
    var gospelCite: String      // Jn 1:1-18
    var gospelTitle: String     // A reading from the holy Gospel according to John
    var gospelText: String      // the opening lines
    var source: String          // the translation's own credit line, if it has one

    static let empty = Day(date: "", name: "", label: "", color: "green", rank: "", rules: [], gospelCite: "", gospelTitle: "", gospelText: "", source: "")
    var isEmpty: Bool { date.isEmpty }
    var isSolemnity: Bool { rank.lowercased() == "solemnity" }
}

enum DayStore {
    private static var box: UserDefaults { UserDefaults(suiteName: Config.appGroup) ?? .standard }
    private static func key(_ iso: String) -> String { "day-\(iso)" }

    static func iso(_ date: Date = .now) -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: date)
    }

    static func kept(_ iso: String) -> Day? {
        guard let data = box.data(forKey: key(iso)) else { return nil }
        return try? JSONDecoder().decode(Day.self, from: data)
    }

    private static func keep(_ day: Day) {
        if let data = try? JSONEncoder().encode(day) { box.set(data, forKey: key(day.date)) }
        // Days more than a week old are dropped.
        let floor = iso(Calendar.current.date(byAdding: .day, value: -7, to: .now) ?? .now)
        for k in box.dictionaryRepresentation().keys where k.hasPrefix("day-") && String(k.dropFirst(4)) < floor { box.removeObject(forKey: k) }
    }

    /// The day from the server, or the copy kept on the phone, or nil.
    static func load(_ date: Date = .now) async -> Day? {
        let iso = iso(date)
        if let fresh = try? await fetch(iso) { keep(fresh); return fresh }
        return kept(iso)
    }

    private struct Today: Decodable {
        struct Lit: Decodable { var color: String?; var label: String?; var name: String?; var rank: String? }
        var date: String
        var liturgical: Lit
        var rules: [Rule]?
    }
    /// A rule may come as a plain word or as an object with a label.
    private struct Rule: Decodable {
        var text: String
        init(from decoder: Decoder) throws {
            if let s = try? decoder.singleValueContainer().decode(String.self) { text = s; return }
            let c = try decoder.container(keyedBy: AnyKey.self)
            text = (try? c.decode(String.self, forKey: AnyKey("label"))) ?? (try? c.decode(String.self, forKey: AnyKey("name"))) ?? ""
        }
    }
    private struct AnyKey: CodingKey {
        var stringValue: String; var intValue: Int? { nil }
        init(_ s: String) { stringValue = s }
        init?(stringValue: String) { self.stringValue = stringValue }
        init?(intValue: Int) { nil }
    }
    private struct Readings: Decodable {
        struct Part: Decodable { var cite: String?; var title: String?; var body: String? }
        var gospel: Part
        var source: String?
    }

    private static func get<T: Decodable>(_ path: String, as type: T.Type) async throws -> T {
        var request = URLRequest(url: URL(string: path, relativeTo: Config.site)!)
        request.timeoutInterval = 12
        let (data, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return try JSONDecoder().decode(type, from: data)
    }

    private static func fetch(_ iso: String) async throws -> Day {
        async let today = get("/api/today?date=\(iso)", as: Today.self)
        async let readings = get("/api/readings?date=\(iso)", as: Readings.self)
        let t = try await today
        let r = try? await readings
        return Day(date: t.date, name: t.liturgical.name ?? "", label: t.liturgical.label ?? "", color: t.liturgical.color ?? "green",
                   rank: t.liturgical.rank ?? "", rules: (t.rules ?? []).map(\.text).filter { !$0.isEmpty },
                   gospelCite: r?.gospel.cite ?? "", gospelTitle: r?.gospel.title ?? "", gospelText: opening(r?.gospel.body ?? ""), source: r?.source ?? "")
    }

    /// The first lines of a reading: plain text, cut at a sentence end near 330 letters.
    private static func opening(_ body: String) -> String {
        let plain = body.replacingOccurrences(of: "<[^>]+>", with: " ", options: .regularExpression)
            .replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression).trimmingCharacters(in: .whitespaces)
        guard plain.count > 330 else { return plain }
        let head = String(plain.prefix(330))
        if let stop = head.lastIndex(where: { ".!?".contains($0) }), head.distance(from: head.startIndex, to: stop) > 140 { return String(head[...stop]) }
        return head.prefix(while: { _ in true }).split(separator: " ").dropLast().joined(separator: " ") + "…"
    }
}

extension Day {
    /// The third line of the Today widget: the rule of the day if there is one,
    /// "Solemnity" on a solemnity, otherwise the season.
    var underline: String {
        if rules.contains(where: { $0.hasPrefix("Fast,") }) { return "Fast · no meat" }
        if rules.contains(where: { $0.hasPrefix("No meat") }) { return "No meat" }
        if rules.contains(where: { $0.hasPrefix("Holy day") }) { return "Holy day · Mass" }
        return isSolemnity ? "Solemnity" : label
    }

    /// "Saint" shortened for the one line on the Lock Screen.
    var shortName: String {
        name.replacingOccurrences(of: "Saints ", with: "Sts. ").replacingOccurrences(of: "Saint ", with: "St. ")
    }
}

/// The mysteries of the Rosary for a weekday, as the web app's Rosary page gives them.
func mysteries(on date: Date) -> String {
    switch Calendar.current.component(.weekday, from: date) {   // 1 is Sunday
    case 2, 7: "Joyful"
    case 5: "Luminous"
    case 3, 6: "Sorrowful"
    default: "Glorious"
    }
}
