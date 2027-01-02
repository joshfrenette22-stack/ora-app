import CarPlay
import UIKit

/// The car's screens, drawn by the car from the lists in CarBook.swift
/// (design/boards/CarPlay.html). Apple must give the app leave before a car shows it:
/// see mobile/README.md.
final class CarScene: UIResponder, CPTemplateApplicationSceneDelegate, CPTabBarTemplateDelegate, CPNowPlayingTemplateObserver {
    private var car: CPInterfaceController?
    /// Each list on the car's screen, by its name, with what it shows.
    private var lists: [String: (template: CPListTemplate, shown: CarScreen)] = [:]
    private var minute: Timer?
    private let store = CarStore.shared, player = CarPlayer.shared

    func templateApplicationScene(_ scene: CPTemplateApplicationScene, didConnect interfaceController: CPInterfaceController) {
        car = interfaceController
        store.changed = { [weak self] in self?.refresh() }
        player.changed = { [weak self] in self?.refresh(); self?.buttons() }
        player.notice = { [weak self] in self?.say($0) }

        let tabs = CPTabBarTemplate(templates: CarMenu.tabs.compactMap { id in
            guard let list = list(id) else { return nil }
            list.tabTitle = id == "bible" ? "Bible" : list.title
            list.tabImage = sign(id)
            return list
        })
        tabs.delegate = self
        interfaceController.setRootTemplate(tabs, animated: false, completion: nil)
        CPNowPlayingTemplate.shared.add(self)
        buttons()

        // The day turns, and the Hours with it, while the car is on the road.
        minute = Timer.scheduledTimer(withTimeInterval: 60, repeats: true) { [weak self] _ in
            Task { @MainActor in
                self?.refresh()
                await self?.store.bringDay()
            }
        }
        Task { await store.bringDay() }
    }

    func templateApplicationScene(_ scene: CPTemplateApplicationScene, didDisconnectInterfaceController interfaceController: CPInterfaceController) {
        player.pause()
        CPNowPlayingTemplate.shared.remove(self)
        minute?.invalidate()
        store.changed = nil
        player.changed = nil
        player.notice = nil
        lists = [:]
        car = nil
    }

    // MARK: Lists

    private func list(_ id: String) -> CPListTemplate? {
        guard let screen = store.menu?.screen(id) else { return nil }
        let template = CPListTemplate(title: screen.title, sections: sections(screen))
        empty(template, screen)
        lists[id] = (template, screen)
        return template
    }

    private func empty(_ template: CPListTemplate, _ screen: CarScreen) {
        template.emptyViewTitleVariants = screen.empty.first.map { [$0] } ?? []
        template.emptyViewSubtitleVariants = screen.empty.dropFirst().map { $0 }
    }

    private func sections(_ screen: CarScreen) -> [CPListSection] {
        var left = Int(CPListTemplate.maximumItemCount)
        return screen.sections.prefix(Int(CPListTemplate.maximumSectionCount)).compactMap { section in
            let rows = section.rows.prefix(max(0, left))
            left -= rows.count
            return rows.isEmpty ? nil : CPListSection(items: rows.map(item), header: section.title, sectionIndexTitle: nil)
        }
    }

    private func item(_ row: CarRow) -> CPListItem {
        let item = CPListItem(text: row.title, detailText: row.detail.isEmpty ? nil : row.detail, image: row.picture.flatMap(picture))
        if case .open = row.action { item.accessoryType = .disclosureIndicator }
        if row.on { item.isPlaying = true; item.playingIndicatorLocation = .trailing }
        item.isEnabled = row.action != .none
        item.handler = { [weak self] _, done in
            Task { @MainActor in
                await self?.act(row.action)
                done()
            }
        }
        return item
    }

    private func refresh() {
        guard let menu = store.menu else { return }
        for (id, list) in lists {
            guard let screen = menu.screen(id), screen != list.shown else { continue }
            lists[id]?.shown = screen
            empty(list.template, screen)
            list.template.updateSections(sections(screen))
        }
    }

    func tabBarTemplate(_ tabBarTemplate: CPTabBarTemplate, didSelect selectedTemplate: CPTemplate) { refresh() }

    // MARK: A tap

    private func act(_ action: CarRow.Action) async {
        switch action {
        case .none: return
        case .open(let id): if let list = list(id) { await push(list) }
        case .play(let id) where id.hasPrefix("#"):
            Int(id.dropFirst()).map(player.go(toPart:))
            await showNowPlaying()
        case .play(let id): await play(id, resume: false)
        case .resume(let id): await play(id, resume: true)
        }
    }

