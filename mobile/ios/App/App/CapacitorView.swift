import SwiftUI
import Capacitor

private final class PrayerBridge: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(PrayerAnnouncements())
        bridge?.registerPluginInstance(PrayerAccount())
        bridge?.registerPluginInstance(MissalWidgetsPlugin())
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        PrayerBridge()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
