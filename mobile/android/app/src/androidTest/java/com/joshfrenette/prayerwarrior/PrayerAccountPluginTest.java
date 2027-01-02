package com.joshfrenette.prayerwarrior;

import static org.junit.Assert.*;
import android.content.Intent;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Simulated callbacks. These tests never launch a browser or call a live provider. */
@RunWith(AndroidJUnit4.class)
public class PrayerAccountPluginTest {
    private static final String URL = AccountLinks.AUTHORIZE + "?provider=apple"
            + "&redirect_to=com.joshfrenette.prayerwarrior%3A%2F%2Fauth%2Fcallback"
            + "&code_challenge=abcdefghijklmnopqrstuvwxyz1234567890ABCDE_-&code_challenge_method=s256";

    private static class FakeBrowser extends PrayerAccountPlugin {
        Intent request;
        @Override void launch(Intent browser) { request = browser; }
    }

    private static class Call extends PluginCall {
        int closed;
        String received, error;
        Call() {
            super(null, "PrayerAccount", "test", "open", new JSObject());
            getData().put("url", URL);
        }
        @Override public void resolve(JSObject result) {
            received = result.getString("url");
            closed++;
        }
        @Override public void reject(String message, String code, Exception ex, JSObject data) {
            error = code;
            closed++;
        }
    }

    @Test public void pendingBrowserCompletesOnlyOnce() {
        FakeBrowser plugin = new FakeBrowser();
        Call first = new Call(), second = new Call();
        plugin.begin(first);
        assertEquals(Intent.ACTION_VIEW, plugin.request.getAction());
        assertTrue(plugin.request.hasCategory(Intent.CATEGORY_BROWSABLE));
        assertEquals(URL, plugin.request.getDataString());
        plugin.begin(second);
        assertEquals("BUSY", second.error);
        plugin.handleOnPause();
        String result = AccountLinks.CALLBACK + "?code=sample";
        plugin.receive(result);
        plugin.handleOnResume();
        plugin.receive(AccountLinks.CALLBACK + "?code=unexpected");
        assertEquals(result, first.received);
        assertEquals(1, first.closed);
        assertEquals(1, second.closed);
    }

    @Test public void browserBackCancelsAndDoesNotRetainLateLinks() {
        FakeBrowser plugin = new FakeBrowser();
        Call call = new Call();
        plugin.begin(call);
        plugin.handleOnPause();
        plugin.handleOnResume();
        plugin.receive(AccountLinks.CALLBACK + "?code=late");
        assertEquals("CANCELLED", call.error);
        assertNull(call.received);
        assertEquals(1, call.closed);
    }

    @Test public void duplicateCodeFailsAndCannotReplay() {
        FakeBrowser plugin = new FakeBrowser();
        Call call = new Call();
        plugin.begin(call);
        plugin.receive(AccountLinks.CALLBACK + "?code=one&code=two");
        plugin.receive(AccountLinks.CALLBACK + "?code=one");
        assertNull(call.received);
        assertEquals(1, call.closed);
    }
}
