package app.gobunny.gearbunny;

import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        registerPlugin(GearBunnyPlugin.class);
        super.onCreate(savedInstanceState);
        bridge.getWebView().setWebChromeClient(new GearBunnyWebChromeClient(bridge));
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            setRecentsScreenshotEnabled(false);
        }
    }

    @Override
    public void onPause() {
        if (bridge != null) {
            bridge.triggerWindowJSEvent("gearbunnyPause");
        }
        super.onPause();
    }
}
