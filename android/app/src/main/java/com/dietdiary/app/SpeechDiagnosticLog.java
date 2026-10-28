package com.dietdiary.app;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Pattern;

/** Small private debug log. No API accepts audio, transcript, identity or an exception. */
final class SpeechDiagnosticLog {
    enum Event { capture_start, capture_bound, capture_ready, capture_speech, capture_result, capture_error, language_start, language_ready, language_scheduled, language_error, language_detached }
    enum Provider { system, google_speech, legacy_google, other }
    private static final int LIMIT = 32;
    private static final Set<String> CODES = new HashSet<>(Arrays.asList(
        "UNAVAILABLE", "BUSY", "PERMISSION", "NETWORK", "NO_SPEECH", "NO_MATCH", "TOO_LONG", "AUDIO",
        "TIMEOUT", "LANGUAGE", "LANGUAGE_MISSING", "SERVICE_START", "CLIENT", "SERVER", "FAILED",
        "DOWNLOAD_UNAVAILABLE", "DOWNLOAD_TIMEOUT", "DOWNLOAD_FAILED"));
    private static final Pattern LINE = Pattern.compile(
        "event=(capture_(start|bound|ready|speech|result|error)|language_(start|ready|scheduled|error|detached))"
        + " provider=(system|google_speech|legacy_google|other) code=(" + codePattern()
        + ") androidCode=(-1|[0-9]{1,3}) elapsedMs=[0-9]{1,6}");

    private static String codePattern() {
        StringBuilder result = new StringBuilder("none");
        for (String code : CODES) result.append('|').append(code);
        return result.toString();
    }

    static Provider provider(String serviceId) {
        if (serviceId == null || serviceId.equals("system")) return Provider.system;
        if (serviceId.startsWith(SpeechServicePolicy.GOOGLE_SPEECH_PACKAGE + "/")) return Provider.google_speech;
        if (serviceId.startsWith(SpeechServicePolicy.GOOGLE_PACKAGE + "/")) return Provider.legacy_google;
        return Provider.other;
    }

    static synchronized void write(File directory, boolean enabled, Event event, Provider provider,
            String code, Integer androidCode, long elapsedMs) {
        if (!enabled) return;
        String safeCode = code == null ? "none" : CODES.contains(code) ? code : "FAILED";
        int safeAndroidCode = androidCode != null && androidCode >= 0 && androidCode <= 100 ? androidCode : -1;
        String line = "event=" + event + " provider=" + provider + " code=" + safeCode
            + " androidCode=" + safeAndroidCode + " elapsedMs=" + Math.max(0, Math.min(120000, elapsedMs));
        File file = new File(directory, "speech-diagnostic.txt");
        try {
            List<String> lines = new ArrayList<>();
            if (file.isFile() && file.length() <= 8192) {
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(new FileInputStream(file), StandardCharsets.UTF_8))) {
                    String previous;
                    while ((previous = reader.readLine()) != null) {
                        if (LINE.matcher(previous).matches()) lines.add(previous);
                        while (lines.size() >= LIMIT) lines.remove(0);
                    }
                }
            }
            lines.add(line);
            try (Writer writer = new OutputStreamWriter(new FileOutputStream(file, false), StandardCharsets.UTF_8)) {
                for (String value : lines) writer.write(value + "\n");
            }
        } catch (IOException | SecurityException ignored) { /* Diagnostics must never break speech. */ }
    }
}
