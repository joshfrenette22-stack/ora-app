// xcrun swiftc App/App/AccountLinks.swift DataTests/AccountLinksTests.swift -o DerivedData/account-tests
import Foundation

@main
struct AccountLinksTests {
    static func main() {
        // The reference vector from RFC 7636, Appendix B.
        let reference = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
        precondition(AccountPKCE.challenge(for: reference) == "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM")
        let verifiers = (0..<32).compactMap { _ in AccountPKCE.verifier() }
        precondition(Set(verifiers).count == 32)
        for value in verifiers {
            precondition(value.utf8.count == 43 && !value.contains("="))
            let stored = try! JSONEncoder().encode(value)
            precondition(String(data: stored, encoding: .utf8) == "\"" + value + "\"")
        }
        print("PASS native PKCE vector, random verifier format and storage encoding")
        let endpoint = "https://uncflxmdzoiqyfmoumpc.supabase.co/auth/v1/authorize"
        let callback = "com.joshfrenette.prayerwarrior://auth/callback"
        let redirect = "com.joshfrenette.prayerwarrior%3A%2F%2Fauth%2Fcallback"
        let challenge = String(repeating: "a", count: 41) + "_-"
        let valid = endpoint + "?provider=google&redirect_to=" + redirect
            + "&code_challenge=" + challenge + "&code_challenge_method=s256"
        for provider in ["apple", "google"] {
            let input = valid.replacingOccurrences(of: "google", with: provider)
            let request = AccountLinks.start(input)!
            let items = URLComponents(url: request, resolvingAgainstBaseURL: false)!.queryItems!
            precondition(items.contains(URLQueryItem(name: "redirect_to", value: callback)))
            precondition(items.contains(URLQueryItem(name: "provider", value: provider)))
            precondition(items.contains(URLQueryItem(name: "code_challenge", value: challenge)))
        }
        for (old, replacement) in [
            ("https:", "http:"), ("https://", "https://somebody@"), (".co/", ".co:8080/"),
            (".co/", ".co.example.org/"), ("authorize?", "authorize/other?"), ("google", "github"),
            ("google", "apple&provider=google"), ("google", "apple&%70rovider=google"),
            ("s256", "plain"), ("s256", "s256#fragment"), ("s256", "s256&scope=other"),
            (challenge, String(repeating: "a", count: 42)), (challenge, challenge + "="),
            (challenge, String(repeating: "!", count: 43)), (redirect, redirect + "%2Fmore")
        ] {
            precondition(AccountLinks.start(valid.replacingOccurrences(of: old, with: replacement)) == nil)
        }
        let safe = callback + "?code=abc_01-02.31~"
        precondition(AccountLinks.finish(URL(string: safe)!) == safe)
        let error = callback + "?error=access_denied"
        precondition(AccountLinks.finish(URL(string: error + "&error_description=Private&error_code=bad")!) == error)
        for invalid in [safe + "&code=x", safe + "&error=x", safe + "&other=x", safe + "#token=x",
                        callback + "?code=", callback + "?code=x%0A", callback + "?code=abc%26token",
                        callback + "?code=" + String(repeating: "a", count: 513),
                        callback + "?access_token=abc", callback + "#access_token=x",
                        callback + "?error=denied&access_token=abc", callback + "/extra?code=abc",
                        "com.joshfrenette.prayerwarrior://user@auth/callback?code=abc",
                        "com.joshfrenette.prayerwarrior://auth:80/callback?code=abc",
                        "prayerwarrior://auth/callback?code=abc"] {
            precondition(AccountLinks.finish(URL(string: invalid)!) == nil)
        }
        print("PASS Google and Apple requests, exact PKCE redirects, rejected malformed or mixed callbacks")
    }
}
