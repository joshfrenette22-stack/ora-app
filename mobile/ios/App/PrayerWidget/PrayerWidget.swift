import ImageIO
import SwiftUI
import WidgetKit

private struct PrayerEntry: TimelineEntry {
    let date: Date
    let prayer: PrayerSlot

    init(at date: Date) {
        self.date = date
        self.prayer = .current(at: date)
    }
}

private struct PrayerProvider: TimelineProvider {
    func placeholder(in context: Context) -> PrayerEntry { PrayerEntry(at: .now) }

    func getSnapshot(in context: Context, completion: @escaping (PrayerEntry) -> Void) {
        completion(PrayerEntry(at: .now))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PrayerEntry>) -> Void) {
        let now = Date()
        let dates = [now] + PrayerSlot.changes(after: now)
        completion(Timeline(entries: dates.map(PrayerEntry.init), policy: .atEnd))
    }
}

/// Downsample the existing app illustration before decoding it in the widget.
private struct Crucifix: View {
    private static let artwork: CGImage? = {
        guard let url = Bundle.main.url(forResource: "app-icon-crucifix", withExtension: "png"),
              let source = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
        return CGImageSourceCreateThumbnailAtIndex(source, 0, [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceThumbnailMaxPixelSize: 300
        ] as CFDictionary)
    }()

    var body: some View {
        ZStack {
            Circle().stroke(lineWidth: 0.75).opacity(0.45)
            Circle().inset(by: 4).stroke(style: StrokeStyle(lineWidth: 1, dash: [1, 4])).opacity(0.6)
            if let image = Self.artwork {
                Image(decorative: image, scale: 3)
                    .renderingMode(.template)
                    .resizable()
                    .scaledToFit()
                    .padding(9)
            } else {
                Image(systemName: "cross.fill").font(.title)
            }
        }
        .accessibilityHidden(true)
    }
}

private struct PrayerView: View {
    let entry: PrayerEntry
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var mode

    private var gold: Color { mode == .fullColor ? Color(red: 0.95, green: 0.70, blue: 0.47) : .primary }
    private var ivory: Color { mode == .fullColor ? Color(red: 0.98, green: 0.96, blue: 0.91) : .primary }
    private var background: some View {
        LinearGradient(colors: [Color(red: 0.23, green: 0.18, blue: 0.13),
                                Color(red: 0.10, green: 0.09, blue: 0.08)],
                       startPoint: .topTrailing, endPoint: .bottomLeading)
    }

    private var home: some View {
        let medium = family == .systemMedium
        return HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 5) {
                    Image(systemName: entry.prayer.symbol)
                    Text("Prayer Warrior").lineLimit(1).minimumScaleFactor(0.8)
                }
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(gold)
                .widgetAccentable()

                Spacer(minLength: 0)
                Text(entry.prayer.title)
                    .font(.system(size: medium ? 27 : 23, weight: .semibold, design: .serif))
                    .lineLimit(2)
                    .minimumScaleFactor(0.7)
                    .foregroundStyle(ivory)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Spacer(minLength: 0)

                HStack(spacing: 6) {
                    Text("Pray now")
                    Image(systemName: "arrow.right")
                }
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(gold)
            }
            if medium {
                Crucifix().foregroundStyle(gold).frame(width: 88, height: 88)
            }
        }
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private var content: some View {
        switch family {
        case .accessoryInline:
            Label(entry.prayer.title, systemImage: entry.prayer.symbol)
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                Image(systemName: entry.prayer.symbol).font(.title2)
            }
            .accessibilityLabel(entry.prayer.title)
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 1) {
                Label("Prayer Warrior", systemImage: entry.prayer.symbol)
                    .font(.caption).widgetAccentable()
                Text(entry.prayer.title).font(.headline).lineLimit(2).minimumScaleFactor(0.8)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        default:
            if #available(iOSApplicationExtension 17.0, *) {
                home
            } else {
                home.padding(15).background(background)
            }
        }
    }

    var body: some View {
        Group {
            if #available(iOSApplicationExtension 17.0, *) {
                content.containerBackground(for: .widget) { background }
            } else {
                content
            }
        }
        .widgetURL(entry.prayer.url)
        .accessibilityHint("Open \(entry.prayer.title) in Prayer Warrior")
    }
}

@main
struct PrayerWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PrayerWarrior.PrayerWidget", provider: PrayerProvider()) { entry in
            PrayerView(entry: entry)
        }
        .configurationDisplayName("Prayer for this hour")
        .description("Open a prayer for the time of day, from morning to night.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryInline, .accessoryCircular, .accessoryRectangular])
    }
}
