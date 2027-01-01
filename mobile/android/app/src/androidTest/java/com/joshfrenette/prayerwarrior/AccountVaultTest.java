package com.joshfrenette.prayerwarrior;

import static org.junit.Assert.*;
import android.content.Context;
import android.content.ContextWrapper;
import android.content.Intent;
import android.net.Uri;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Base64;
import org.json.JSONArray;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class AccountVaultTest {
    private Context context;
    private File dir;
    private AccountVault session, verifier;

    @Before public void before() throws Exception {
        Context target = InstrumentationRegistry.getInstrumentation().getTargetContext();
        dir = Files.createTempDirectory(target.getNoBackupFilesDir().toPath(), "vault-test").toFile();
        context = new ContextWrapper(target) {
            @Override public File getNoBackupFilesDir() { return dir; }
        };
        session = new AccountVault(context, "pw-auth");
        verifier = new AccountVault(context, "pw-auth-code-verifier");
    }

    @After public void after() throws Exception {
        session.remove();
        verifier.remove();
        Files.deleteIfExists(dir.toPath());
    }

    @Test public void pkceIsFreshAndMatchesStoredSupabaseVerifier() throws Exception {
        String first = AccountVault.prepare(context);
        String serialized = verifier.read();
        String raw = new JSONArray("[" + serialized + "]").getString(0);
        assertTrue(raw.matches("[A-Za-z0-9_-]{43}"));
        assertTrue(first.matches("[A-Za-z0-9_-]{43}"));
        assertEquals(45, serialized.length());
        assertEquals(first, Base64.getUrlEncoder().withoutPadding().encodeToString(
                MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.US_ASCII))));
        assertNotEquals(first, AccountVault.prepare(context));
        assertNotEquals(serialized, verifier.read());
        assertNull(session.read());
    }

    @Test public void roundTripSurvivesReopeningAndRemovesSeparately() throws Exception {
        String testData = "Example local test session, not a live credential.";
        assertNull(session.read());
        session.write(testData);
        verifier.write("Example verifier");
        assertEquals(testData, new AccountVault(context, "pw-auth").read());
        byte[] first = Files.readAllBytes(new File(dir, "pw-auth").toPath());
        assertFalse(new String(first, StandardCharsets.UTF_8).contains(testData));
        session.write(testData);
        byte[] second = Files.readAllBytes(new File(dir, "pw-auth").toPath());
        assertFalse(Arrays.equals(first, second));
        session.remove();
        session.remove();
        assertNull(session.read());
        assertEquals("Example verifier", verifier.read());
    }

    @Test public void crossKeySwapsFailClosed() throws Exception {
        session.write("Test session");
        Files.write(new File(dir, "pw-auth-code-verifier").toPath(), Files.readAllBytes(new File(dir, "pw-auth").toPath()));
        try {
            verifier.read();
            fail("A value for a different key must be rejected.");
        } catch (GeneralSecurityException expected) { }
    }

    @Test public void refusesBadKeysAndOversizedValues() throws Exception {
        for (String key : new String[] {null, "", "../pw-auth", "pw-auth-user", "pw-auth/token"}) {
            try {
                new AccountVault(context, key);
                fail("Unknown key accepted");
            } catch (IllegalArgumentException expected) { }
        }
        char[] data = new char[32769];
        Arrays.fill(data, 'á');
        try {
            session.write(new String(data));
            fail("Oversized input accepted");
        } catch (IllegalArgumentException expected) { }
        assertNull(session.read());
    }

    @Test public void widgetAndAccountIntentFiltersCannotMix() {
        assertTrue(resolves("prayerwarrior://prayer/today"));
        assertTrue(resolves(AccountLinks.CALLBACK + "?code=example"));
        assertFalse(resolves("prayerwarrior://prayer/callback"));
        assertFalse(resolves("com.joshfrenette.prayerwarrior://auth/today"));
        assertFalse(resolves("com.joshfrenette.prayerwarrior://auth/callback/another"));
    }

    private boolean resolves(String url) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url))
                .addCategory(Intent.CATEGORY_BROWSABLE).setPackage(context.getPackageName());
        return intent.resolveActivity(context.getPackageManager()) != null;
    }
}
