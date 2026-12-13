package app.gobunny.gearbunny;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "GearBunny")
public class GearBunnyPlugin extends Plugin {
    @PluginMethod
    public void saveFile(PluginCall call) {
        String data = call.getString("data");
        if (data == null || data.length() > ((TransferPolicy.MAX_EXPORT_BYTES + 2L) / 3) * 4) {
            call.reject("Export is missing or exceeds 32 MB");
            return;
        }
        try {
            if (Base64.decode(data, Base64.NO_WRAP).length > TransferPolicy.MAX_EXPORT_BYTES) {
                call.reject("Export exceeds 32 MB");
                return;
            }
        } catch (IllegalArgumentException error) {
            call.reject("Invalid export encoding");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(call.getString("type", "application/octet-stream"));
        intent.putExtra(Intent.EXTRA_TITLE, TransferPolicy.safeName(call.getString("name")));
        startActivityForResult(call, intent, "savedFile");
    }

    @ActivityCallback
    private void savedFile(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent intent = result.getData();
        Uri uri = intent == null ? null : intent.getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            call.reject("Save cancelled", "CANCELLED");
            return;
        }
        getBridge().execute(() -> {
            try (OutputStream stream = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (stream == null) throw new IOException("Destination unavailable");
                stream.write(Base64.decode(call.getString("data"), Base64.NO_WRAP));
                stream.flush();
                call.resolve();
            } catch (IOException | IllegalArgumentException | SecurityException error) {
                call.reject("File could not be saved. Check the destination and try again.");
            }
        });
    }

    @PluginMethod
    public void takeShared(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            Intent intent = getActivity().getIntent();
            if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) {
                call.resolve(new JSObject().put("available", false));
                return;
            }
            // Consume once; shared content is never persisted in preferences or logs.
            getActivity().setIntent(new Intent(getActivity(), MainActivity.class));
            getBridge().execute(() -> readShared(call, intent));
        });
    }

    @SuppressWarnings("deprecation")
    private void readShared(PluginCall call, Intent intent) {
        try {
            JSObject result = new JSObject().put("available", true);
            if ("text/plain".equals(intent.getType())) {
                CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
                if (text == null || text.length() > TransferPolicy.MAX_TEXT_LENGTH) {
                    call.reject("Shared text is missing or too long");
                    return;
                }
                result.put("text", text.toString());
                result.put("files", new JSArray());
            } else if ("application/gpx+xml".equals(intent.getType())) {
                Uri uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if (uri == null || !"content".equals(uri.getScheme())) {
                    call.reject("Share a GPX file from a content provider");
                    return;
                }
                try (InputStream stream = getContext().getContentResolver().openInputStream(uri)) {
                    String text = new String(TransferPolicy.readRoute(stream), StandardCharsets.UTF_8);
                    result.put("text", "");
                    result.put("files", new JSArray().put(new JSObject().put("name", "shared-route.gpx").put("text", text)));
                }
            } else {
                call.reject("Only text and GPX shares are supported");
                return;
            }
            call.resolve(result);
        } catch (IOException | SecurityException | IllegalArgumentException error) {
            call.reject("Shared content could not be read");
        }
    }
}
