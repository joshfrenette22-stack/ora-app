import AVFoundation
import CryptoKit
import Foundation

// What the car works from: the prayers in the app, the day from the server, the sound of
// the voice, and what the phone remembers. CarPlay can start the app without its pages,
// so none of this needs them.

extension Notification.Name {
    /// The car changed something the pages keep too.
    static let carMemoryChanged = Notification.Name("carMemoryChanged")
    /// The car has begun to read, so the phone must stop.
    static let carStarted = Notification.Name("carStarted")
}

// MARK: - The line to the server

/// The app's own server and nothing else: no cookies, no account, no redirects.
final class CarLine: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
    enum Failure: Error {
        /// No signal, or it gave out. Worth trying again.
        case unreachable
        /// The server answered, and will not give this.
        case refused
    }
    static let shared = CarLine()

    private var session: URLSession!

    private override init() {
        super.init()
        let setup = URLSessionConfiguration.ephemeral
        setup.httpCookieStorage = nil
        setup.httpShouldSetCookies = false
        setup.urlCache = nil
        setup.timeoutIntervalForRequest = 55 // a long passage can take most of a minute to make
        setup.httpAdditionalHeaders = ["User-Agent": "PrayerWarrior"]
        session = URLSession(configuration: setup, delegate: self, delegateQueue: nil)
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }

    func get(_ url: URL, type: String) async throws -> Data {
        let data: Data, response: URLResponse
        do { (data, response) = try await session.data(from: url) } catch { throw Failure.unreachable }
        guard let answer = response as? HTTPURLResponse else { throw Failure.refused }
        if [408, 502, 504].contains(answer.statusCode) { throw Failure.unreachable }
        guard answer.statusCode == 200, answer.mimeType == type, !data.isEmpty else { throw Failure.refused }
        return data
    }
}

// MARK: - The sound of the voice

/// Passages already spoken, kept in the phone's caches so that a tunnel does not stop a prayer.
@MainActor
final class CarClips {
    private let folder: URL
    private var coming: [URL: Task<URL, Error>] = [:]
    private var ahead: Task<Void, Never>?
    private nonisolated static let most = 300_000_000

    init() {
        folder = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("car-voice")
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let folder = folder
        Task.detached(priority: .background) { Self.tidy(folder) }
    }

    private func file(_ address: URL) -> URL {
        let name = SHA256.hash(data: Data(address.absoluteString.utf8)).map { String(format: "%02x", $0) }.joined()
        return folder.appendingPathComponent(name + ".mp3")
    }

    func get(_ address: URL) async throws -> URL {
        let file = file(address)
        if FileManager.default.fileExists(atPath: file.path) { return file }
        if let task = coming[address] { return try await task.value }
        let task = Task<URL, Error> {
            let data = try await CarLine.shared.get(address, type: "audio/mpeg")
            guard let sound = try? AVAudioPlayer(data: data), sound.duration > 0 else { throw CarLine.Failure.refused }
            try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true) // the phone may have emptied its caches
            try data.write(to: file, options: .atomic)
            return file
        }
        coming[address] = task
        defer { coming[address] = nil }
        return try await task.value
    }

    /// Get these ready, one after another. A newer wish takes the place of the last.
    func want(_ addresses: [URL]) {
        ahead?.cancel()
        ahead = Task {
            for address in addresses {
                if Task.isCancelled { return }
                do { _ = try await get(address) } catch CarLine.Failure.unreachable { return } catch { continue }
            }
        }
    }

    /// The oldest go first once there are too many.
    private nonisolated static func tidy(_ folder: URL) {
        let keys: Set<URLResourceKey> = [.contentModificationDateKey, .fileSizeKey]
        let files = ((try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: Array(keys))) ?? [])
            .compactMap { url in (try? url.resourceValues(forKeys: keys)).map { (url, $0.contentModificationDate ?? .distantPast, $0.fileSize ?? 0) } }
            .sorted { $0.1 > $1.1 }
        var size = 0
        for (url, _, bytes) in files {
            size += bytes
            if size > most { try? FileManager.default.removeItem(at: url) }
        }
    }
}

// MARK: - The store

@MainActor
final class CarStore {
    static let shared = CarStore()

    let clips = CarClips()
    /// The prayers that came with the app; nil only in a build made without them.
    let book: CarBook?
    private(set) var memory: CarMemory
    private(set) var days = CarDays()
    /// Called when the lists may have changed.
    var changed: (() -> Void)?

    private let memoryFile: URL
    private let dayFolder: URL

    private init() {
        let files = FileManager.default
        book = Bundle.main.url(forResource: "prayers", withExtension: "json", subdirectory: "public/car").flatMap { try? CarBook.load($0) }
        let support = files.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? files.createDirectory(at: support, withIntermediateDirectories: true)
        memoryFile = support.appendingPathComponent("car-memory.json")
        memory = (try? Data(contentsOf: memoryFile)).flatMap { try? JSONDecoder().decode(CarMemory.self, from: $0) } ?? CarMemory()
        dayFolder = files.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("car-days")
        try? files.createDirectory(at: dayFolder, withIntermediateDirectories: true)
    }

