package com.dietdiary.app;

import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;
import org.json.JSONArray;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.X509EncodedKeySpec;
import java.util.*;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import javax.net.ssl.HttpsURLConnection;

@CapacitorPlugin(name = "DietDiaryUpdater")
public class DietDiaryUpdaterPlugin extends Plugin {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private JSONObject manifest;
    private File installer;
    private String baseUrl;
    private PublicKey publicKey;
    private volatile boolean busy;
    static volatile Intent confirmation;
    static final String PREFS = "dietdiary-updates";
    private static final long MAX_SIZE = 300L * 1024 * 1024;

    private void configure() throws Exception {
        if (baseUrl != null) return;
        JSONObject config;
        try (InputStream in = getContext().getAssets().open("update-config.json")) {
            ByteArrayOutputStream output=new ByteArrayOutputStream(); byte[] buffer=new byte[4096]; int count;
            while((count=in.read(buffer))!=-1) { output.write(buffer,0,count); if(output.size()>16384) throw new IOException(); }
            config = new JSONObject(new String(output.toByteArray(), StandardCharsets.UTF_8));
        }
        String base = config.getString("baseUrl");
        if (!base.equals("https://ufaiztpvgmzyhvqjiyto.supabase.co/storage/v1/object/public/app-updates/")) throw new SecurityException();
        String pem = config.getString("publicKey").replace("-----BEGIN PUBLIC KEY-----", "").replace("-----END PUBLIC KEY-----", "").replaceAll("\\s", "");
        publicKey = KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(Base64.decode(pem, Base64.DEFAULT)));
        baseUrl = base;
    }
    private byte[] fetch(String name, long limit) throws Exception {
        HttpsURLConnection connection = (HttpsURLConnection) new URL(baseUrl + name).openConnection();
        connection.setInstanceFollowRedirects(false);
        connection.setConnectTimeout(20000); connection.setReadTimeout(30000);
        connection.setRequestProperty("Cache-Control", "no-cache");
        try {
            if (connection.getResponseCode() != 200 || connection.getContentLengthLong() > limit) throw new IOException();
            try (InputStream input = connection.getInputStream(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[65536]; int n; long count = 0;
                while ((n = input.read(buffer)) != -1) {
                    if (Thread.currentThread().isInterrupted() || (count += n) > limit) throw new IOException();
                    output.write(buffer, 0, n);
                }
                return output.toByteArray();
            }
        } finally { connection.disconnect(); }
    }
    private static String hex(byte[] bytes) {
        StringBuilder out = new StringBuilder(); for (byte b: bytes) out.append(String.format(Locale.ROOT,"%02x", b & 255)); return out.toString();
    }
    private static String hash(byte[] bytes) throws Exception { return hex(MessageDigest.getInstance("SHA-256").digest(bytes)); }
    private static String hash(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(file)) { byte[] buffer = new byte[65536]; int n; while ((n=in.read(buffer))!=-1) digest.update(buffer,0,n); }
        return hex(digest.digest());
    }
    private JSONObject verify(byte[] envelope) throws Exception {
        JSONObject signed = new JSONObject(new String(envelope,StandardCharsets.UTF_8));
        byte[] payload = Base64.decode(signed.getString("payload"),Base64.DEFAULT);
        Signature verifier = Signature.getInstance("SHA256withRSA"); verifier.initVerify(publicKey); verifier.update(payload);
        if (!verifier.verify(Base64.decode(signed.getString("signature"),Base64.DEFAULT))) throw new SecurityException();
        JSONObject m = new JSONObject(new String(payload,StandardCharsets.UTF_8));
        if (!m.getString("platform").equals("android") || !m.getString("version").matches("[0-9]{1,6}\\.[0-9]{1,6}\\.[0-9]{1,6}") ||
            m.getLong("build") <= 0 || m.getLong("build") > Integer.MAX_VALUE || m.getLong("size") <= 0 || m.getLong("size") > MAX_SIZE || !m.getString("sha256").matches("[a-f0-9]{64}")) throw new SecurityException();
        JSONArray parts = m.getJSONArray("parts");
        if (parts.length() < 1 || parts.length() > 30) throw new SecurityException();
        Set<String> names = new HashSet<>(); long total=0;
        for (int i=0;i<parts.length();i++) {
            JSONObject p=parts.getJSONObject(i); String name=p.getString("name"); long size=p.getLong("size");
            if (!name.matches("android/[0-9.]+/part-[0-9]{3}\\.bin") || !names.add(name) || size<=0 || size>16*1024*1024 || !p.getString("sha256").matches("[a-f0-9]{64}")) throw new SecurityException();
            total+=size;
        }
        if (total!=m.getLong("size")) throw new SecurityException();
        return m;
    }
    private PackageInfo installed() throws Exception { return getContext().getPackageManager().getPackageInfo(getContext().getPackageName(),PackageManager.GET_SIGNING_CERTIFICATES); }
    private boolean newer() throws Exception { return manifest!=null && manifest.getLong("build")>installed().getLongVersionCode(); }
    private JSObject info() throws Exception {
        if(Build.VERSION.SDK_INT<28) { JSObject unsupported=new JSObject(); unsupported.put("supported",false); unsupported.put("message","Cập nhật trong app cần Android 9 trở lên."); return unsupported; }
        JSObject out = new JSObject(); out.put("supported",true); out.put("currentVersion",installed().versionName);
        out.put("available",newer()); out.put("ready",installer!=null);
        if (manifest!=null) out.put("version",manifest.getString("version"));
        String status=getContext().getSharedPreferences(PREFS,0).getString("status","");
        out.put("status",status);
        if (status.equals("permission")) out.put("message","Cho phép DietDiary cài ứng dụng, rồi quay lại bấm Cài bản cập nhật.");
        if (status.equals("confirmation")) out.put("message","Android yêu cầu xác nhận cài đặt.");
        if (status.equals("installing")) out.put("message","Đang cài bản cập nhật…");
        if (status.equals("failed")) out.put("message","Chưa cài được hoặc bạn đã hủy. Có thể thử lại.");
        return out;
    }
    private void state(String status) { getContext().getSharedPreferences(PREFS,0).edit().putString("status",status).apply(); }
    private interface Work { void run() throws Exception; }
    private synchronized void run(PluginCall call, Work action) {
        if (busy) { call.reject("Đang xử lý cập nhật."); return; }
        busy=true;
        worker.execute(() -> {
            try { configure(); action.run(); call.resolve(info()); }
            catch(Exception e) { call.reject("Chưa cập nhật được. Kiểm tra mạng hoặc bản phát hành rồi thử lại."); }
            finally { busy=false; }
        });
    }
    @PluginMethod public void check(PluginCall call) { if(Build.VERSION.SDK_INT<28) { try { call.resolve(info()); } catch(Exception e) { call.reject("Không hỗ trợ."); } return; } run(call, () -> {
        JSONObject next=verify(fetch("latest-android.json",65536));
        if (manifest==null || !manifest.getString("sha256").equals(next.getString("sha256"))) installer=null;
        manifest=next; state("");
    }); }
    @PluginMethod public void download(PluginCall call) { run(call, () -> {
        if (!newer()) throw new SecurityException();
        installer=null;
        File folder=new File(getContext().getCacheDir(),"updates"); if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException();
        File pending=new File(folder,"update.part"), target=new File(folder,"update.apk");
        try {
            try (FileOutputStream output=new FileOutputStream(pending)) {
                JSONArray parts=manifest.getJSONArray("parts");
                for(int i=0;i<parts.length();i++) {
                    JSONObject p=parts.getJSONObject(i); byte[] chunk=fetch(p.getString("name"),p.getLong("size"));
                    if(chunk.length!=p.getLong("size") || !hash(chunk).equals(p.getString("sha256"))) throw new SecurityException();
                    output.write(chunk);
                }
            }
            if(pending.length()!=manifest.getLong("size") || !hash(pending).equals(manifest.getString("sha256"))) throw new SecurityException();
            if(target.exists() && !target.delete()) throw new IOException();
            if(!pending.renameTo(target)) throw new IOException();
            installer=target; state("");
        } finally { if(pending.exists()) pending.delete(); }
    }); }
    @PluginMethod public void install(PluginCall call) { run(call, () -> {
        if(installer==null || !newer() || installer.length()!=manifest.getLong("size") || !hash(installer).equals(manifest.getString("sha256"))) throw new SecurityException();
        PackageManager pm=getContext().getPackageManager();
        if(!pm.canRequestPackageInstalls()) { state("permission"); return; }
        PackageInfo archive=pm.getPackageArchiveInfo(installer.getAbsolutePath(),PackageManager.GET_SIGNING_CERTIFICATES);
        PackageInfo current=installed();
        if(archive==null || !archive.packageName.equals(current.packageName) || archive.getLongVersionCode()!=manifest.getLong("build") || archive.signingInfo==null || current.signingInfo==null ||
            !Arrays.equals(archive.signingInfo.getApkContentsSigners(),current.signingInfo.getApkContentsSigners())) throw new SecurityException();
        PackageInstaller pi=pm.getPackageInstaller();
        // Recover only sessions created by this updater, never other package installs.
        int previous=getContext().getSharedPreferences(PREFS,0).getInt("session",-1);
        if(previous>=0) { try { pi.abandonSession(previous); } catch(Exception ignored) {} }
        PackageInstaller.SessionParams params=new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(current.packageName); params.setSize(installer.length());
        if(Build.VERSION.SDK_INT>=31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id=pi.createSession(params); boolean committed=false;
        try(PackageInstaller.Session session=pi.openSession(id)) {
            try(InputStream input=new FileInputStream(installer); OutputStream output=session.openWrite("base.apk",0,installer.length())) {
                byte[] buffer=new byte[65536]; int n; while((n=input.read(buffer))!=-1) output.write(buffer,0,n); session.fsync(output);
            }
            String token=UUID.randomUUID().toString();
            getContext().getSharedPreferences(PREFS,0).edit().putInt("session",id).putString("token",token).putString("status","installing").commit();
            confirmation=null;
            Intent callback=new Intent(getContext(),UpdateInstallReceiver.class).setAction(getContext().getPackageName()+".UPDATE_RESULT").putExtra("updateToken",token);
            int flags=PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT>=31 ? PendingIntent.FLAG_MUTABLE : 0);
            session.commit(PendingIntent.getBroadcast(getContext(),id,callback,flags).getIntentSender()); committed=true;
        } finally { if(!committed) { pi.abandonSession(id); state("failed"); } }
    }); }
    @PluginMethod public void status(PluginCall call) { try { call.resolve(info()); } catch(Exception e) { call.reject("Chưa đọc được trạng thái cập nhật."); } }
    @PluginMethod public void confirm(PluginCall call) {
        Intent intent=confirmation;
        if(intent==null) { state("failed"); call.reject("Hãy kiểm tra và thử cài lại bản cập nhật."); return; }
        confirmation=null;
        getActivity().runOnUiThread(() -> {
            try { getActivity().startActivity(intent); state("installing"); call.resolve(info()); }
            catch(Exception e) { state("failed"); call.reject("Chưa mở được xác nhận cài đặt."); }
        });
    }
    @PluginMethod public void openSettings(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try { getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getContext().getPackageName()))); call.resolve(); }
            catch(Exception e) { call.reject("Chưa mở được cài đặt Android."); }
        });
    }
    @Override protected void handleOnDestroy() { worker.shutdownNow(); super.handleOnDestroy(); }
}
