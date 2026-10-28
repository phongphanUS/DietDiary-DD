package com.dietdiary.app;

import static org.junit.Assert.*;
import java.util.Arrays;
import java.util.Collections;
import org.junit.Test;

public class SpeechServicePolicyTest {
    @Test public void usesInstalledGoogleServiceWithoutHardcodingItsClassName() {
        assertEquals("google/DiscoveredService", SpeechServicePolicy.preferred(
            Arrays.asList("oem/Service", "google/DiscoveredService"),
            Arrays.asList("com.vendor.speech", SpeechServicePolicy.GOOGLE_PACKAGE)));
    }
    @Test public void unknownOrAbsentProviderKeepsSystemDefault() {
        assertEquals("system", SpeechServicePolicy.preferred(Collections.emptyList(), Collections.emptyList()));
        assertEquals("system", SpeechServicePolicy.preferred(Collections.singletonList("vendor/Service"), Collections.singletonList("com.vendor.speech")));
    }
    @Test public void standaloneGoogleSpeechIsPreferredOverOemDefault() {
        assertEquals("speech/DiscoveredService", SpeechServicePolicy.preferred(
            Arrays.asList("oem/Service", "speech/DiscoveredService"),
            Arrays.asList("com.vivo.ai.copilot", SpeechServicePolicy.GOOGLE_SPEECH_PACKAGE)));
    }
    @Test public void currentGoogleSpeechEngineWinsOverLegacyRegardlessOfDiscoveryOrder() {
        assertEquals("speech/Service", SpeechServicePolicy.preferred(
            Arrays.asList("legacy/Service", "speech/Service"),
            Arrays.asList(SpeechServicePolicy.GOOGLE_PACKAGE, SpeechServicePolicy.GOOGLE_SPEECH_PACKAGE)));
        assertEquals("speech/Service", SpeechServicePolicy.preferred(
            Arrays.asList("speech/Service", "legacy/Service"),
            Arrays.asList(SpeechServicePolicy.GOOGLE_SPEECH_PACKAGE, SpeechServicePolicy.GOOGLE_PACKAGE)));
    }
    @Test public void immediateClientFailureIsServiceStartupNotUserSilence() {
        assertEquals("SERVICE_START", SpeechServicePolicy.errorCode(5, false));
        assertEquals("CLIENT", SpeechServicePolicy.errorCode(5, true));
    }
    @Test public void emptyInputBeforeReadyDiffersFromSilenceAfterMicrophoneOpened() {
        for (int code : new int[] {6, 7}) {
            assertEquals("SERVICE_START", SpeechServicePolicy.errorCode(code, false));
            assertEquals(code == 7 ? "NO_MATCH" : "NO_SPEECH", SpeechServicePolicy.errorCode(code, true));
        }
    }
    @Test public void errorsRetainActionableMeaningRegardlessOfReadyState() {
        for (boolean ready : new boolean[] {true, false}) {
            assertEquals("SERVER", SpeechServicePolicy.errorCode(4, ready));
            assertEquals("PERMISSION", SpeechServicePolicy.errorCode(9, ready));
            assertEquals("AUDIO", SpeechServicePolicy.errorCode(3, ready));
            for (int code : new int[] {1, 2, 11}) assertEquals("NETWORK", SpeechServicePolicy.errorCode(code, ready));
            for (int code : new int[] {8, 10}) assertEquals("BUSY", SpeechServicePolicy.errorCode(code, ready));
            assertEquals("LANGUAGE", SpeechServicePolicy.errorCode(12, ready));
            assertEquals("LANGUAGE_MISSING", SpeechServicePolicy.errorCode(13, ready));
            assertEquals("FAILED", SpeechServicePolicy.errorCode(77, ready));
        }
    }

    @Test public void capabilityBindingIsOnlyForPublishedGoogleServicesOnSupportedAndroid() {
        assertTrue(SpeechServicePolicy.needsCapabilityBinding(36, SpeechServicePolicy.GOOGLE_SPEECH_PACKAGE, true, null));
        assertTrue(SpeechServicePolicy.needsCapabilityBinding(30, SpeechServicePolicy.GOOGLE_PACKAGE, true, null));
        assertFalse(SpeechServicePolicy.needsCapabilityBinding(29, SpeechServicePolicy.GOOGLE_SPEECH_PACKAGE, true, null));
        assertFalse(SpeechServicePolicy.needsCapabilityBinding(36, SpeechServicePolicy.GOOGLE_SPEECH_PACKAGE, false, null));
        assertFalse(SpeechServicePolicy.needsCapabilityBinding(36, SpeechServicePolicy.GOOGLE_SPEECH_PACKAGE, true, "signature.permission"));
        assertFalse(SpeechServicePolicy.needsCapabilityBinding(36, "com.google.android.tts.fake", true, null));
    }
}
