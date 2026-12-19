package app.gobunny.gearbunny;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import java.io.File;
import java.io.IOException;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class CaptureFilesTest {
    @Rule public TemporaryFolder temporary = new TemporaryFolder();

    @Test
    public void capturesStayInsideDedicatedAppCache() throws IOException {
        File cache = temporary.newFolder("cache");
        File capture = CaptureFiles.create(cache);
        assertEquals(new File(cache, "gb-camera").getCanonicalFile(), capture.getCanonicalFile().getParentFile());
        assertTrue(capture.getName().startsWith("capture_"));
        assertTrue(capture.getName().endsWith(".jpg"));
    }

    @Test
    public void cleanupRemovesOnlyExpiredCapturesNotOtherFiles() throws IOException {
        File cache = temporary.newFolder("cache");
        File capture = CaptureFiles.create(cache);
        File fresh = CaptureFiles.create(cache);
        File other = new File(capture.getParentFile(), "keep.txt");
        assertTrue(other.createNewFile());
        File external = temporary.newFile("Pictures-sentinel.jpg");
        long now = System.currentTimeMillis();
        assertTrue(capture.setLastModified(now - CaptureFiles.RETENTION_MS - 1));
        CaptureFiles.cleanup(cache, now);
        assertFalse(capture.exists());
        assertTrue(fresh.exists());
        assertTrue(other.exists());
        assertTrue(external.exists());
    }
}