    var menu: CarMenu? {
        book.map { CarMenu(book: $0, memory: memory, days: days, done: Ticks.done(), now: Date()) }
    }

    // ── What is remembered ──

    /// Something done in the car. The pages are told, and take it over when they are awake.
    func change(_ edit: (inout CarMemory) -> Void) {
        edit(&memory)
        save()
        NotificationCenter.default.post(name: .carMemoryChanged, object: nil)
    }
    /// The pages' own memory comes in, and what the car changed goes out.
    func exchange(_ values: [String: String], acknowledged: Set<String>) -> [CarMemory.Change] {
        let before = memory
        memory.take(values, acknowledged: acknowledged, now: Date())
        if memory != before { save(); changed?() }
        return memory.changes
    }
    private func save() {
        guard let data = try? JSONEncoder().encode(memory) else { return }
        // Readable while the phone is locked in a pocket, once it has been opened since it was started.
        try? data.write(to: memoryFile, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    // ── The day ──

    private func address(_ source: String) -> URL? {
        let at = source.components(separatedBy: "/")
        switch (at[0], at.count) {
        case ("mass", 2): return URL(string: "\(CarVoice.origin)/api/readings?date=\(at[1])")
        case ("mass", 3): return URL(string: "\(CarVoice.origin)/api/readings?date=\(at[1])&mass=\(at[2])")
        case ("hour", 3): return URL(string: "\(CarVoice.origin)/api/hours?date=\(at[1])&hour=\(at[2])")
        default: return nil
        }
    }
    private func have(_ source: String) -> Bool { days.masses[source] != nil || days.hours[source] != nil }

    private func keep(_ source: String, _ data: Data) -> Bool {
        let date = source.components(separatedBy: "/")[1]
        if source.hasPrefix("mass/"), let mass = try? JSONDecoder().decode(CarMass.self, from: data), mass.date == date { days.masses[source] = mass; return true }
        if source.hasPrefix("hour/"), let hour = try? JSONDecoder().decode(CarHour.self, from: data), hour.date == date { days.hours[source] = hour; return true }
        return false
    }

    /// Get a part of the day, from the phone if it was fetched before.
    private func bring(_ source: String) async throws {
        if have(source) { return }
        guard let address = address(source) else { throw CarLine.Failure.refused }
        let file = dayFolder.appendingPathComponent(source.replacingOccurrences(of: "/", with: "_") + ".json")
        if let data = try? Data(contentsOf: file), keep(source, data) { return }
        let data = try await CarLine.shared.get(address, type: "application/json")
        guard keep(source, data) else { throw CarLine.Failure.refused }
        try? data.write(to: file, options: .atomic)
    }

    /// Get what the lists show, and say whether all of it is there.
    @discardableResult
    func bringDay() async -> Bool {
        forgetOldDays()
        var all = true
        for source in CarMenu.wanted(Date()) where !have(source) {
            do { try await bring(source) } catch { all = false }
            days.noSignal = !all
            changed?()
        }
        days.noSignal = !all
        changed?()
        return all
    }
    private func forgetOldDays() {
        let yesterday = CarDate.iso(CarDate.add(-1, to: Date()))
        let old = { (source: String) in source.components(separatedBy: "/")[1] < yesterday }
        days.masses = days.masses.filter { !old($0.key) }
        days.hours = days.hours.filter { !old($0.key) }
        for file in (try? FileManager.default.contentsOfDirectory(at: dayFolder, includingPropertiesForKeys: nil)) ?? [] {
            let name = file.lastPathComponent.components(separatedBy: "_")
            if name.count < 2 || name[1].prefix(10) < yesterday { try? FileManager.default.removeItem(at: file) }
        }
    }

    // ── A prayer by its name ──

    func find(_ id: String) async throws -> CarPrayer? {
        guard let book else { return nil }
        let at = id.components(separatedBy: "/")
        switch at[0] {
        case "playlist": return book.playlist(memory.playlist)
        case "audiobook" where at.count == 1: return menu.flatMap { book.fixed($0.audiobook) }
        case "bible" where at.count == 3:
            guard let chapter = Int(at[2]), let file = Bundle.main.url(forResource: at[1], withExtension: "json", subdirectory: "public/bible/text"),
                  let chapters = try? JSONDecoder().decode([[String]].self, from: Data(contentsOf: file)), chapters.indices.contains(chapter - 1) else { return nil }
            return book.chapter(at[1], chapter, verses: chapters[chapter - 1])
        case "mass":
            try await bring(CarMenu.source(id))
            return days.masses[CarMenu.source(id)].flatMap { book.mass(id, $0) }
        case "hour":
            try await bring(CarMenu.source(id))
            return days.hours[CarMenu.source(id)].flatMap { book.hour(id, $0) }
        default: return book.fixed(id)
        }
    }
}
