package app.gobunny.gearbunny;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.FileProvider;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;
import java.io.File;
import java.io.IOException;
import java.util.Arrays;

final class GearBunnyWebChromeClient extends BridgeWebChromeClient {
    private final Bridge bridge;
    private final ActivityResultLauncher<Intent> camera;
    private ValueCallback<Uri[]> callback;
    private Uri captureUri;
    private File captureFile;

    GearBunnyWebChromeClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
        camera = bridge.registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
            Uri uri = captureUri;
            File file = captureFile;
            ValueCallback<Uri[]> pending = callback;
            callback = null;
            captureUri = null;
            captureFile = null;
            if (uri != null) bridge.getContext().revokeUriPermission(uri,
                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            if (pending == null) return;
            boolean success = result.getResultCode() == Activity.RESULT_OK && file != null && file.length() > 0;
            pending.onReceiveValue(success ? new Uri[] { uri } : null);
            if (file != null) {
                if (!success) remove(file);
                else new Handler(Looper.getMainLooper()).postDelayed(() -> remove(file), CaptureFiles.RETENTION_MS);
            }
        });
        try {
            CaptureFiles.cleanup(bridge.getContext().getCacheDir(), System.currentTimeMillis());
        } catch (IOException error) {
            notice("Temporary camera files could not be removed.");
        }
    }

    @Override
    public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result, FileChooserParams params) {
        if (!params.isCaptureEnabled() || !Arrays.asList(params.getAcceptTypes()).contains("image/*")) {
            return super.onShowFileChooser(view, result, params);
        }
        if (callback != null) {
            result.onReceiveValue(null);
            notice("Finish the current photo capture first.");
            return true;
        }
        try {
            captureFile = CaptureFiles.create(bridge.getContext().getCacheDir());
            captureUri = FileProvider.getUriForFile(bridge.getContext(),
                bridge.getContext().getPackageName() + ".fileprovider", captureFile);
            Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            intent.putExtra(MediaStore.EXTRA_OUTPUT, captureUri);
            intent.setClipData(ClipData.newRawUri("Gear Bunny photo", captureUri));
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            callback = result;
            camera.launch(intent);
        } catch (IOException | ActivityNotFoundException | SecurityException error) {
            callback = null;
            if (captureUri != null) bridge.getContext().revokeUriPermission(captureUri,
                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            if (captureFile != null) remove(captureFile);
            captureFile = null;
            captureUri = null;
            result.onReceiveValue(null);
            notice("The camera could not open. Choose an existing photo instead.");
        }
        return true;
    }

    private void remove(File file) {
        if (file.exists() && !file.delete()) notice("A temporary camera file could not be removed.");
    }

    private void notice(String message) {
        Toast.makeText(bridge.getContext(), message, Toast.LENGTH_LONG).show();
    }
}
