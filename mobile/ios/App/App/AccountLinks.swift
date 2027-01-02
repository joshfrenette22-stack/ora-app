import CryptoKit
import Foundation
import Security

/// The hosted provider handles passwords. Only a one-time PKCE code may
/// return to the app, and it is exchanged by the client that began sign-in.
enum AccountLinks {
    static let scheme = "com.joshfrenette.prayerwarrior"
    private static let callback = scheme + "://auth/callback"
    private static let authorize = "https://uncflxmdzoiqyfmoumpc.supabase.co/auth/v1/authorize"

    private static func parameters(_ raw: String) -> [String: String]? {
        // Treat input as data, never as a second URL or path.
        guard !raw.isEmpty, let parsed = URLComponents(string: "?" + raw),
              parsed.fragment == nil, let items = parsed.queryItems else { return nil }
        var result: [String: String] = [:]
        for item in items {
            guard let value = item.value, !value.isEmpty, result[item.name] == nil else { return nil }
            result[item.name] = value
        }
        return result
    }

    static func start(_ raw: String) -> URL? {
        let prefix = authorize + "?"
        guard raw.utf8.count <= 2048, raw.hasPrefix(prefix),
              let fields = parameters(String(raw.dropFirst(prefix.count))), fields.count == 4,
              let provider = fields["provider"], ["apple", "google"].contains(provider),
              fields["redirect_to"] == callback,
              let challenge = fields["code_challenge"], challenge.utf8.count == 43,
              challenge.range(of: "^[A-Za-z0-9_-]{43}$", options: .regularExpression) != nil,
              fields["code_challenge_method"]?.lowercased() == "s256"
        else { return nil }

        // Rebuild from the expected values instead of forwarding user input.
        var components = URLComponents(string: authorize)
        components?.queryItems = [
            URLQueryItem(name: "provider", value: provider),
            URLQueryItem(name: "redirect_to", value: callback),
            URLQueryItem(name: "code_challenge", value: challenge),
            URLQueryItem(name: "code_challenge_method", value: "s256")
        ]
        return components?.url
    }

    static func finish(_ url: URL) -> String? {
        let raw = url.absoluteString
        let prefix = callback + "?"
        guard raw.utf8.count <= 4096, raw.hasPrefix(prefix),
              let fields = parameters(String(raw.dropFirst(prefix.count))) else { return nil }
        if let code = fields["code"], fields.count == 1, code.utf8.count <= 512,
           code.range(of: #"\A[A-Za-z0-9._~-]+\z"#, options: .regularExpression) != nil {
            return prefix + "code=" + code
        }
        guard let error = fields["error"],
              Set(fields.keys).isSubset(of: ["error", "error_code", "error_description"]) else { return nil }
        // Never pass back provider diagnostics, which can include personal data.
        return prefix + "error=" + (error == "access_denied" ? "access_denied" : "sign_in_failed")
    }
}

/// Use native randomness and hashing even when a custom-scheme web view
/// lacks Web Crypto. Never fall back to a plain-text challenge.
enum AccountPKCE {
    private static func encode(_ data: Data) -> String {
        data.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }

    static func verifier() -> String? {
        var bytes = [UInt8](repeating: 0, count: 32)
        guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else { return nil }
        return encode(Data(bytes))
    }

    static func challenge(for verifier: String) -> String {
        encode(Data(SHA256.hash(data: Data(verifier.utf8))))
    }
}
