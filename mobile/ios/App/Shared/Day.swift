import Foundation

/// Only the public missal fields used by the widgets are cached in the group.
struct Day: Codable, Equatable, Sendable {
    var date: String
    var name: String
    var label: String
    var color: String
    var rank: String
    var rules: [String]
    var gospelCite: String
    var gospelTitle: String
    var gospelText: String
    var source: String
    var reginaCaeli: Bool = false

    var isSolemnity: Bool { rank.lowercased() == "solemnity" }
    var underline: String {
        if rules.contains(where: { $0.hasPrefix("Fast,") || $0 == "Fast" }) { return "Fast · no meat" }
        if rules.contains(where: { $0.hasPrefix("No meat") }) { return "No meat" }
        if rules.contains(where: { $0.hasPrefix("Holy day") }) { return "Holy day · Mass" }
        return isSolemnity ? "Solemnity" : label
    }

    var shortName: String {
        name.replacingOccurrences(of: "Saints ", with: "Sts. ").replacingOccurrences(of: "Saint ", with: "St. ")
    }

    func valid(for now: Date) -> Bool {
        (date == DayStore.iso(now) || date == DayStore.offset(1, from: now)) &&
        !name.isEmpty && name.count <= 512 && label.count <= 256 && color.count <= 32 && rank.count <= 64 &&
        rules.count <= 16 && rules.allSatisfy { $0.count <= 2048 } &&
        gospelCite.count <= 256 && gospelTitle.count <= 512 && gospelText.count <= 1024 && source.count <= 2048
    }
}

enum DayStore {
    static var visited: Bool { WidgetStore.snapshot().visited }
    private static var calendar: Calendar { Calendar(identifier: .gregorian) }