    private func play(_ id: String, resume: Bool) async {
        do {
            guard let prayer = try await store.find(id) else {
                if id == "playlist" { say("Your playlist is empty.") }
                return
            }
            // A tap on the prayer being read opens it, and does not begin it again.
            if player.prayer?.id == prayer.id, player.status != .idle { player.resume() } else { player.start(prayer, resume: resume) }
            await showNowPlaying()
        } catch { await store.bringDay() } // the list then says that it needs a signal
    }

    private func showNowPlaying() async {
        guard let car else { return }
        let playing = CPNowPlayingTemplate.shared
        if car.topTemplate === playing { return }
        if car.templates.contains(where: { $0 === playing }) { _ = try? await car.pop(to: playing, animated: true) } else { await push(playing) }
    }

    /// A car keeps at most five screens, one behind another, and stops the app at a sixth.
    private func push(_ template: CPTemplate) async {
        guard let car else { return }
        if car.templates.count >= 5 { _ = try? await car.popToRootTemplate(animated: false) }
        _ = try? await car.pushTemplate(template, animated: true)
    }

    // MARK: Now Playing

    private func buttons() {
        let template = CPNowPlayingTemplate.shared, music = store.memory.music
        let parts = player.prayer.flatMap { store.menu?.parts(of: $0, at: $0.part(at: player.piece)) }
        template.upNextTitle = "The parts"
        template.isUpNextButtonEnabled = parts != nil
        template.isAlbumArtistButtonEnabled = false
        let loud = "music-" + (music.choice == "none" ? "none" : music.loud)
        let speed = store.memory.speed, now = "\(loud) \(speed)"
        guard now != shownButtons else { return }
        guard let back = sign("back10"), let note = sign(loud) else { return }
        shownButtons = now
        template.updateNowPlayingButtons([
            CPNowPlayingImageButton(image: back) { [weak self] _ in self?.player.back10() },
            CPNowPlayingImageButton(image: rate(speed)) { [weak self] _ in self?.player.faster() },
            CPNowPlayingImageButton(image: note) { [weak self] _ in self?.player.louder() },
        ])
    }
    private var shownButtons = ""

    /// "1.25×", drawn here: the car's own speed button has been seen to stay on "0×" while the
    /// voice reads, and it would say so whenever the prayer is paused.
    private func rate(_ speed: Double) -> UIImage {
        let words = NSString(format: "%g×", speed), side: CGFloat = 24
        func style(_ size: CGFloat) -> [NSAttributedString.Key: Any] { [.font: UIFont.systemFont(ofSize: size, weight: .bold)] }
        let wide = words.size(withAttributes: style(10)).width
        let look = style(min(16, 10 * side / wide)), room = words.size(withAttributes: look)
        return UIGraphicsImageRenderer(size: CGSize(width: side, height: side)).image { _ in
            words.draw(at: CGPoint(x: (side - room.width) / 2, y: (side - room.height) / 2), withAttributes: look)
        }.withRenderingMode(.alwaysTemplate)
    }

    func nowPlayingTemplateUpNextButtonTapped(_ nowPlayingTemplate: CPNowPlayingTemplate) {
        guard let prayer = player.prayer, let screen = store.menu?.parts(of: prayer, at: prayer.part(at: player.piece)) else { return }
        let list = CPListTemplate(title: screen.title, sections: sections(screen))
        Task { await push(list) }
    }
    func nowPlayingTemplateAlbumArtistButtonTapped(_ nowPlayingTemplate: CPNowPlayingTemplate) {}

    // MARK: A word to the driver

    private func say(_ words: String?) {
        guard let car else { return }
        guard let words else {
            if car.presentedTemplate != nil { car.dismissTemplate(animated: true, completion: nil) }
            return
        }
        guard car.presentedTemplate == nil else { return }
        let ok = CPAlertAction(title: "OK", style: .default) { [weak self] _ in self?.car?.dismissTemplate(animated: true, completion: nil) }
        car.presentTemplate(CPAlertTemplate(titleVariants: [words], actions: [ok]), animated: true, completion: nil)
    }

    // MARK: Pictures

    private func picture(_ name: String) -> UIImage? {
        Bundle.main.path(forResource: name, ofType: "jpg", inDirectory: "public/car/rows").flatMap(UIImage.init(contentsOfFile:))
    }
    /// One colour, which the car changes by day and by night.
    private func sign(_ name: String) -> UIImage? {
        Bundle.main.url(forResource: name, withExtension: "png", subdirectory: "public/car/signs")
            .flatMap { try? Data(contentsOf: $0) }.flatMap { UIImage(data: $0, scale: 3) }?.withRenderingMode(.alwaysTemplate)
    }
}
