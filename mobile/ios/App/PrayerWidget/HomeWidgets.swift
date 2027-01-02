import AppIntents
import SwiftUI
import WidgetKit

struct TodayView: View {
    let entry: BookEntry
    var body: some View {
        Page {
            if let day = entry.day {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(spacing: 7) {
                        Circle().fill(Ink.liturgical(day.color)).frame(width: 9, height: 9)
                            .accessibilityLabel("\(day.color) vestments")
                        Caps(entry.dateLine, size: 11.5, color: Ink.red)
                            .lineLimit(1).minimumScaleFactor(0.8).widgetAccentable()
                    }
                    Text(entry.displayName).font(.text(23)).lineLimit(3).minimumScaleFactor(0.74)
                        .foregroundStyle(day.isSolemnity ? Ink.red : Ink.ink)
                        .padding(.top, 7)
                    Spacer(minLength: 3)
                    Rubric(day.underline).lineLimit(2).minimumScaleFactor(0.82).layoutPriority(1)
                }
            } else {
                FirstVisit(visited: entry.visited)
            }
        }
        .widgetURL(Config.link(.today))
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

struct HourView: View {
    let entry: BookEntry

    var body: some View {
        let time = entry.time
        let regina = time == .noon && entry.regina
        Page {
            HStack(alignment: .top, spacing: 14) {
                Plate(name: entry.visited ? time.plate : "lectern").frame(width: 86)
                if entry.visited {
                    VStack(alignment: .leading, spacing: 0) {
                        Rubric("Suggested for this hour").lineLimit(1).minimumScaleFactor(0.84)
                        smallCaps(regina ? "The Regina Caeli" : time.title, size: 25)
                            .lineLimit(2).minimumScaleFactor(0.78).padding(.top, 3)
                        Text(regina ? "In place of the Angelus until Pentecost." : time.line)
                            .font(.text(16)).lineLimit(2).minimumScaleFactor(0.82).padding(.top, 2)
                        Spacer(minLength: 3)
                        Onward(word: "Begin")
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                } else {
                    FirstVisit()
                }
            }
        }
        .widgetURL(Config.link(entry.visited ? time.destination(regina: regina) : .today))
    }
}

struct HourWidget: Widget {
    var body: some WidgetConfiguration {
        // Keep the identifier of the original Prayer for this hour widget.
        StaticConfiguration(kind: "PrayerWarrior.PrayerWidget", provider: BookTimeline()) { HourView(entry: $0) }
            .configurationDisplayName("Prayer for this hour")
            .description("The prayer the app puts forward now.")
            .supportedFamilies([.systemMedium])
            .contentMarginsDisabled()
    }
}

struct ToggleTick: AppIntent {
    static var title: LocalizedStringResource = "Check off a prayer"
    static var description = IntentDescription("Marks one of the day’s four prayers as prayed, or clears it.")
    static var isDiscoverable: Bool { false }

    @Parameter(title: "Prayer") var key: String
    @Parameter(title: "Day") var iso: String
    init() {}
    init(key: String, iso: String) {
        self.key = key
        self.iso = iso
    }
    func perform() async throws -> some IntentResult {
        // A tap on a stale pre-midnight view must never change the next day.
        if iso == DayStore.iso(), Ticks.keys.contains(where: { $0.key == key }) {
            Ticks.toggle(key, iso: iso)
        }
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
        case "hours": return TimeOfDay.office(at: entry.date)
        default: return "Your choice"
        }
    }

    private func label(key: String, name: String) -> some View {
        HStack(spacing: 8) {
            ZStack {
                Rectangle().stroke(Ink.ink, lineWidth: 1.5)
                if entry.done.contains(key) { Pattee().fill(Ink.red).frame(width: 15, height: 15).widgetAccentable() }
            }
            .frame(width: 26, height: 26)
            VStack(alignment: .leading, spacing: -1) {
                Text(name).font(.text(17)).lineLimit(1).minimumScaleFactor(0.8)
                Text(sub(key)).font(.rubric(13.5)).foregroundStyle(Ink.soft).lineLimit(1).minimumScaleFactor(0.84)
            }
        }
        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(name), \(entry.done.contains(key) ? "prayed" : "not yet prayed")")
    }

