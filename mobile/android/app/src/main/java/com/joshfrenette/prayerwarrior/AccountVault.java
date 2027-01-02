package com.joshfrenette.prayerwarrior;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** App-private files, encrypted by a non-exportable device key. No cloud backup. */
final class AccountVault {
    private static final String STORE = "AndroidKeyStore";
    private static final String ALIAS = "PrayerWarrior.Account.v1";
    private static final int IV_BYTES = 12;
    private static final int TAG_BYTES = 16;
    private static final int MAX_BYTES = 65536;
    private final AtomicFile file;
    private final byte[] binding;

    AccountVault(Context context, String key) {
        if (!"pw-auth".equals(key) && !"pw-auth-code-verifier".equals(key)) throw new IllegalArgumentException();
        file = new AtomicFile(new File(context.getNoBackupFilesDir(), key));
        binding = key.getBytes(StandardCharsets.UTF_8);
    }

    // Supabase's storage adapter expects JSON.stringify(verifier). Only the
    // public challenge needs to leave the bridge before the code exchange.
    static String prepare(Context context) throws GeneralSecurityException, IOException {
        byte[] entropy = new byte[32];
        new SecureRandom().nextBytes(entropy);
        Base64.Encoder encoder = Base64.getUrlEncoder().withoutPadding();
        String verifier = encoder.encodeToString(entropy);
        String challenge = encoder.encodeToString(MessageDigest.getInstance("SHA-256")
                .digest(verifier.getBytes(StandardCharsets.US_ASCII)));
        new AccountVault(context, "pw-auth-code-verifier").write("\"" + verifier + "\"");
        return challenge;
    }

    private static synchronized SecretKey secret() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance(STORE);
        store.load(null);
        SecretKey existing = (SecretKey) store.getKey(ALIAS, null);
        if (existing != null) return existing;
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE);
        generator.init(new KeyGenParameterSpec.Builder(ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }

    void write(String text) throws GeneralSecurityException, IOException {
        if (text == null || text.isEmpty() || text.length() > MAX_BYTES) throw new IllegalArgumentException();
        byte[] value = text.getBytes(StandardCharsets.UTF_8);
        if (value.length > MAX_BYTES) throw new IllegalArgumentException();
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, secret());
        cipher.updateAAD(binding);
        byte[] encrypted = cipher.doFinal(value);
        byte[] iv = cipher.getIV();
        if (iv.length != IV_BYTES) throw new GeneralSecurityException();
        FileOutputStream stream = file.startWrite();
        try {
            stream.write(iv);
            stream.write(encrypted);
            file.finishWrite(stream);
        } catch (IOException failure) {
            file.failWrite(stream);
            throw failure;
        }
    }

    String read() throws GeneralSecurityException, IOException {
        byte[] bytes;
        try {
            bytes = file.readFully();
        } catch (FileNotFoundException absent) {
            if (file.getBaseFile().exists()) throw absent;
            return null;
        }
        if (bytes.length <= IV_BYTES + TAG_BYTES || bytes.length > MAX_BYTES + IV_BYTES + TAG_BYTES) {
            throw new GeneralSecurityException();
        }
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, secret(), new GCMParameterSpec(TAG_BYTES * 8, Arrays.copyOf(bytes, IV_BYTES)));
        cipher.updateAAD(binding);
        return new String(cipher.doFinal(bytes, IV_BYTES, bytes.length - IV_BYTES), StandardCharsets.UTF_8);
    }

    void remove() throws IOException {
        file.delete();
        if (file.getBaseFile().exists()) throw new IOException();
    }
}