    static func iso(_ date: Date = .now) -> String {
        let parts = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!)
    }

    static func offset(_ days: Int, from date: Date) -> String {
        iso(calendar.date(byAdding: .day, value: days, to: date) ?? date)
    }

    static func publicDate(_ key: String, now: Date = .now) -> Date? {
        if key == iso(now) { return now }
        guard let tomorrow = calendar.date(byAdding: .day, value: 1, to: now),
              key == iso(tomorrow) else { return nil }
        return tomorrow
    }

    static func kept(_ iso: String) -> Day? { WidgetStore.snapshot().days[iso] }

    /// Same Gregorian Easter calculation and inclusive bounds as churchYear.ts.
    /// It also works offline before the app has fetched this date.
    static func reginaCaeli(on date: Date) -> Bool {
        let cal = calendar
        let year = cal.component(.year, from: date)
        let a = year % 19, b = year / 100, c = year % 100
        let d = b / 4, e = b % 4, f = (b + 8) / 25, g = (b - f + 1) / 3
        let h = (19 * a + b - d - g + 15) % 30, i = c / 4, k = c % 4
        let l = (32 + 2 * e + 2 * i - h - k) % 7, m = (a + 11 * h + 22 * l) / 451
        let n = h + l - 7 * m + 114
        guard let easter = cal.date(from: DateComponents(year: year, month: n / 31, day: (n % 31) + 1)),
              let distance = cal.dateComponents([.day], from: easter, to: cal.startOfDay(for: date)).day
        else { return false }
        return (0...49).contains(distance)
    }

    // The app supplies today and tomorrow through mobileFetch. When the app
    // hasn't been opened again, WidgetKit can fill a missing day using only
    // these two public GETs from the same allowlist, without a WebView.
    static let origin = "https://ora-app-theta.vercel.app"
    enum Endpoint: String { case today = "/api/today", readings = "/api/readings" }

    private static let requests = Requests()
    static func load(_ date: Date = .now) async -> Day? {
        let state = WidgetStore.snapshot()
        guard state.visited else { return nil }
        let key = iso(date)
        if let cached = state.days[key], !cached.gospelText.isEmpty { return cached }
        guard publicDate(key) != nil else { return state.days[key] }
        return await requests.load(date) ?? state.days[key]
    }

    private actor Requests {
        private var pending = [String: Task<Day?, Never>]()

        func load(_ date: Date) async -> Day? {
            let key = iso(date)
            if let job = pending[key] { return await job.value }
            let job = Task<Day?, Never> {
                if let cached = kept(key), !cached.gospelText.isEmpty { return cached }
                async let today = MissalRequest.get(.today, date: date)
                async let readings = try? MissalRequest.get(.readings, date: date)
                guard let day = try? await decode(date: date, today: today, readings: readings),
                      day.valid(for: .now) else { return nil }
                return try? WidgetStore.update { state in
                    state.keep(day)
                    return state.days[key]
                }
            }
            pending[key] = job
            defer { pending.removeValue(forKey: key) }
            return await job.value
        }
    }

    private struct Today: Decodable {
        struct Lit: Decodable { var name, label, color, rank: String }
        var date: String
        var liturgical: Lit
        var rules: [String]?
    }
    private struct Readings: Decodable {
        struct Gospel: Decodable { var cite, intro, body: String }
        var date: String
        var gospel: Gospel
        var source: String?
    }

    static func decode(date: Date, today: Data, readings: Data?) throws -> Day {
        let decoder = JSONDecoder()
        let t = try decoder.decode(Today.self, from: today)
        guard t.date == iso(date) else { throw WidgetStore.Failure.invalid }
        let raw = readings.flatMap { try? decoder.decode(Readings.self, from: $0) }
        let r = raw?.date == t.date ? raw : nil
        let lit = t.liturgical
        return Day(date: t.date, name: lit.name, label: lit.label, color: lit.color, rank: lit.rank,
                   rules: t.rules ?? [], gospelCite: r?.gospel.cite ?? "", gospelTitle: r?.gospel.intro ?? "",
                   gospelText: opening(r?.gospel.body ?? ""), source: r?.source ?? "",
                   reginaCaeli: reginaCaeli(on: date))
    }

    static func opening(_ body: String) -> String {
        let plain = body.replacingOccurrences(of: "<[^>]+>", with: " ", options: .regularExpression)
            .replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression).trimmingCharacters(in: .whitespaces)
        guard plain.count > 330 else { return plain }
        let head = plain.prefix(330)
        if let stop = head.lastIndex(where: { ".!?".contains($0) }) { return String(head[...stop]) }
        return head.split(separator: " ").dropLast().joined(separator: " ") + "…"
    }
}

/// No caller-controlled URLs, cookies, authentication, redirect hops or
/// device identifiers. Neither the local record nor an edit ID is sent.
final class MissalRequest: NSObject, URLSessionTaskDelegate {
    static func request(_ endpoint: DayStore.Endpoint, date: Date) -> URLRequest {
        let path = DayStore.origin + endpoint.rawValue + "?date=" + DayStore.iso(date)
        var request = URLRequest(url: URL(string: path)!, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
        request.httpShouldHandleCookies = false
        request.setValue("PrayerWarrior", forHTTPHeaderField: "User-Agent")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        return request
    }

    private static let session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        config.httpCookieStorage = nil
        config.urlCredentialStorage = nil
        config.urlCache = nil
        config.timeoutIntervalForResource = 12
        return URLSession(configuration: config, delegate: MissalRequest(), delegateQueue: nil)
    }()

    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }

    static func get(_ endpoint: DayStore.Endpoint, date: Date) async throws -> Data {
        let request = request(endpoint, date: date)
        let (data, response) = try await session.data(for: request)
        guard response.url == request.url, (response as? HTTPURLResponse)?.statusCode == 200,
              data.count <= 1_000_000 else { throw URLError(.badServerResponse) }
        return data
    }
}

func mysteries(on date: Date) -> String {
    switch Calendar.current.component(.weekday, from: date) {
    case 2, 7: "Joyful"
    case 5: "Luminous"
    case 3, 6: "Sorrowful"
    default: "Glorious"
    }
}
