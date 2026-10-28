package com.dietdiary.app;

import static org.junit.Assert.*;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.List;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class SpeechDiagnosticLogTest {
    @Rule public TemporaryFolder folder = new TemporaryFolder();

    @Test public void productionDoesNotCreateDiagnosticFile() throws Exception {
        File directory = folder.newFolder();
        SpeechDiagnosticLog.write(directory, false, SpeechDiagnosticLog.Event.language_start,
            SpeechDiagnosticLog.Provider.google_speech, null, null, 0);
        assertEquals(0, directory.list().length);
    }

    @Test public void logKeepsOnlyLatest32EventsAndNeverRetainsUnknownText() throws Exception {
        File directory = folder.newFolder();
        File file = new File(directory, "speech-diagnostic.txt");
        Files.write(file.toPath(), "private transcript token\n".getBytes(StandardCharsets.UTF_8));
        for (int i = 0; i < 60; i++) SpeechDiagnosticLog.write(directory, true,
            SpeechDiagnosticLog.Event.language_error, SpeechDiagnosticLog.Provider.google_speech,
            "DOWNLOAD_FAILED", 15, i);
        List<String> lines = Files.readAllLines(file.toPath(), StandardCharsets.UTF_8);
        assertEquals(32, lines.size());
        assertTrue(lines.get(0).endsWith("elapsedMs=28"));
        assertTrue(lines.get(31).endsWith("elapsedMs=59"));
        assertFalse(String.join("\n", lines).contains("private"));
        assertTrue(file.length() < 8192);
    }

    @Test public void unexpectedCodesAndOutOfRangeNumbersAreProjected() throws Exception {
        File directory = folder.newFolder();
        SpeechDiagnosticLog.write(directory, true, SpeechDiagnosticLog.Event.capture_error,
            SpeechDiagnosticLog.Provider.other, "private exception and token", 999, Long.MAX_VALUE);
        String value = new String(Files.readAllBytes(new File(directory, "speech-diagnostic.txt").toPath()), StandardCharsets.UTF_8);
        assertTrue(value.contains("code=FAILED androidCode=-1 elapsedMs=120000"));
        assertFalse(value.contains("private"));
        assertEquals(SpeechDiagnosticLog.Provider.google_speech, SpeechDiagnosticLog.provider("com.google.android.tts/PublishedService"));
        assertEquals(SpeechDiagnosticLog.Provider.other, SpeechDiagnosticLog.provider("com.google.android.tts.fake/Service"));
    }

    @Test public void unwritablePathNeverBreaksCaptureOrSetup() throws Exception {
        SpeechDiagnosticLog.write(folder.newFile(), true, SpeechDiagnosticLog.Event.language_start,
            SpeechDiagnosticLog.Provider.system, null, null, 0);
    }
}
