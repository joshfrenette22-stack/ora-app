import SwiftUI
import WebKit
import WidgetKit

/// The web app in a web view, and the little that passes between it and the widgets.
final class Book: NSObject, ObservableObject, WKNavigationDelegate, WKScriptMessageHandler, WKUIDelegate {
    @Published var unreachable = false
    let web: WKWebView
    private var listenNext = false

    /// Runs in every page. It tells the app what is ticked in "Your day" and takes
    /// the ticks made on the widget. The record itself is the web app's
    /// (localStorage "ora-journey", see src/lib/journey.ts).
    private static let bridge = """
    (function () {
      var KEY = 'ora-journey';
      function pad(n) { return (n < 10 ? '0' : '') + n; }
      function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
      function load() { try { var s = JSON.parse(localStorage.getItem(KEY) || '{}'); return s && typeof s === 'object' ? s : {}; } catch (e) { return {}; } }
      function report() {
        var iso = today(), d = load()[iso];
        try { window.webkit.messageHandlers.book.postMessage({ kind: 'day', iso: iso, done: d && Array.isArray(d.done) ? d.done : [] }); } catch (e) {}
      }
      window.__pwApply = function (list) {
        if (!list || !list.length) { report(); return; }
        var store = load();
        list.forEach(function (t) {
          var d = store[t.iso];
          if (!d || !Array.isArray(d.done)) d = store[t.iso] = { done: [], seconds: 0 };
          var at = d.done.indexOf(t.key);
          if (t.on === '1' && at < 0) d.done.push(t.key);
          if (t.on !== '1' && at >= 0) d.done.splice(at, 1);
        });
        try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
        window.dispatchEvent(new Event('ora-journey-change'));
      };
      // Presses the page's own Listen button once it is there (the Gospel widget's "Listen").
      window.__pwListen = function () {
        var tries = 0, timer = setInterval(function () {
          var b = document.querySelector('[data-tour="listen"]');
          if (b) { clearInterval(timer); if (/Listen/.test(b.textContent || '')) b.click(); }
          else if (++tries > 40) clearInterval(timer);
        }, 250);
      };
      window.addEventListener('ora-journey-change', report);
      try { window.webkit.messageHandlers.book.postMessage({ kind: 'ready' }); } catch (e) {}
    })();
    """

    override init() {
        let config = WKWebViewConfiguration()
        config.limitsNavigationsToAppBoundDomains = true   // needed for the no-signal copy (service worker)
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.addUserScript(WKUserScript(source: Book.bridge, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        web = WKWebView(frame: .zero, configuration: config)
        super.init()
        web.configuration.userContentController.add(Weak(self), name: "book")
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true
        web.scrollView.contentInsetAdjustmentBehavior = .never   // the pages keep clear of the notch themselves
        web.isOpaque = false
        web.backgroundColor = UIColor(named: "Paper")
        web.scrollView.backgroundColor = UIColor(named: "Paper")
        web.load(URLRequest(url: Config.site))
    }

    /// A widget was tapped.
    func open(_ link: URL) {
        guard let page = Config.page(for: link) else { return }
        unreachable = false
        listenNext = page.query?.contains("listen=1") == true
        web.load(URLRequest(url: page))
    }

    func tryAgain() {
        unreachable = false
        web.load(URLRequest(url: web.url ?? Config.site))
    }

    /// The app came to the front: hand over the widget's ticks and refresh the day.
    func cameForward() {
        handOver()
        Task { _ = await DayStore.load(); WidgetCenter.shared.reloadAllTimelines() }
    }

    private func handOver() {
        let waiting = Ticks.takeWaiting()
        guard let data = try? JSONSerialization.data(withJSONObject: waiting), let json = String(data: data, encoding: .utf8) else { return }
        web.evaluateJavaScript("window.__pwApply && window.__pwApply(\(json))") { _, error in
            if error != nil { Ticks.putBack(waiting) }   // the page was not ready: keep them for next time
        }
    }

    // MARK: messages from the page

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.host == Config.siteHost,
              let body = message.body as? [String: Any], let kind = body["kind"] as? String else { return }
        switch kind {
        case "ready":
            handOver()
            if listenNext { listenNext = false; web.evaluateJavaScript("window.__pwListen && window.__pwListen()") }
        case "day":
            guard let iso = body["iso"] as? String, let done = body["done"] as? [String] else { return }
            let known = Set(Ticks.keys.map(\.key))
            Ticks.set(done.filter(known.contains), iso: iso)
            WidgetCenter.shared.reloadTimelines(ofKind: "YourDay")
        default: break
        }
    }

    // MARK: where links go

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        // Our own pages stay in the book. Everything else (mail, other sites) opens outside it.
        if url.host == Config.siteHost || url.scheme == "about" || url.scheme == "blob" || url.scheme == "data" { return decisionHandler(.allow) }
        if action.targetFrame?.isMainFrame == false, ["http", "https"].contains(url.scheme ?? "") { return decisionHandler(.allow) }
        if ["http", "https", "mailto", "tel", "sms"].contains(url.scheme ?? "") { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }

    /// A link that asks for a new window opens outside the book.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url {
            if url.host == Config.siteHost { webView.load(action.request) } else { UIApplication.shared.open(url) }
        }
        return nil
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let code = (error as NSError).code
        if code == NSURLErrorCancelled || code == 102 { return }   // 102: we sent the link outside ourselves
        unreachable = true
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { unreachable = false }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
}

/// The web view holds its message handler strongly; this keeps that from holding the Book.
private final class Weak: NSObject, WKScriptMessageHandler {
    weak var book: Book?
    init(_ book: Book) { self.book = book }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        book?.userContentController(controller, didReceive: message)
    }
}

struct BookView: View {
    @ObservedObject var book: Book

    var body: some View {
        ZStack {
            WebPage(web: book.web)
            if book.unreachable {
                VStack(spacing: 14) {
                    Text("✠").font(.custom("EBGaramond-Medium", size: 26)).foregroundStyle(Color("Red"))
                    Text("The book couldn’t be opened").font(.custom("EBGaramond-SemiBold", size: 26)).foregroundStyle(Color("Ink"))
                    Text("Check your connection, then try again.").font(.custom("EBGaramond-Medium", size: 19)).foregroundStyle(Color("Soft"))
                    Button("Try again") { book.tryAgain() }
                        .font(.custom("EBGaramond-SemiBold", size: 17)).textCase(.uppercase).kerning(1.6)
                        .foregroundStyle(Color("Ink")).padding(.horizontal, 22).padding(.vertical, 11)
                        .overlay(Rectangle().stroke(Color("Ink"), lineWidth: 1.5))
                }
                .multilineTextAlignment(.center).padding(32)
                .frame(maxWidth: .infinity, maxHeight: .infinity).background(Color("Paper"))
            }
        }
    }
}

private struct WebPage: UIViewRepresentable {
    let web: WKWebView
    func makeUIView(context: Context) -> WKWebView { web }
    func updateUIView(_ view: WKWebView, context: Context) {}
}
