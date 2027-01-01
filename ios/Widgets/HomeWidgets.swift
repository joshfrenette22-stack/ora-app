import AppIntents
import SwiftUI
import WidgetKit

// MARK: Today (small)

struct TodayView: View {
    let entry: BookEntry
    var body: some View {
        Page {
            if let day = entry.day {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(spacing: 7) {
                        Circle().fill(Ink.liturgical(day.color)).frame(width: 9, height: 9)
                            .accessibilityLabel("\(day.color) vestments")
                        Caps(entry.dateLine, size: 11.5, color: Ink.red).widgetAccentable()
                    }
                    Text(day.name).font(.text(23)).lineSpacing(-3).lineLimit(3).minimumScaleFactor(0.85)
                        .foregroundStyle(day.isSolemnity ? Ink.red : Ink.ink)
                        .padding(.top, 8)
                    Spacer(minLength: 4)
                    Rubric(day.underline).lineLimit(2)
                }
            } else {
                VStack(alignment: .leading, spacing: 6) {
                    smallCaps("Prayer Warrior", size: 19)
                    Spacer(minLength: 0)
                    Rubric("Open the book once to fill this in.")
                }
            }
        }
        .widgetURL(Config.link("/"))
    }
}

struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "Today", provider: BookTimeline()) { TodayView(entry: $0) }
            .configurationDisplayName("Today")
            .description("The date, the feast or saint, and the season.")
            .supportedFamilies([.systemSmall])
            .contentMarginsDisabled()
    }
}

// MARK: Prayer for this hour (medium)

struct HourView: View {
    let entry: BookEntry
    var body: some View {
        let time = entry.time
        let kept = entry.day != nil
        // From Easter to Pentecost the Regina Caeli takes the Angelus's place at noon.
        let regina = time == .noon && (entry.day?.label.lowercased().contains("easter") ?? false)
        Page {
            HStack(alignment: .top, spacing: 14) {
                Plate(name: kept ? time.plate : "lectern").frame(width: 86)
                VStack(alignment: .leading, spacing: 0) {
                    Rubric(kept ? "Suggested for this hour" : "Before the first visit")
                    smallCaps(kept ? (regina ? "The Regina Caeli" : time.title) : "Prayer Warrior", size: 25)
                        .lineLimit(2).minimumScaleFactor(0.8).padding(.top, 3)
                    Text(kept ? (regina ? "In place of the Angelus until Pentecost." : time.line) : "Open the book once to fill this in.")
                        .font(.text(16)).lineLimit(2).padding(.top, 2)
                    Spacer(minLength: 4)
                    Onward(word: kept ? "Begin" : "Open")
                }
                Spacer(minLength: 0)
            }
        }
        .widgetURL(Config.link(kept ? (regina ? "/devotions#regina" : time.path) : "/"))
    }
}

struct HourWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "Hour", provider: BookTimeline()) { HourView(entry: $0) }
            .configurationDisplayName("Prayer for this hour")
            .description("The prayer the book puts forward now.")
            .supportedFamilies([.systemMedium])
            .contentMarginsDisabled()
    }
}

// MARK: Your day (medium, ticked from the widget)

struct ToggleTick: AppIntent {
    static var title: LocalizedStringResource = "Tick a prayer"
    static var description = IntentDescription("Marks one of the day's four prayers as prayed, or clears it.")
    @Parameter(title: "Prayer") var key: String
    init() {}
    init(key: String) { self.key = key }
    func perform() async throws -> some IntentResult {
        Ticks.toggle(key)
        return .result()
    }
}

struct YourDayView: View {
    let entry: BookEntry

    private var count: String {
        switch entry.done.intersection(Ticks.keys.map(\.key)).count {
        case 0: "None prayed yet"
        case 1: "One of four prayed"
        case 2: "Two of four prayed"
        case 3: "Three of four prayed"
        default: "All four prayed"
        }
    }

    private func sub(_ key: String) -> String {
        if entry.done.contains(key) { return "Prayed" }
        switch key {
        case "readings": return entry.day.map { $0.gospelCite.isEmpty ? "Today’s Mass" : $0.gospelCite } ?? "Today’s Mass"
        case "rosary": return mysteries(on: entry.date)
        case "hours":
            switch entry.time { case .morning: return "Morning Prayer"; case .night: return "Night Prayer"; default: return "Evening Prayer" }
        default: return "Your choice"
        }
    }