    var body: some View {
        Page {
            if entry.visited {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(alignment: .firstTextBaseline) {
                        smallCaps("Your Day", size: 19)
                        Spacer()
                        Rubric(count)
                    }
                    Rectangle().fill(Ink.red).frame(height: 1).padding(.top, 3).widgetAccentable()
                    Spacer(minLength: 0)
                    ForEach(0..<2, id: \.self) { row in
                        HStack(spacing: 10) {
                            ForEach(0..<2, id: \.self) { col in
                                let item = Ticks.keys[row * 2 + col]
                                if #available(iOSApplicationExtension 17, *) {
                                    Button(intent: ToggleTick(key: item.key, iso: DayStore.iso(entry.date))) {
                                        label(key: item.key, name: item.name)
                                    }.buttonStyle(.plain)
                                } else {
                                    // Widget buttons arrived in iOS 17. On iOS 16 the whole
                                    // card opens Today so a prayer can be ticked there.
                                    label(key: item.key, name: item.name)
                                }
                            }
                        }
                    }
                    Spacer(minLength: 0)
                }
            } else {
                FirstVisit()
            }
        }
        .widgetURL(Config.link(.today))
    }
}

struct YourDayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YourDay", provider: BookTimeline()) { YourDayView(entry: $0) }
            .configurationDisplayName("Your day")
            .description("The four things to pray today. Tap a box to check it off on iOS 17 or later.")
            .supportedFamilies([.systemMedium])
            .contentMarginsDisabled()
    }
}

struct GospelView: View {
    let entry: BookEntry

    private func opening(_ text: String) -> Text {
        var passage = AttributedString(text)
        passage.font = Font.text(19.5)
        if let i = passage.characters.indices.firstIndex(where: { passage.characters[$0].isLetter }) {
            let initial = i..<passage.characters.index(after: i)
            passage[initial].font = Font.uncial(30)
            passage[initial].foregroundColor = Ink.red
        }
        return Text(passage)
    }

    var body: some View {
        Page {
            if let day = entry.day, !day.gospelText.isEmpty {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(alignment: .firstTextBaseline) {
                        Caps("Today’s Gospel", color: Ink.red).widgetAccentable()
                        Spacer(minLength: 6)
                        Text(day.gospelCite.replacingOccurrences(of: "-", with: "–"))
                            .font(.bold(16)).foregroundStyle(Ink.red).widgetAccentable()
                    }
                    .lineLimit(1).minimumScaleFactor(0.75)
                    Rubric(day.gospelTitle.hasSuffix(".") ? day.gospelTitle : day.gospelTitle + ".", size: 15.5)
                        .lineLimit(2).minimumScaleFactor(0.85).padding(.top, 2)
                    opening(day.gospelText)
                        .minimumScaleFactor(0.76).padding(.top, 6)
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                        .layoutPriority(-1)
                    if !day.source.isEmpty {
                        Text(day.source).font(.rubric(11)).foregroundStyle(Ink.soft)
                            .lineLimit(2).minimumScaleFactor(0.85).padding(.bottom, 3)
                    }
                    Divider().accessibilityHidden(true)
                    HStack {
                        Link(destination: Config.link(.readings)) {
                            Onward(word: "Read on", color: Ink.ink)
                                .frame(maxWidth: .infinity, minHeight: 40, alignment: .leading).contentShape(Rectangle())
                        }
                        Link(destination: Config.link(.listen)) {
                            HStack(spacing: 6) {
                                PlayMark().fill(Ink.red).frame(width: 8, height: 10).accessibilityHidden(true)
                                Caps("Listen", color: Ink.red)
                            }
                            .frame(maxWidth: .infinity, minHeight: 40, alignment: .trailing)
                            .contentShape(Rectangle()).widgetAccentable()
                        }
                    }
                    .padding(.bottom, -8)
                }
            } else {
                FirstVisit(visited: entry.visited)
            }
        }
        .widgetURL(Config.link(entry.visited ? .readings : .today))
    }
}

private struct PlayMark: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: .zero)
        path.addLine(to: CGPoint(x: rect.width, y: rect.midY))
        path.addLine(to: CGPoint(x: 0, y: rect.height))
        path.closeSubpath()
        return path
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
