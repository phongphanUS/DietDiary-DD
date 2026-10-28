package com.dietdiary.app;

import android.Manifest;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.pm.ServiceInfo;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognitionService;
import android.speech.ModelDownloadListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;

@CapacitorPlugin(name = "DietDiarySpeech", permissions = {
    @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO })
})
public class DietDiarySpeechPlugin extends Plugin {
    private static final String TAG = "DietDiarySpeech";
    private final Handler handler = new Handler(Looper.getMainLooper());
    private PluginCall activeCall;
    private SpeechRecognizer recognizer;
    private ServiceConnection captureConnection;
    private String sessionId;
    private boolean permissionPending;
    private boolean finishing;
    private boolean ready;
    private long startedAt;
    private String stage = "starting";
    private PluginCall languageCall;
    private SpeechRecognizer languageRecognizer;
    private String languageRequestId;
    private long languageStartedAt;
    private SpeechDiagnosticLog.Provider captureProvider = SpeechDiagnosticLog.Provider.system;
    private SpeechDiagnosticLog.Provider languageProvider = SpeechDiagnosticLog.Provider.system;
    private final Runnable languageTimeout = () -> finishLanguage(null, "DOWNLOAD_TIMEOUT", null);
    private final Runnable startupTimeout = () -> fail("TIMEOUT");
    private final Runnable resultTimeout = () -> fail("TIMEOUT");
    private final Runnable captureTimeout = () -> stopCapture();

    private List<ServiceInfo> services() {
        List<ServiceInfo> found = new ArrayList<>();
        PackageManager pm = getContext().getPackageManager();
        for (ResolveInfo info : pm.queryIntentServices(new Intent(RecognitionService.SERVICE_INTERFACE), 0)) {
            ServiceInfo service = info.serviceInfo;
            // SpeechRecognizer binds through Android; discover its published interface,
            // rather than guessing a permission name or a vendor service class.
            if (service != null && service.enabled && service.applicationInfo.enabled) found.add(service);
        }
        found.sort((a, b) -> a.name.compareTo(b.name));
        return found;
    }

    private String serviceId(ServiceInfo service) { return new ComponentName(service.packageName, service.name).flattenToString(); }

    private String preferredService(List<ServiceInfo> found) {
        List<String> ids = new ArrayList<>(), packages = new ArrayList<>();
        for (ServiceInfo service : found) { ids.add(serviceId(service)); packages.add(service.packageName); }
        return SpeechServicePolicy.preferred(ids, packages);
    }

    private String serviceLabel(ServiceInfo service) {
        return service.loadLabel(getContext().getPackageManager()).toString();
    }

    private SpeechRecognizer recognizerFor(String chosen) {
        List<ServiceInfo> found = services();
        if (chosen == null) chosen = preferredService(found);
        if (SpeechServicePolicy.SYSTEM.equals(chosen)) return SpeechRecognizer.createSpeechRecognizer(getContext());
        for (ServiceInfo service : found) {
            if (serviceId(service).equals(chosen)) return SpeechRecognizer.createSpeechRecognizer(
                getContext(), new ComponentName(service.packageName, service.name));
        }
        throw new IllegalArgumentException("Recognition service is unavailable");
    }

