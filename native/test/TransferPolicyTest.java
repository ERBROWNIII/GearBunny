package app.gobunny.gearbunny;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertThrows;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import org.junit.Test;

public class TransferPolicyTest {
    @Test
    public void routeAtLimitIsPreserved() throws IOException {
        byte[] data = new byte[TransferPolicy.MAX_ROUTE_BYTES];
        data[0] = '<';
        assertArrayEquals(data, TransferPolicy.readRoute(new ByteArrayInputStream(data)));
    }

    @Test
    public void oversizedAndEmptyRoutesFailClosed() {
        assertThrows(IOException.class, () -> TransferPolicy.readRoute(
            new ByteArrayInputStream(new byte[TransferPolicy.MAX_ROUTE_BYTES + 1])));
        assertThrows(IOException.class, () -> TransferPolicy.readRoute(new ByteArrayInputStream(new byte[0])));
        assertThrows(IOException.class, () -> TransferPolicy.readRoute(null));
    }

    @Test
    public void exportNamesCannotEscapeOrBecomeHiddenPaths() {
        assertEquals("-wallet.pdf", TransferPolicy.safeName("../wallet.pdf"));
        assertEquals("gearbunny-export", TransferPolicy.safeName(".."));
        assertEquals("gearbunny-export", TransferPolicy.safeName(null));
        assertEquals("a".repeat(120), TransferPolicy.safeName("a".repeat(200)));
        assertEquals("gear-backup.gbbackup", TransferPolicy.safeName("gear-backup.gbbackup"));
    }
}
