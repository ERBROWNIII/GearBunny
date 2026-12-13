package app.gobunny.gearbunny;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import org.junit.Test;

public class WalletLifecycleTest {
    @Test
    public void shortFilePickerVisitKeepsExistingGracePeriod() {
        WalletLifecycle lifecycle = new WalletLifecycle();
        lifecycle.paused(1000);
        assertFalse(lifecycle.resumed(30999));
        assertFalse(lifecycle.resumed(90000));
    }

    @Test
    public void locksExactlyAtThirtySecondsAndAfterSuspension() {
        WalletLifecycle lifecycle = new WalletLifecycle();
        lifecycle.paused(1000);
        assertTrue(lifecycle.resumed(31000));
        lifecycle.paused(40000);
        assertTrue(lifecycle.resumed(400000));
    }

    @Test
    public void repeatedPauseCannotExtendTheGracePeriod() {
        WalletLifecycle lifecycle = new WalletLifecycle();
        lifecycle.paused(1000);
        lifecycle.paused(30000);
        assertTrue(lifecycle.resumed(31000));
    }
}
