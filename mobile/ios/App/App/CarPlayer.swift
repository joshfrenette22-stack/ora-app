import AVFoundation
import MediaPlayer
import UIKit

/// Reads a prayer aloud in the car, with the music under it.
///
/// The music (or the same music without any loudness, when it is turned off) plays from
/// the first word to the last. iOS lets an app go on behind a locked screen only while it
/// makes sound, and there are rests between the passages and waits for a signal.
@MainActor
final class CarPlayer: NSObject, AVAudioPlayerDelegate, AVSpeechSynthesizerDelegate {
    static let shared = CarPlayer()
    enum Status { case idle, playing, paused }

    private(set) var prayer: CarPrayer?
    private(set) var piece = 0
    private(set) var status = Status.idle
    /// The iPhone's own voice reads, because the chosen one can't be reached.
    private(set) var ownVoice = false

    /// Something to tell the driver, or nil when it no longer holds.
    var notice: ((String?) -> Void)?
    var changed: (() -> Void)?

    private let store = CarStore.shared
    private var voice: AVAudioPlayer?
    private let speech = AVSpeechSynthesizer()
    private var bed: AVAudioPlayer?
    private var bedMood = ""
    /// Seconds into the passage, for when there is no sound to ask.
    private var offset = 0.0
    /// The passage to go on with after the rest that is being kept.
    private var upNext: Int?
    /// How long passages turned out to be.
    private var lengths: [String: Double] = [:]
    /// Goes up with every start, so that what an earlier one left running is ignored.
    private var turn = 0
    private var loading = false
    private var warned = false
    private var listeningSince: Date?
    private var beat: Timer?
    private var targets: [(MPRemoteCommand, Any)] = []
    private var cover: (key: String, art: MPMediaItemArtwork)?

