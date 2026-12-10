package com.dietdiary.app;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DietDiarySpeechPlugin.class);
        registerPlugin(DietDiaryUpdaterPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
