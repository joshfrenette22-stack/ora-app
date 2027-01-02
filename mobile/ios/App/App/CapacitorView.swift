import SwiftUI
import Capacitor

private final class PrayerBridge: CAPBridgeViewController {
    private var pageColor: NSKeyValueObservation?

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(PrayerAnnouncements())
        bridge?.registerPluginInstance(PrayerAccount())
        bridge?.registerPluginInstance(MissalWidgetsPlugin())
        showPageBehindClock()
    }

    /// The page reaches the top of the screen and leaves room for the clock itself. From
    /// iOS 26 the system lays a band of the web view's own colour over that room, so hide
    /// it, and keep that colour the page's own (its theme-color), by day and by night.
    private func showPageBehindClock() {
        guard let webView else { return }
        #if compiler(>=6.2)
        if #available(iOS 26.0, *) {
            webView.scrollView.topEdgeEffect.isHidden = true
        }
        #endif
        pageColor = webView.observe(\.themeColor, options: [.initial, .new]) { webView, _ in
            guard let color = webView.themeColor else { return }
            webView.backgroundColor = color
            webView.scrollView.backgroundColor = color
        }
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        PrayerBridge()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