    private override init() {
        super.init()
        speech.delegate = self
        let center = NotificationCenter.default
        center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
            let began = (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) == AVAudioSession.InterruptionType.began.rawValue
            if began { Task { @MainActor in self?.pause() } } // after a call it waits, where it stopped
        }
        center.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] note in
            let gone = (note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt) == AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue
            if gone { Task { @MainActor in self?.pause() } }
        }
        center.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor in
                self?.pause()
                self?.voice = nil
                self?.bed = nil
            }
        }
    }

    // MARK: What the driver does

    func start(_ next: CarPrayer, resume: Bool = false) {
        keepPlace()
        countListening()
        let place = resume ? next.place.flatMap { store.memory.place($0) } : nil
        prayer = next
        warned = false
        if next.id.hasPrefix("rosary/") { store.change { $0.beganRosary(next.id, now: Date()) } }
        if let (slug, chapter) = bible(next) { store.change { $0.opened(slug, chapter) } }
        NotificationCenter.default.post(name: .carStarted, object: nil)
        let kept = place.flatMap { $0.piece < next.pieces.count ? $0 : nil }
        begin(kept?.piece ?? 0, at: kept?.seconds ?? 0)
    }

    func pause() {
        guard status == .playing else { return }
        offset = now
        status = .paused
        if voice == nil || upNext != nil { turn += 1 } // what was on the way starts again
        voice?.pause()
        if ownVoice { turn += 1; speech.stopSpeaking(at: .immediate) }
        bed?.pause()
        keepPlace()
        countListening()
        beat?.invalidate()
        publish()
    }

    func resume() {
        guard let prayer, status != .playing else { return }
        NotificationCenter.default.post(name: .carStarted, object: nil)
        if status == .idle { begin(0); return }
        if let upNext {
            if upNext < prayer.pieces.count { begin(upNext) } else { status = .playing; finish() }
            return
        }
        guard let voice else { begin(piece, at: offset); return }
        guard wake(), voice.play() else { publish(); return }
        status = .playing
        music()
        tick()
        publish()
    }

    func toggle() { status == .playing ? pause() : resume() }

    /// The next part; after the last, the next chapter where there is one.
    func next() {
        guard let prayer else { return }
        let part = prayer.part(at: piece) + 1
        if part < prayer.parts.count { begin(prayer.parts[part].from) } else if let id = prayer.after { turnTo(id) }
    }
    /// Back to the start of this part, or to the one before.
    func previous() {
        guard let prayer else { return }
        let part = prayer.part(at: piece)
        if elapsed > 4 { begin(prayer.parts[part].from) }
        else if part > 0 { begin(prayer.parts[part - 1].from) }
        else if let id = prayer.before { turnTo(id) }
        else { begin(0) }
    }
    func go(toPart part: Int) {
        guard let prayer, prayer.parts.indices.contains(part) else { return }
        begin(prayer.parts[part].from)
    }
    func back10() {
        guard let prayer, status != .idle else { return }
        let to = now - 10 * speed
        if let voice, upNext == nil, to >= 0 {
            voice.currentTime = to
            offset = to
            publish()
        } else if to < 0, piece > 0 {
            begin(piece - 1, at: max(0, length(prayer.pieces[piece - 1]) + to))
        } else { begin(piece, at: max(0, to)) }
    }
    func faster() {
        guard let book = store.book else { return }
        store.change { $0.faster(book.speeds) }
        voice?.rate = Float(speed)
        publish()
    }
    func louder() {
        store.change { $0.louder() }
        if status == .playing { music() }
        publish()
    }

    /// The phone has begun to read, so the car gives way to it.
    func yield() {
        guard prayer != nil else { return }
        pause()
        targets.forEach { $0.removeTarget($1) }
        targets = []
        voice = nil
        bed?.stop()
        bed = nil
        bedMood = ""
        prayer = nil
        status = .idle
        changed?()
    }

    // MARK: Getting a passage to sound

    private var speed: Double { store.memory.speed }

    /// The sound may be used, unless a call is going on.
    private func wake() -> Bool {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.playback, mode: .default)
            try session.setActive(true)
            return true
        } catch { return false }
    }

    private func begin(_ index: Int, at seconds: Double = 0) {
        guard let prayer, prayer.pieces.indices.contains(index) else { return }
        turn += 1
        silence()
        piece = index
        offset = seconds
        upNext = nil
        loading = true
        command()
        guard wake() else { status = .paused; publish(); return }
        status = .playing
        keepPlace()
        music()
        tick()
        publish()
        let turn = turn
        Task { await bring(turn) }
    }

    private func silence() {
        voice?.stop()
        voice = nil
        if speech.isSpeaking { speech.stopSpeaking(at: .immediate) }
    }

    private func address(_ piece: CarPiece) -> URL? {
        store.book.map { CarVoice.address(piece, voice: store.memory.voice($0)) }
    }

    /// Fetch the passage and play it. Without a signal it waits, for as long as that takes.
    private func bring(_ turn: Int) async {
        guard let passage = prayer?.pieces[piece], let address = address(passage) else { return }
        while turn == self.turn {
            do {
                let file = try await store.clips.get(address)
                guard turn == self.turn else { return }
                let sound = try AVAudioPlayer(contentsOf: file)
                lengths[passage.text] = sound.duration
                sound.delegate = self
                sound.enableRate = true
                sound.rate = Float(speed)
                if offset > 0, offset < sound.duration { sound.currentTime = offset }
                guard sound.play() else { pause(); return }
                voice = sound
                loading = false
                ownVoice = false
                if warned { warned = false; notice?(nil) }
                publish()
                lookAhead()
                return
            } catch CarLine.Failure.unreachable {
                guard turn == self.turn else { return }
                if !warned { warned = true; notice?("No signal. The prayer will go on when it returns.") }
                try? await Task.sleep(nanoseconds: 4_000_000_000)
            } catch {
                if turn == self.turn { readOwn(passage) }
                return
            }
        }
    }

    /// About five minutes of the voice, for the road between two masts.
    private func lookAhead() {
        guard let prayer else { return }
        var seconds = 0.0, wanted: [URL] = []
        for passage in prayer.pieces.dropFirst(piece + 1) {
            if let address = address(passage) { wanted.append(address) }
            seconds += length(passage) + passage.rest
            if seconds > 300 * speed { break }
        }
        store.clips.want(wanted)
    }

    private func readOwn(_ passage: CarPiece) {
        ownVoice = true
        loading = false
        offset = 0
        let words = AVSpeechUtterance(string: passage.text)
        words.voice = AVSpeechSynthesisVoice(language: "en-US")
        words.rate = AVSpeechUtteranceDefaultSpeechRate + Float(speed - 1) * 0.12
        speech.speak(words)
        publish()
    }

    private func ended() {
        guard let prayer, status == .playing, upNext == nil else { return }
        offset = length(prayer.pieces[piece])
        upNext = piece + 1
        turn += 1
        let turn = turn
        Task {
            try? await Task.sleep(nanoseconds: UInt64(prayer.pieces[piece].rest * 1_000_000_000))
            guard turn == self.turn else { return }
            if piece + 1 < prayer.pieces.count { begin(piece + 1) } else { finish() }
        }
    }

    private func finish() {
        guard let prayer else { return }
        turn += 1
        silence()
        upNext = nil
        offset = 0
        countListening()
        beat?.invalidate()
        if let place = prayer.place { store.change { $0.keep(place, nil, now: Date()) } }
        if let mark = prayer.mark, !Ticks.done().contains(mark) { Ticks.toggle(mark, iso: DayStore.iso()) }
        if let (slug, chapter) = bible(prayer) {
            store.change { $0.finished(slug, chapter) }
            // The Bible is read on to the end of the book. Nothing else starts by itself.
            if let after = prayer.after, after.hasPrefix("bible/\(slug)/") { turnTo(after); return }
        }
        status = .idle
        piece = 0
        bed?.setVolume(0, fadeDuration: 3.5)
        publish()
        let turn = turn
        Task {
            try? await Task.sleep(nanoseconds: 3_800_000_000)
            guard turn == self.turn, status == .idle else { return }
            bed?.stop()
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
    }

    /// To another chapter.
    private func turnTo(_ id: String) {
        Task { if let prayer = try? await store.find(id) { start(prayer) } }
    }

    private func bible(_ prayer: CarPrayer) -> (String, Int)? {
        let at = prayer.id.components(separatedBy: "/")
        guard at.count == 3, at[0] == "bible", let chapter = Int(at[2]) else { return nil }
        return (at[1], chapter)
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        let which = ObjectIdentifier(player)
        Task { @MainActor in if let voice = self.voice, ObjectIdentifier(voice) == which { self.ended() } }
    }
    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        Task { @MainActor in if self.ownVoice { self.ended() } }
    }

    // MARK: The music

    private func music() {
        guard let book = store.book, let prayer else { return }
        let (choice, loud) = store.memory.music
        let mood = choice == "matched" || choice == "none" ? prayer.parts[prayer.part(at: piece)].mood : choice
        let gain = choice == "none" ? 0 : book.loudness.first { $0.key == loud }?.gain ?? 0
        if bed == nil || bedMood != mood {
            guard let file = Bundle.main.url(forResource: mood, withExtension: "mp3", subdirectory: "public/music"), let next = try? AVAudioPlayer(contentsOf: file) else { return }
            if let old = bed {
                old.setVolume(0, fadeDuration: 0.9)
                Task { try? await Task.sleep(nanoseconds: 1_000_000_000); old.stop() }
            }
            next.numberOfLoops = -1
            next.volume = 0
            bed = next
            bedMood = mood
        }
        if bed?.isPlaying == false { bed?.play() }
        bed?.setVolume(gain, fadeDuration: 1.2)
    }

    // MARK: Where the prayer is

    private func length(_ passage: CarPiece) -> Double { lengths[passage.text] ?? carSeconds(passage.text) }
    private var now: Double { upNext == nil ? voice?.currentTime ?? offset : offset }

    /// Seconds into the part, at the normal speed.
    private var elapsed: Double {
        guard let prayer else { return 0 }
        return prayer.pieces[prayer.parts[prayer.part(at: piece)].from..<piece].reduce(now) { $0 + length($1) + $1.rest * speed }
    }

    private func keepPlace() {
        guard let prayer, let key = prayer.place, status != .idle else { return }
        let place = upNext.map { CarMemory.Place(piece: min($0, prayer.pieces.count - 1), seconds: 0) } ?? .init(piece: piece, seconds: now)
        store.change { $0.keep(key, place, now: Date()) }
    }

    private func tick() {
        beat?.invalidate()
        if listeningSince == nil { listeningSince = Date() }
        beat = Timer.scheduledTimer(withTimeInterval: 5, repeats: true) { [weak self] _ in
            Task { @MainActor in
                guard let self, self.status == .playing else { return }
                self.keepPlace()
                if let since = self.listeningSince, Date().timeIntervalSince(since) > 60 { self.countListening(); self.listeningSince = Date() }
            }
        }
    }
    private func countListening() {
        guard let since = listeningSince else { return }
        listeningSince = nil
        let seconds = Int(Date().timeIntervalSince(since).rounded())
        if seconds >= 5 { store.change { $0.listened(seconds, on: CarDate.iso(Date())) } }
    }

    // MARK: The car's own screen, the lock screen and the wheel

    /// The wheel's buttons, once the car has begun to read and until the phone does.
    private func command() {
        guard targets.isEmpty else { return }
        let center = MPRemoteCommandCenter.shared()
        let all: [(MPRemoteCommand, @MainActor (CarPlayer) -> Void)] = [
            (center.playCommand, { $0.resume() }), (center.pauseCommand, { $0.pause() }), (center.togglePlayPauseCommand, { $0.toggle() }),
            (center.nextTrackCommand, { $0.next() }), (center.previousTrackCommand, { $0.previous() }),
        ]
        targets = all.map { command, act in
            command.isEnabled = true
            return (command, command.addTarget { [weak self] _ in
                Task { @MainActor in if let self { act(self) } }
                return .success
            })
        }
    }

    private func publish() {
        defer { changed?() }
        guard let prayer, let book = store.book else { return }
        let part = prayer.part(at: piece), at = prayer.parts[part]
        let length = prayer.pieces[prayer.pieces(of: part)].reduce(0) { $0 + self.length($1) + $1.rest * speed }
        let reader = ownVoice ? "the iPhone’s voice" : book.voices[store.memory.voice(book)] ?? "Jerome"
        let rate = status == .playing && !loading ? speed : 0.0
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: prayer.title, MPMediaItemPropertyAlbumTitle: "Prayer Warrior · read by \(reader)",
            MPMediaItemPropertyPlaybackDuration: length, MPNowPlayingInfoPropertyElapsedPlaybackTime: min(elapsed, length),
            MPNowPlayingInfoPropertyPlaybackRate: rate, MPNowPlayingInfoPropertyDefaultPlaybackRate: speed,
            MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue,
        ]
        if !at.line.isEmpty { info[MPMediaItemPropertyArtist] = at.line }
        if cover?.key != at.cover { cover = Self.art(at.cover).map { (at.cover, $0) } }
        if let cover { info[MPMediaItemPropertyArtwork] = cover.art }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
        MPRemoteCommandCenter.shared().nextTrackCommand.isEnabled = part + 1 < prayer.parts.count || prayer.after != nil
    }

    /// The system asks for the picture from a thread of its own.
    private nonisolated static func art(_ key: String) -> MPMediaItemArtwork? {
        guard let path = Bundle.main.path(forResource: key, ofType: "jpg", inDirectory: "public/covers"), let image = UIImage(contentsOfFile: path) else { return nil }
        return MPMediaItemArtwork(boundsSize: image.size) { _ in image }
    }
}
