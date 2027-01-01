import AVFoundation
import SwiftUI
import WidgetKit

@main
struct PrayerWarriorApp: App {
    @StateObject private var book = Book()
    @Environment(\.scenePhase) private var phase

    init() {
        // Lets a prayer go on being read aloud with the phone locked or silenced.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio)
    }

    var body: some Scene {
        WindowGroup {
            BookView(book: book)
                .ignoresSafeArea()
                .background(Color("Paper"))
                .onOpenURL { book.open($0) }
                .onChange(of: phase) { _, now in
                    if now == .active { book.cameForward() }
                }
        }
    }
}
