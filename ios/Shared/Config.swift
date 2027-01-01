import Foundation

/// The few things to change when the app's address or ids change.
enum Config {
    /// The web app's address. Keep it the same as WKAppBoundDomains in project.yml.
    static let siteHost = "ora-app-theta.vercel.app"
    static var site: URL { URL(string: "https://\(siteHost)")! }

    /// Shared by the app and its widgets. Keep it the same as the entitlements in project.yml.
    static let appGroup = "group.app.prayerwarrior"

    /// What a widget opens: prayerwarrior://open?path=/readings
    static let scheme = "prayerwarrior"

    static func link(_ path: String) -> URL {
        var parts = URLComponents()
        parts.scheme = scheme
        parts.host = "open"
        parts.queryItems = [URLQueryItem(name: "path", value: path)]
        return parts.url!
    }

    /// The page a widget link asks for, or nil if the link is not ours.
    static func page(for link: URL) -> URL? {
        guard link.scheme == scheme,
              let path = URLComponents(url: link, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "path" })?.value,
              path.hasPrefix("/"), !path.hasPrefix("//") else { return nil }
        return URL(string: path, relativeTo: site)?.absoluteURL
    }
}
