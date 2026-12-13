package app.gobunny.gearbunny;

final class WalletLifecycle {
    static final long BACKGROUND_GRACE_MS = 30000;
    private long backgroundAt = -1;

    void paused(long elapsedRealtime) {
        if (backgroundAt < 0) backgroundAt = elapsedRealtime;
    }

    boolean resumed(long elapsedRealtime) {
        boolean expired = backgroundAt >= 0 && elapsedRealtime - backgroundAt >= BACKGROUND_GRACE_MS;
        backgroundAt = -1;
        return expired;
    }
}
