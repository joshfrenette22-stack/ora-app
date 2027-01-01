package com.joshfrenette.prayerwarrior;

import static org.junit.Assert.*;
import org.junit.Test;

public class AccountLinksTest {
    private static final String START = AccountLinks.AUTHORIZE + "?provider=google"
            + "&redirect_to=com.joshfrenette.prayerwarrior%3A%2F%2Fauth%2Fcallback"
            + "&code_challenge=abcdefghijklmnopqrstuvwxyz1234567890ABCDE_-&code_challenge_method=s256";
    private static final String RETURN = AccountLinks.CALLBACK + "?code=123-456";

    @Test public void normalProvidersAndPkce() {
        assertTrue(AccountLinks.allowsStart(START));
        assertTrue(AccountLinks.allowsStart(START.replace("google", "apple").replace("s256", "S256")));
        assertFalse(AccountLinks.allowsStart(START.replace("google", "github")));
        assertFalse(AccountLinks.allowsStart(START.replace("s256", "plain")));
        assertFalse(AccountLinks.allowsStart(START.replace("abc", "ab")));
        assertFalse(AccountLinks.allowsStart(START.replace("abc", "ab/")));
        assertFalse(AccountLinks.allowsStart(START.replace("abc", "a%2Bb")));
    }

    @Test public void noRedirectChangesOrDuplicateArguments() {
        for (String bad : new String[] { null, "", START.replace("https:", "http:"),
                START.replace(".co/", ".co.evil.example/"), START.replace(".co/", ".co:443/"),
                START.replace("https://", "https://name@"), START.replace("authorize", "authorize/"),
                START.replace("auth%2Fcallback", "auth%2Fother"), START + "&provider=apple", START + "#frag",
                START + "&extra=1", START + "&code_challenge_method=s256", START + "&",
                START.replace("auth%2Fcallback", "auth%2Fcallback%3Ffoo%3Dbar"),
                START.replace("auth%2Fcallback", "auth%2Fcallback%23foo"), START + "%ZZ" }) {
            assertFalse(AccountLinks.allowsStart(bad));
        }
    }

    @Test public void oneCodeOrOneErrorOnly() {
        assertTrue(AccountLinks.allowsReturn(RETURN));
        assertTrue(AccountLinks.allowsReturn(AccountLinks.CALLBACK +
                "?error=access_denied&error_code=provider_error&error_description=Not+now"));
        for (String bad : new String[] { null, "", AccountLinks.CALLBACK, RETURN + "&code=other",
                RETURN + "&error=access_denied", RETURN + "#access_token=test", RETURN + "&access_token=test",
                RETURN + "&error_code=bad", RETURN.replace("123-456", ""), RETURN.replace("123-456", "bad%0Asc"),
                RETURN.replace("auth/", "auth.example/"), RETURN.replace("auth/", "person@auth/"),
                RETURN.replace("auth/", "auth:1234/"), RETURN.replace("callback", "callback/more"),
                RETURN.replace("callback", "c%61llback"), "prayerwarrior://prayer/today?code=1",
                AccountLinks.CALLBACK + "?error=bad&error=other", AccountLinks.CALLBACK + "?error=bad&token=x" }) {
            assertFalse(AccountLinks.allowsReturn(bad));
        }
    }
}
