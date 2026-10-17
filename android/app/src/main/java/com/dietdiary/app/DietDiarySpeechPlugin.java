package com.dietdiary.app;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.speech.RecognitionListener;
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

@CapacitorPlugin(name = "DietDiarySpeech", permissions = {
    @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO })
})
public class DietDiarySpeechPlugin extends Plugin {
    private static final String TAG = "DietDiarySpeech";
    private final Handler handler = new Handler(Looper.getMainLooper());
    private PluginCall activeCall;
    private SpeechRecognizer recognizer;
    private String sessionId;
    private boolean permissionPending;
    private boolean finishing;
    private final Runnable startupTimeout = () -> fail("TIMEOUT");
    private final Runnable resultTimeout = () -> fail("TIMEOUT");
    private final Runnable captureTimeout = () -> stopCapture();

    @PluginMethod
    public void available(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            JSObject result = new JSObject();
            result.put("available", SpeechRecognizer.isRecognitionAvailable(getContext()));
            result.put("provider", "Dịch vụ nhận giọng nói Android");
            PermissionState state = getPermissionState("microphone");
            result.put("microphone", state == PermissionState.GRANTED ? "granted" : state == PermissionState.DENIED ? "denied" : "prompt");
            call.resolve(result);
        });
    }

    @PluginMethod
    public void recognize(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (activeCall != null || permissionPending) { call.reject("Recognition is busy", "BUSY"); return; }
            String id = call.getString("sessionId");
            if (id == null || id.isEmpty() || id.length() > 80) { call.reject("Invalid speech session", "FAILED"); return; }
            if (!SpeechRecognizer.isRecognitionAvailable(getContext())) { call.reject("No recognition service", "UNAVAILABLE"); return; }
            activeCall = call;
            sessionId = id;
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
        try {
            recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
            recognizer.setRecognitionListener(new RecognitionListener() {
                private boolean current() { return activeCall == call; }
                @Override public void onReadyForSpeech(Bundle params) {
                    if (!current()) return;
                    handler.removeCallbacks(startupTimeout);
                    handler.removeCallbacks(captureTimeout);
                    handler.postDelayed(captureTimeout, 45000);
                    update("listening", null);
                }
                @Override public void onBeginningOfSpeech() {}
                @Override public void onRmsChanged(float value) {}
                @Override public void onBufferReceived(byte[] buffer) {} // Never keep audio buffers.
                @Override public void onEndOfSpeech() { if (current()) awaitResults(); }
                @Override public void onPartialResults(Bundle bundle) {
                    if (!current() || finishing) return;
                    ArrayList<String> values = bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (values != null && !values.isEmpty() && values.get(0) != null) {
                        if (values.get(0).length() > 2000) { fail("TOO_LONG"); return; }
                        update("partial", values.get(0));
                    }
                }
                @Override public void onResults(Bundle bundle) {
                    if (!current()) return;
                    ArrayList<String> values = bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    String text = values != null && !values.isEmpty() ? values.get(0) : null;
                    if (text == null || text.trim().isEmpty()) { fail("NO_SPEECH"); return; }
                    if (text.length() > 2000) { fail("TOO_LONG"); return; }
                    PluginCall completed = activeCall;
                    cleanup();
                    JSObject result = new JSObject(); result.put("text", text); completed.resolve(result);
                }
                @Override public void onError(int code) {
                    if (!current()) return;
                    Log.i(TAG, "stage=error code=" + code);
                    switch (code) {
                        case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: fail("PERMISSION"); break;
                        case SpeechRecognizer.ERROR_AUDIO: fail("AUDIO"); break;
                        case SpeechRecognizer.ERROR_NETWORK:
                        case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                        case SpeechRecognizer.ERROR_SERVER_DISCONNECTED: fail("NETWORK"); break;
                        case SpeechRecognizer.ERROR_NO_MATCH:
                        case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: fail("NO_SPEECH"); break;
                        case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                        case SpeechRecognizer.ERROR_TOO_MANY_REQUESTS: fail("BUSY"); break;
                        case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED:
                        case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE: fail("LANGUAGE"); break;
                        default: fail("FAILED");
                    }
                }
                @Override public void onEvent(int type, Bundle params) {}
            });
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "vi-VN");
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            handler.postDelayed(startupTimeout, 10000);
            Log.i(TAG, "stage=start");
            recognizer.startListening(intent);
        } catch (SecurityException error) { fail("PERMISSION"); }
        catch (RuntimeException error) { fail("FAILED"); }
    }

    private void update(String state, String text) {
        JSObject event = new JSObject(); event.put("sessionId", sessionId); event.put("state", state);
        if (text != null) event.put("text", text);
        notifyListeners("speechUpdate", event);
    }

    private void awaitResults() {
        if (activeCall == null || finishing) return;
        finishing = true;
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
        if (activeCall == null) return;
        PluginCall failed = activeCall; cleanup();
        failed.reject("Speech recognition did not complete", code);
    }
    private void cleanup() {
        activeCall = null; sessionId = null; finishing = false;
        handler.removeCallbacks(startupTimeout); handler.removeCallbacks(captureTimeout); handler.removeCallbacks(resultTimeout);
        if (recognizer != null) {
            SpeechRecognizer previous = recognizer; recognizer = null;
            try { previous.cancel(); } catch (RuntimeException ignored) {}
            try { previous.destroy(); } catch (RuntimeException ignored) {}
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
        if (recognizer != null) cancelCapture();
    }
    @Override protected void handleOnStop() { cancelCapture(); }
    @Override protected void handleOnDestroy() { cancelCapture(); }
}
