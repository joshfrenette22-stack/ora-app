package com.joshfrenette.prayerwarrior;

import java.net.URI;
import java.net.URLDecoder;
import java.util.HashMap;
import java.util.Map;

/** Only the app's PKCE exchange is allowed through the account bridge. */
final class AccountLinks {
    static final String SCHEME = "com.joshfrenette.prayerwarrior";
    static final String CALLBACK = SCHEME + "://auth/callback";
    static final String AUTHORIZE = "https://uncflxmdzoiqyfmoumpc.supabase.co/auth/v1/authorize";

    private AccountLinks() {}

    // Match the entire raw prefix, including path and delimiter. Do not let a
    // different browser interpretation of an escaped host/path bypass checks.
    private static Map<String, String> query(String url, String prefix) {
        if (url == null || url.length() > 4096 || !url.startsWith(prefix + "?")) return null;
        try {
            URI uri = new URI(url);
            if (uri.getRawFragment() != null || uri.getRawQuery() == null) return null;
            Map<String, String> params = new HashMap<>();
            for (String pair : uri.getRawQuery().split("&", -1)) {
                int sep = pair.indexOf('=');
                if (sep <= 0) return null;
                String name = pair.substring(0, sep);
                String value = URLDecoder.decode(pair.substring(sep + 1), "UTF-8");
                if (value.isEmpty() || params.put(name, value) != null) return null;
            }
            return params;
        } catch (Exception malformed) {
            return null;
        }
    }

    static boolean allowsStart(String url) {
        Map<String, String> q = query(url, AUTHORIZE);
        if (q == null || q.size() != 4) return false;
        String provider = q.get("provider");
        String method = q.get("code_challenge_method");
        return ("apple".equals(provider) || "google".equals(provider))
                && CALLBACK.equals(q.get("redirect_to"))
                && ("S256".equals(method) || "s256".equals(method))
                && q.getOrDefault("code_challenge", "").matches("[A-Za-z0-9_-]{43}");
    }

    static boolean allowsReturn(String url) {
        Map<String, String> q = query(url, CALLBACK);
        if (q == null) return false;
        if (q.containsKey("code")) {
            return q.size() == 1 && q.get("code").matches("[A-Za-z0-9._~-]{1,1024}");
        }
        if (!q.getOrDefault("error", "").matches("[A-Za-z0-9_-]{1,128}")) return false;
        for (String key : q.keySet()) {
            if (!"error".equals(key) && !"error_code".equals(key) && !"error_description".equals(key)) return false;
        }
        return true;
    }
}
