package com.dietdiary.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInstaller;

public final class UpdateInstallReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context,Intent intent) {
        SharedPreferences prefs=context.getSharedPreferences(DietDiaryUpdaterPlugin.PREFS,0);
        String token=prefs.getString("token",null);
        if(token==null || !token.equals(intent.getStringExtra("updateToken")) || intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID,-2)!=prefs.getInt("session",-1)) return;
        int status=intent.getIntExtra(PackageInstaller.EXTRA_STATUS,PackageInstaller.STATUS_FAILURE);
        String state;
        if(status==PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirmation=intent.getParcelableExtra(Intent.EXTRA_INTENT);
            DietDiaryUpdaterPlugin.confirmation=confirmation;
            state=confirmation==null ? "failed" : "confirmation";
        } else {
            state=status==PackageInstaller.STATUS_SUCCESS ? "success" : "failed";
            DietDiaryUpdaterPlugin.confirmation=null;
            prefs.edit().remove("token").remove("session").apply();
        }
        // Only status enums, never installer exceptions or identity in logs.
        prefs.edit().putString("status",state).apply();
    }
}