    var body: some View {
        Page {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline) {
                    smallCaps("Your Day", size: 19)
                    Spacer()
                    Rubric(count)
                }
                Rectangle().fill(Ink.red).frame(height: 1).padding(.top, 4).widgetAccentable()
                Grid(alignment: .leading, horizontalSpacing: 12, verticalSpacing: 10) {
                    ForEach(0..<2, id: \.self) { row in
                        GridRow {
                            ForEach(0..<2, id: \.self) { col in
                                let item = Ticks.keys[row * 2 + col]
                                let on = entry.done.contains(item.key)
                                Button(intent: ToggleTick(key: item.key)) {
                                    HStack(spacing: 9) {
                                        ZStack {
                                            Rectangle().stroke(Ink.ink, lineWidth: 1.5)
                                            if on { Pattee().fill(Ink.red).frame(width: 13, height: 13).widgetAccentable() }
                                        }
                                        .frame(width: 26, height: 26)
                                        VStack(alignment: .leading, spacing: -1) {
                                            Text(item.name).font(.text(17)).lineLimit(1).minimumScaleFactor(0.85)
                                            Text(sub(item.key)).font(.rubric(13.5)).foregroundStyle(Ink.soft).lineLimit(1)
                                        }
                                        Spacer(minLength: 0)
                                    }
                                    .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                                .accessibilityLabel("\(item.name), \(on ? "prayed" : "not yet prayed")")
                            }
                        }
                    }
                }
                .padding(.top, 11)
                Spacer(minLength: 0)
            }
        }
        .widgetURL(Config.link("/"))
    }
}

struct YourDayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YourDay", provider: BookTimeline()) { YourDayView(entry: $0) }
            .configurationDisplayName("Your day")
            .description("The four things to pray today. Tap a box to tick it.")
            .supportedFamilies([.systemMedium])
            .contentMarginsDisabled()
    }
}

// MARK: Today's Gospel (large)

struct GospelView: View {
    let entry: BookEntry
    var body: some View {
        Page {
            if let day = entry.day, !day.gospelText.isEmpty {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(alignment: .firstTextBaseline) {
                        Caps("Today’s Gospel", color: Ink.red).widgetAccentable()
                        Spacer()
                        Text(day.gospelCite.replacingOccurrences(of: "-", with: "–")).font(.bold(16)).foregroundStyle(Ink.red).widgetAccentable()
                    }
                    Rubric(day.gospelTitle.hasSuffix(".") ? day.gospelTitle : day.gospelTitle + ".", size: 15.5).lineLimit(2).padding(.top, 2)
                    // A widget cannot wrap lines round a dropped letter, so the red
                    // initial stands on the first line instead.
                    (Text(String(day.gospelText.prefix(1))).font(.uncial(30)).foregroundColor(Ink.red)
                        + Text(String(day.gospelText.dropFirst())).font(.text(19.5)))
                        .lineSpacing(1.5).padding(.top, 6)
                        .frame(maxHeight: .infinity, alignment: .top)
                    if !day.source.isEmpty { Text(day.source).font(.rubric(11)).foregroundStyle(Ink.soft).lineLimit(1).padding(.bottom, 4) }
                    Divider()
                    HStack {
                        Link(destination: Config.link("/readings")) { Onward(word: "Read on", color: Ink.ink) }
                        Spacer()
                        Link(destination: Config.link("/readings?listen=1")) {
                            HStack(spacing: 6) {
                                Image(systemName: "play.fill").font(.system(size: 9)).foregroundStyle(Ink.red)
                                Caps("Listen", color: Ink.red)
                            }
                            .widgetAccentable()
                        }
                    }
                    .padding(.top, 9)
                }
            } else {
                VStack(alignment: .leading, spacing: 8) {
                    Caps("Today’s Gospel", color: Ink.red)
                    smallCaps("Prayer Warrior", size: 25)
                    Text("Open the book once to fill this in.").font(.text(17))
                    Spacer(minLength: 0)
                    Divider()
                }
            }
        }
        .widgetURL(Config.link("/readings"))
    }
}

struct GospelWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "Gospel", provider: BookTimeline()) { GospelView(entry: $0) }
            .configurationDisplayName("Today’s Gospel")
            .description("The citation and opening lines of the day’s Gospel.")
            .supportedFamilies([.systemLarge])
            .contentMarginsDisabled()
    }
}