    private Intent vietnameseIntent() {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "vi-VN");
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        return intent;
    }

    @PluginMethod
    public void available(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
            JSObject result = new JSObject();
            List<ServiceInfo> found = services();
            result.put("available", SpeechRecognizer.isRecognitionAvailable(getContext()));
            JSONArray choices = new JSONArray();
            for (ServiceInfo service : found) {
                JSObject choice = new JSObject(); choice.put("id", serviceId(service)); choice.put("label", serviceLabel(service));
                choices.put(choice);
            }
            result.put("services", choices);
            result.put("preferredServiceId", preferredService(found));
            result.put("canDownloadLanguage", Build.VERSION.SDK_INT >= 34);
            result.put("provider", "Dịch vụ hệ thống Android");
            PermissionState state = getPermissionState("microphone");
            result.put("microphone", state == PermissionState.GRANTED ? "granted" : state == PermissionState.DENIED ? "denied" : "prompt");
            call.resolve(result);
            } catch (RuntimeException error) { call.reject("Cannot inspect recognition services", "UNAVAILABLE_PLUGIN"); }
        });
    }

    @PluginMethod
    public void recognize(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (activeCall != null || permissionPending || languageCall != null) { call.reject("Recognition is busy", "BUSY"); return; }
            String id = call.getString("sessionId");
            if (id == null || id.isEmpty() || id.length() > 80) { call.reject("Invalid speech session", "FAILED"); return; }
            if (!SpeechRecognizer.isRecognitionAvailable(getContext())) { call.reject("No recognition service", "UNAVAILABLE"); return; }
            activeCall = call;
            sessionId = id;
            captureProvider = SpeechDiagnosticLog.provider(call.getString("serviceId"));
            if (getPermissionState("microphone") != PermissionState.GRANTED) {
                permissionPending = true;
                try { requestPermissionForAlias("microphone", call, "microphoneResult"); }
                catch (RuntimeException error) { permissionPending = false; fail("PERMISSION"); }
            } else begin(call);
        });
    }

    @PermissionCallback
    private void microphoneResult(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            permissionPending = false;
            if (call == null || call != activeCall) return;
            if (getPermissionState("microphone") == PermissionState.GRANTED) begin(call);
            else fail("PERMISSION");
        });
    }

    private void begin(PluginCall call) {
        if (activeCall != call) return;
        finishing = false;
        ready = false;
        startedAt = SystemClock.elapsedRealtime();
        captureProvider = SpeechDiagnosticLog.provider(call.getString("serviceId"));
        stage = "starting";
        handler.postDelayed(startupTimeout, 10000);
        diagnostic(SpeechDiagnosticLog.Event.capture_start, captureProvider, null, null, 0);
        // A direct Activity binding carries while-in-use microphone capability to the
        // selected public Google service. It exists only for this capture session.
        String chosen = call.getString("serviceId");
        try {
            for (ServiceInfo service : services()) {
                if (serviceId(service).equals(chosen) && SpeechServicePolicy.needsCapabilityBinding(
                        Build.VERSION.SDK_INT, service.packageName, service.exported, service.permission)) {
                    ServiceConnection connection = new ServiceConnection() {
                        private boolean current() { return activeCall == call && captureConnection == this; }
                        @Override public void onServiceConnected(ComponentName name, IBinder binder) {
                            if (!current()) return;
                            diagnostic(SpeechDiagnosticLog.Event.capture_bound, captureProvider, null, null, SystemClock.elapsedRealtime() - startedAt);
                            startRecognizer(call);
                        }
                        @Override public void onServiceDisconnected(ComponentName name) { if (current()) fail("SERVICE_START"); }
                        @Override public void onNullBinding(ComponentName name) { if (current()) fail("SERVICE_START"); }
                        @Override public void onBindingDied(ComponentName name) { if (current()) fail("SERVICE_START"); }
                    };
                    captureConnection = connection;
                    try {
                        boolean bound = getActivity().bindService(
                            new Intent(RecognitionService.SERVICE_INTERFACE).setComponent(new ComponentName(service.packageName, service.name)),
                            connection, Context.BIND_AUTO_CREATE | Context.BIND_INCLUDE_CAPABILITIES | Context.BIND_ADJUST_WITH_ACTIVITY);
                        if (!bound) fail("SERVICE_START");
                    } catch (RuntimeException error) { fail("SERVICE_START"); }
                    return;
                }
            }
        } catch (RuntimeException error) { fail("SERVICE_START"); return; }
        startRecognizer(call);
    }

    private void startRecognizer(PluginCall call) {
        if (activeCall != call || recognizer != null) return;
        try {
            recognizer = recognizerFor(call.getString("serviceId"));
            recognizer.setRecognitionListener(new RecognitionListener() {
                private boolean current() { return activeCall == call; }
                @Override public void onReadyForSpeech(Bundle params) {
                    if (!current()) return;
                    if (finishing) return;
                    ready = true;
                    stage = "listening";
                    Log.i(TAG, "stage=ready elapsedMs=" + (SystemClock.elapsedRealtime() - startedAt));
                    diagnostic(SpeechDiagnosticLog.Event.capture_ready, captureProvider, null, null, SystemClock.elapsedRealtime() - startedAt);
                    handler.removeCallbacks(startupTimeout);
                    handler.removeCallbacks(captureTimeout);
                    handler.postDelayed(captureTimeout, 45000);
                    update("listening", null);
                }
                @Override public void onBeginningOfSpeech() {
                    if (current()) {
                        stage = "speech";
                        diagnostic(SpeechDiagnosticLog.Event.capture_speech, captureProvider, null, null, SystemClock.elapsedRealtime() - startedAt);
                    }
                }
                @Override public void onRmsChanged(float value) {}
                @Override public void onBufferReceived(byte[] buffer) {} // Never keep audio buffers.
                @Override public void onEndOfSpeech() { if (current()) awaitResults(); }
                @Override public void onPartialResults(Bundle bundle) {
                    if (!current() || finishing) return;
                    ArrayList<String> values = bundle == null ? null : bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (values != null && !values.isEmpty() && values.get(0) != null) {
                        if (values.get(0).length() > 2000) { fail("TOO_LONG"); return; }
                        update("partial", values.get(0));
                    }
                }
                @Override public void onResults(Bundle bundle) {
                    if (!current()) return;
                    ArrayList<String> values = bundle == null ? null : bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    String text = values != null && !values.isEmpty() ? values.get(0) : null;
                    if (text == null || text.trim().isEmpty()) { fail("NO_SPEECH"); return; }
                    if (text.length() > 2000) { fail("TOO_LONG"); return; }
                    diagnostic(SpeechDiagnosticLog.Event.capture_result, captureProvider, null, null, SystemClock.elapsedRealtime() - startedAt);
                    PluginCall completed = activeCall;
                    cleanup();
                    JSObject result = new JSObject(); result.put("text", text); completed.resolve(result);
                }
                @Override public void onError(int code) {
                    if (!current()) return;
                    fail(SpeechServicePolicy.errorCode(code, ready), code);
                }
                @Override public void onEvent(int type, Bundle params) {}
            });
            Log.i(TAG, "stage=start");
            recognizer.startListening(vietnameseIntent());
        } catch (SecurityException error) { fail("PERMISSION"); }
        catch (IllegalArgumentException error) { fail("UNAVAILABLE"); }
        catch (RuntimeException error) { fail("SERVICE_START"); }
    }

    /** Only called after the user presses the language-download button. Never opens the mic. */
    @PluginMethod
    public void downloadLanguage(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT < 34) { call.reject("Language download callback unavailable", "DOWNLOAD_UNAVAILABLE"); return; }
            if (activeCall != null || permissionPending || languageCall != null) { call.reject("Recognition is busy", "BUSY"); return; }
            String id = call.getString("requestId");
            if (id == null || id.isEmpty() || id.length() > 80) { call.reject("Invalid setup request", "DOWNLOAD_FAILED"); return; }
            languageCall = call;
            languageRequestId = id;
            languageStartedAt = SystemClock.elapsedRealtime();
            languageProvider = SpeechDiagnosticLog.provider(call.getString("serviceId"));
            diagnostic(SpeechDiagnosticLog.Event.language_start, languageProvider, null, null, 0);
            try {
                languageRecognizer = recognizerFor(call.getString("serviceId"));
                languageRecognizer.setRecognitionListener(new RecognitionListener() {
                    @Override public void onReadyForSpeech(Bundle params) {}
                    @Override public void onBeginningOfSpeech() {}
                    @Override public void onRmsChanged(float value) {}
                    @Override public void onBufferReceived(byte[] buffer) {}
                    @Override public void onEndOfSpeech() {}
                    @Override public void onPartialResults(Bundle bundle) {}
                    @Override public void onResults(Bundle bundle) {}
                    @Override public void onEvent(int type, Bundle params) {}
                    @Override public void onError(int code) {
                        if (languageCall == call) finishLanguage(null, "DOWNLOAD_FAILED", code);
                    }
                });
                handler.postDelayed(languageTimeout, 120000);
                languageRecognizer.triggerModelDownload(vietnameseIntent(), getContext().getMainExecutor(), new ModelDownloadListener() {
                    @Override public void onProgress(int percent) {} // Provider owns the files and network transfer.
                    @Override public void onSuccess() {
                        if (languageCall == call) finishLanguage("ready", null, null);
                    }
                    @Override public void onScheduled() {
                        if (languageCall == call) finishLanguage("scheduled", null, null);
                    }
                    @Override public void onError(int code) {
                        if (languageCall == call) finishLanguage(null,
                            code == SpeechRecognizer.ERROR_CANNOT_LISTEN_TO_DOWNLOAD_EVENTS ? "DOWNLOAD_UNAVAILABLE" : "DOWNLOAD_FAILED", code);
                    }
                });
            } catch (RuntimeException error) { finishLanguage(null, "DOWNLOAD_FAILED", null); }
        });
    }

    private void finishLanguage(String status, String error, Integer androidCode) {
        if (languageCall == null) return;
        long elapsedMs = SystemClock.elapsedRealtime() - languageStartedAt;
        SpeechDiagnosticLog.Event event = error != null ? SpeechDiagnosticLog.Event.language_error
            : "ready".equals(status) ? SpeechDiagnosticLog.Event.language_ready
            : "scheduled".equals(status) ? SpeechDiagnosticLog.Event.language_scheduled : SpeechDiagnosticLog.Event.language_detached;
        diagnostic(event, languageProvider, error, androidCode, elapsedMs);
        PluginCall completed = languageCall;
        languageCall = null; languageRequestId = null;
        handler.removeCallbacks(languageTimeout);
        if (languageRecognizer != null) {
            SpeechRecognizer previous = languageRecognizer; languageRecognizer = null;
            try { previous.destroy(); } catch (RuntimeException ignored) {}
        }
        if (error != null) {
            JSObject detail = new JSObject(); if (androidCode != null) detail.put("androidCode", androidCode);
            detail.put("stage", "language_setup"); detail.put("elapsedMs", elapsedMs);
            completed.reject("Language setup did not complete", error, detail);
        } else {
            JSObject result = new JSObject(); result.put("status", status); completed.resolve(result);
        }
    }

    private void diagnostic(SpeechDiagnosticLog.Event event, SpeechDiagnosticLog.Provider provider,
            String code, Integer androidCode, long elapsedMs) {
        SpeechDiagnosticLog.write(getContext().getFilesDir(), BuildConfig.DEBUG, event, provider, code, androidCode, elapsedMs);
    }

    @PluginMethod
    public void detachLanguage(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (languageRequestId != null && languageRequestId.equals(call.getString("requestId")))
                finishLanguage("detached", null, null);
            call.resolve();
        });
    }

    private void update(String state, String text) {
        JSObject event = new JSObject(); event.put("sessionId", sessionId); event.put("state", state);
        if (text != null) event.put("text", text);
        notifyListeners("speechUpdate", event);
    }

    private void awaitResults() {
        if (activeCall == null || finishing) return;
        finishing = true;
        stage = "ending";
        handler.removeCallbacks(startupTimeout); handler.removeCallbacks(captureTimeout);
        handler.postDelayed(resultTimeout, 8000);
        update("ending", null);
    }

    private void stopCapture() {
        if (recognizer == null || activeCall == null || finishing) return;
        awaitResults();
        try { recognizer.stopListening(); } catch (RuntimeException error) { fail("FAILED"); }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (sessionId != null && sessionId.equals(call.getString("sessionId"))) stopCapture();
            call.resolve();
        });
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (sessionId != null && sessionId.equals(call.getString("sessionId"))) cancelCapture();
            call.resolve();
        });
    }

    private void cancelCapture() {
        if (activeCall == null) return;
        PluginCall cancelled = activeCall; cleanup();
        JSObject result = new JSObject(); result.put("cancelled", true); cancelled.resolve(result);
    }
    private void fail(String code) {
        fail(code, null);
    }
    private void fail(String code, Integer androidCode) {
        if (activeCall == null) return;
        JSObject detail = new JSObject();
        if (androidCode != null) detail.put("androidCode", androidCode);
        detail.put("stage", stage);
        if (startedAt > 0) detail.put("elapsedMs", SystemClock.elapsedRealtime() - startedAt);
        Log.i(TAG, "stage=" + stage + " error=" + code + " androidCode=" + androidCode);
        diagnostic(SpeechDiagnosticLog.Event.capture_error, captureProvider, code, androidCode,
            startedAt > 0 ? SystemClock.elapsedRealtime() - startedAt : 0);
        PluginCall failed = activeCall; cleanup();
        failed.reject("Speech recognition did not complete", code, detail);
    }
    private void cleanup() {
        activeCall = null; sessionId = null; finishing = false; ready = false; startedAt = 0; stage = "starting";
        handler.removeCallbacks(startupTimeout); handler.removeCallbacks(captureTimeout); handler.removeCallbacks(resultTimeout);
        if (recognizer != null) {
            SpeechRecognizer previous = recognizer; recognizer = null;
            try { previous.cancel(); } catch (RuntimeException ignored) {}
            try { previous.destroy(); } catch (RuntimeException ignored) {}
        }
        ServiceConnection previousConnection = captureConnection;
        captureConnection = null;
        if (previousConnection != null) {
            try { getActivity().unbindService(previousConnection); } catch (RuntimeException ignored) {}
        }
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            Intent own = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
            Intent target = getPermissionState("microphone") == PermissionState.GRANTED ? new Intent(Settings.ACTION_VOICE_INPUT_SETTINGS) : own;
            try { getActivity().startActivity(target); call.resolve(); }
            catch (RuntimeException error) {
                try { getActivity().startActivity(own); call.resolve(); }
                catch (RuntimeException fallback) { call.reject("Cannot open voice settings", "SETTINGS_UNAVAILABLE"); }
            }
        });
    }

    @Override protected void handleOnPause() {
        if (!permissionPending) cancelCapture();
    }
    @Override protected void handleOnStop() { cancelCapture(); finishLanguage("detached", null, null); }
    @Override protected void handleOnDestroy() { cancelCapture(); finishLanguage("detached", null, null); }
}
