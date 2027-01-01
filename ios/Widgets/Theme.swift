import SwiftUI
import WidgetKit

/// The missal's two inks and its type, for the widgets. The colours are in
/// Shared/Assets.xcassets with a light and a dark value each.
enum Ink {
    static let paper = Color("Paper"), ink = Color("Ink"), soft = Color("Soft"), red = Color("Red")
    static func liturgical(_ name: String) -> Color {
        switch name.lowercased() {
        case "violet", "purple": Color("LitViolet")
        case "red": red
        case "rose": Color("LitRose")
        case "green": Color("LitGreen")
        default: Color("LitWhite")   // white and festal days: gold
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
    var body: some View { Text(text.uppercased()).font(.bold(size)).kerning(size * 0.14).foregroundStyle(color) }
}

/// A heading in capitals and small capitals. The font file has no small capitals of
/// its own, so the lower-case letters are set as smaller capitals.
func smallCaps(_ string: String, size: CGFloat) -> Text {
    var out = Text("")
    var run = "", runIsSmall = false
    func flush() {
        guard !run.isEmpty else { return }
        out = out + Text(runIsSmall ? run.uppercased() : run).font(.bold(runIsSmall ? size * 0.8 : size))
        run = ""
    }
    for ch in string {
        let small = ch.isLowercase
        if small != runIsSmall { flush(); runIsSmall = small }
        run.append(ch)
    }
    flush()
    return out.kerning(size * 0.04)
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
    var body: some View {
        Image("plate-\(name)").renderingMode(.template).resizable().scaledToFit()
            .foregroundStyle(Ink.ink)
            .padding(3)
            .frame(maxHeight: .infinity)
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
            .padding(EdgeInsets(top: 16, leading: 17, bottom: 15, trailing: 17))
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .overlay(ContainerRelativeShape().inset(by: 6).stroke(Ink.ink.opacity(0.85), lineWidth: 1))
            .foregroundStyle(Ink.ink)
            .containerBackground(Ink.paper, for: .widget)
    }
}

/// "Begin ›", "Read on ›"
struct Onward: View {
    let word: String; var color: Color = Ink.red
    var body: some View {
        HStack(spacing: 5) {
            Caps(word, color: color)
            Image(systemName: "chevron.right").font(.system(size: 9, weight: .bold)).foregroundStyle(color)
        }
        .widgetAccentable()
    }
}
