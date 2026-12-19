package app.gobunny.gearbunny;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;

final class TransferPolicy {
    static final int MAX_ROUTE_BYTES = 2 * 1024 * 1024;
    static final int MAX_EXPORT_BYTES = 32 * 1024 * 1024;
    static final int MAX_TEXT_LENGTH = 65536;

    private TransferPolicy() {}

    static String safeName(String name) {
        if (name == null || name.isEmpty()) return "gearbunny-export";
        String clean = name.replaceAll("[^A-Za-z0-9._-]", "-");
        clean = clean.replaceAll("^\\.+", "");
        return clean.isEmpty() ? "gearbunny-export" : clean.substring(0, Math.min(120, clean.length()));
    }

    static byte[] readRoute(InputStream stream) throws IOException {
        if (stream == null) throw new IOException("Route stream unavailable");
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int size;
        while ((size = stream.read(buffer)) != -1) {
            if (out.size() + size > MAX_ROUTE_BYTES) throw new IOException("Route is too large");
            out.write(buffer, 0, size);
        }
        if (out.size() == 0) throw new IOException("Route is empty");
        return out.toByteArray();
    }
}
