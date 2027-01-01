import ImageIO
import SwiftUI
import WidgetKit

/// The missal's two inks and its type, for the widgets. The colours are in
/// PrayerWidget/Assets.xcassets with a light and a dark value each.
enum Ink {
    static let paper = Color("Paper"), ink = Color("Ink"), soft = Color("Soft"), red = Color("Red")
    static func liturgical(_ name: String) -> Color {
        switch name.lowercased() {
        case "violet", "purple": Color("LitViolet")
        case "red": red
        case "rose": Color("LitRose")
        case "green": Color("LitGreen")
        default: Color("LitWhite")
        }
    }
}

extension Font {
    static func text(_ size: CGFloat) -> Font { .custom("EBGaramond-Medium", fixedSize: size) }
    static func bold(_ size: CGFloat) -> Font { .custom("EBGaramond-SemiBold", fixedSize: size) }
    static func rubric(_ size: CGFloat) -> Font { .custom("EBGaramond-Italic", fixedSize: size) }
    static func uncial(_ size: CGFloat) -> Font { .custom("UncialAntiqua-Regular", fixedSize: size) }
}

/// Red italic, as a missal sets its directions.
struct Rubric: View {
    let text: String; var size: CGFloat = 15
    init(_ text: String, size: CGFloat = 15) { self.text = text; self.size = size }
    var body: some View { Text(text).font(.rubric(size)).foregroundStyle(Ink.red).widgetAccentable() }
}

/// Small spaced capitals: labels such as TODAY'S GOSPEL and BEGIN.
struct Caps: View {
    let text: String; var size: CGFloat = 12; var color: Color = Ink.ink
    init(_ text: String, size: CGFloat = 12, color: Color = Ink.ink) { self.text = text; self.size = size; self.color = color }
    var body: some View { Text(text.uppercased()).font(.bold(size)).kerning(size * 0.14).foregroundStyle(color).accessibilityLabel(text) }
}

/// A heading in capitals and small capitals. The font file has no small capitals of
/// its own, so the lower-case letters are set as smaller capitals.
func smallCaps(_ string: String, size: CGFloat) -> Text {
    var out = AttributedString()
    var run = "", runIsSmall = false
    func flush() {
        guard !run.isEmpty else { return }
        var part = AttributedString(runIsSmall ? run.uppercased() : run)
        part.font = Font.bold(runIsSmall ? size * 0.8 : size)
        out.append(part)
        run = ""
    }
    for ch in string {
        let small = ch.isLowercase
        if small != runIsSmall { flush(); runIsSmall = small }
        run.append(ch)
    }
    flush()
    return Text(out).kerning(size * 0.04).accessibilityLabel(Text(string))
}

/// The cross pattée, from the web app's Missal.tsx (drawn on a 24 by 24 square).
struct Pattee: Shape {
    func path(in rect: CGRect) -> Path {
        let pts: [(CGFloat, CGFloat)] = [(9, 2), (15, 2), (13.5, 10.5), (22, 9), (22, 15), (13.5, 13.5), (15, 22), (9, 22), (10.5, 13.5), (2, 15), (2, 9), (10.5, 10.5)]
        var p = Path()
        for (i, pt) in pts.enumerated() {
            let at = CGPoint(x: rect.minX + pt.0 / 24 * rect.width, y: rect.minY + pt.1 / 24 * rect.height)
            if i == 0 { p.move(to: at) } else { p.addLine(to: at) }
        }
        p.closeSubpath()
        return p
    }
}

/// A red rule with the cross in the middle.
struct Divider: View {
    var body: some View {
        HStack(spacing: 10) {
            Rectangle().frame(height: 1)
            Pattee().frame(width: 11, height: 11)
            Rectangle().frame(height: 1)
        }
        .foregroundStyle(Ink.red).widgetAccentable()
    }
}

/// An engraving in its ruled frame. The plates are black ink on nothing, so they
/// take the ink colour and turn light when the phone is dark.
struct Plate: View {
    let name: String
    // The same transparent PNGs are bundled on both platforms. Decode the
    // file directly rather than asking the asset catalog to resolve its name.
    private var engraving: CGImage? {
        guard let url = Bundle.main.url(forResource: name, withExtension: "png"),
              let source = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
        return CGImageSourceCreateThumbnailAtIndex(source, 0, [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceThumbnailMaxPixelSize: 420
        ] as CFDictionary)
    }

    var body: some View {
        Group {
            if let engraving {
                Image(decorative: engraving, scale: 3).renderingMode(.template).resizable().scaledToFit()
            } else {
                Pattee().frame(width: 36, height: 36)
            }
        }
            .foregroundStyle(Ink.ink)
            .padding(3)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .overlay(Rectangle().stroke(Ink.ink, lineWidth: 1))
            .accessibilityHidden(true)
    }
}

/// The page every Home Screen widget is set on: paper, with a thin ruled line
/// inside the corners Apple rounds.
struct Page<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        content
            .padding(EdgeInsets(top: 16, leading: 17, bottom: 16, trailing: 17))
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .overlay(ContainerRelativeShape().inset(by: 6).stroke(Ink.ink, lineWidth: 1))
            .foregroundStyle(Ink.ink)
            .missalBackground(Ink.paper)
    }
}

/// "Begin ›", "Read on ›"
struct Onward: View {
    let word: String; var color: Color = Ink.red
    var body: some View {
        HStack(spacing: 5) {
            Caps(word, color: color)
            Text("›").font(.bold(16)).foregroundStyle(color).accessibilityHidden(true)
        }
        .widgetAccentable()
    }
}

extension View {
    @ViewBuilder func missalBackground(_ color: Color) -> some View {
        if #available(iOSApplicationExtension 17, *) {
            containerBackground(color, for: .widget)
        } else {
            background(color)
        }
    }
}

struct FirstVisit: View {
    static let prompt = "Open the book once to fill this in."
    static let description = "Prayer Warrior. " + prompt
    var visited = false

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            smallCaps("Prayer Warrior", size: 19)
            Spacer(minLength: 0)
            Rubric(visited ? "Open the book with a connection to refresh today." : Self.prompt)
                .minimumScaleFactor(0.85)
        }
    }
}
