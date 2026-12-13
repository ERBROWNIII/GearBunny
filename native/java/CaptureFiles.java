package app.gobunny.gearbunny;

import java.io.File;
import java.io.IOException;

final class CaptureFiles {
    static final long RETENTION_MS = 5 * 60 * 1000;

    private CaptureFiles() {}

    static File create(File cache) throws IOException {
        File directory = new File(cache, "gb-camera");
        if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException("Camera cache unavailable");
        cleanup(cache, System.currentTimeMillis());
        return File.createTempFile("capture_", ".jpg", directory);
    }

    static void cleanup(File cache, long now) throws IOException {
        File directory = new File(cache, "gb-camera");
        if (!directory.exists()) return;
        File[] files = directory.listFiles();
        if (files == null) throw new IOException("Camera cache unavailable");
        for (File file : files) {
            if (file.isFile() && file.getName().startsWith("capture_") && file.getName().endsWith(".jpg")
                && now - file.lastModified() >= RETENTION_MS && !file.delete()) {
                throw new IOException("Temporary capture could not be removed");
            }
        }
    }
}
