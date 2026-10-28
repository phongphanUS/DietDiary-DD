package com.dietdiary.app;

import java.util.List;

/** Selection and error classification shared by the native bridge and local JVM tests. */
final class SpeechServicePolicy {
    static final String SYSTEM = "system";
    static final String GOOGLE_PACKAGE = "com.google.android.googlequicksearchbox";
    static final String GOOGLE_SPEECH_PACKAGE = "com.google.android.tts";

    static String preferred(List<String> serviceIds, List<String> packageNames) {
        // Current Google speech engine, then the legacy Google app when published/enabled.
        for (String preferredPackage : new String[] { GOOGLE_SPEECH_PACKAGE, GOOGLE_PACKAGE }) {
            for (int i = 0; i < packageNames.size(); i++) {
                if (preferredPackage.equals(packageNames.get(i))) return serviceIds.get(i);
            }
        }
        return SYSTEM;
    }

    static String errorCode(int code, boolean ready) {
        switch (code) {
            case 1: case 2: case 11: return "NETWORK";
            case 3: return "AUDIO";
            case 4: return "SERVER";
            case 5: return ready ? "CLIENT" : "SERVICE_START";
            case 6: return ready ? "NO_SPEECH" : "SERVICE_START";
            case 7: return ready ? "NO_MATCH" : "SERVICE_START";
            case 8: case 10: return "BUSY";
            case 9: return "PERMISSION";
            case 12: return "LANGUAGE";
            case 13: return "LANGUAGE_MISSING";
            default: return "FAILED";
        }
    }

    static boolean needsCapabilityBinding(int sdk, String packageName, boolean exported, String permission) {
        return sdk >= 30 && exported && permission == null
            && (GOOGLE_SPEECH_PACKAGE.equals(packageName) || GOOGLE_PACKAGE.equals(packageName));
    }
}
