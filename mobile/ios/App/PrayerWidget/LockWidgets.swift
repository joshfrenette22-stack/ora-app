import SwiftUI
import WidgetKit

struct FeastLineView: View {
    let entry: BookEntry
    var body: some View {
        if let day = entry.day {
            Label("\(day.shortName) · \(day.underline)", systemImage: "cross.fill")
        } else {
            Label(entry.visited ? "Open Prayer Warrior to refresh" : FirstVisit.description, systemImage: "book.closed")
        }
    }
}

struct FeastLineWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "FeastLine", provider: BookTimeline()) {
            FeastLineView(entry: $0).missalBackground(.clear).widgetURL(Config.link(.today))
        }
        .configurationDisplayName("Feast line")
        .description("The feast or saint and the season, above the clock.")
        .supportedFamilies([.accessoryInline])
    }
}

struct NextPrayerView: View {
    let entry: BookEntry
    var body: some View {
        let next = TimeOfDay.next(after: entry.date)
        let regina = next.time == .noon && entry.regina
        let title = regina ? "The Regina Caeli" : next.time.title
        let name = regina ? "Regina" : next.time == .three ? "Mercy" : next.time.rawValue
        ZStack {
            AccessoryWidgetBackground()
            if entry.visited {
                VStack(spacing: 0) {
                    Image(systemName: next.time.symbol).font(.system(size: 11, weight: .semibold))
                    Text(next.now ? "Now" : next.time.prayAt.shown)
                        .font(.system(size: next.time.prayAt.shown.count < 5 ? 19 : 16, weight: .semibold, design: .serif))
                        .minimumScaleFactor(0.7).lineLimit(1)
                    Text(name.uppercased())
                        .font(.system(size: 8, weight: .semibold)).kerning(0.8).lineLimit(1).minimumScaleFactor(0.75)
                }
                .padding(.horizontal, 4)
            } else {
                VStack(spacing: 2) {
                    Image(systemName: "book.closed")
                    Text("Open book").font(.caption2).multilineTextAlignment(.center)
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(entry.visited
                            ? (next.now ? "\(title), now" : "Next prayer: \(title) at \(next.time.prayAt.shown)")
                            : FirstVisit.description)
        .missalBackground(.clear)
        .widgetURL(Config.link(entry.visited ? next.time.destination(regina: regina) : .today))
    }
}

struct NextPrayerWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "NextPrayer", provider: BookTimeline()) { NextPrayerView(entry: $0) }
            .configurationDisplayName("Next prayer")
            .description("The next hour of prayer and its time.")
            .supportedFamilies([.accessoryCircular])
    }
}
