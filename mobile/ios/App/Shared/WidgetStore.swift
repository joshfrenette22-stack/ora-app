import Darwin
import Foundation

/// The extension and the app are different processes. Serialize the read,
/// change and atomic replace so a prayer tick cannot be lost on app resume.
enum WidgetStore {
    static let group = "group.com.joshfrenette.prayerwarrior"
    enum Failure: Error { case unavailable, invalid }

    struct State: Codable, Equatable {
        var visited = false
        var days: [String: Day] = [:]
        var done: [String: Set<String>] = [:]
        var pending: [Ticks.Change] = []

        mutating func keep(_ value: Day) {
            var day = value
            // A failed Gospel request must not erase a complete cached reading.
            if day.gospelText.isEmpty, let saved = days[day.date] {
                day.gospelCite = saved.gospelCite
                day.gospelTitle = saved.gospelTitle
                day.gospelText = saved.gospelText
                day.source = saved.source
            }
            days[day.date] = day
        }

        mutating func trim(at date: Date) {
            let start = DayStore.offset(-6, from: date)
            let last = DayStore.offset(1, from: date)
            days = days.filter { (start...last).contains($0.key) }
            done = done.filter { (start...last).contains($0.key) }
            // An unacknowledged edit still belongs to its original day, even
            // when the matching public text has aged out of the cache.
        }
    }

    #if WIDGET_STORE_TEST
    static let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    #else
    private static let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?
        .appendingPathComponent("Missal", isDirectory: true)
    #endif

    private static func directory() throws -> URL {
        let location: URL? = folder
        guard var url = location else { throw Failure.unavailable }
        try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try url.setResourceValues(values)
        return url
    }

    static func snapshot() -> State {
        (try? update { $0 }) ?? State()
    }

    static func update<T>(_ change: (inout State) throws -> T) throws -> T {
        let directory = try directory()
        let lock = open(directory.appendingPathComponent("book.lock").path, O_CREAT | O_RDWR, 0o600)
        guard lock >= 0 else { throw Failure.unavailable }
        defer { close(lock) }
        guard flock(lock, LOCK_EX) == 0 else { throw Failure.unavailable }
        defer { flock(lock, LOCK_UN) }
        let file = directory.appendingPathComponent("book.json")
        var state: State
        do {
            state = try JSONDecoder().decode(State.self, from: Data(contentsOf: file))
        } catch CocoaError.fileReadNoSuchFile {
            state = State()
        }
        let original = state
        state.trim(at: .now)
        let result = try change(&state)
        if state != original {
            #if os(iOS)
            let options: Data.WritingOptions = [.atomic, .completeFileProtectionUntilFirstUserAuthentication]
            #else
            let options: Data.WritingOptions = .atomic
            #endif
            try JSONEncoder().encode(state).write(to: file, options: options)
        }
        return result
    }
}
