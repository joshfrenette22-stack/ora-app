package com.joshfrenette.prayerwarrior;

// Keep the two stages of opt-out separate. Once unsubscribed, a retry should
// only remove the token, never request a fresh one to unsubscribe again.
enum AnnouncementState {
    OFF, SUBSCRIBING, ON, UNSUBSCRIBING, DELETING;

    boolean optedIn() {
        return this == ON || this == SUBSCRIBING;
    }

    AnnouncementState choose(boolean enabled) {
        if (enabled == optedIn()) return this;
        return enabled ? SUBSCRIBING : UNSUBSCRIBING;
    }

    AnnouncementState completed() {
        switch (this) {
            case SUBSCRIBING: return ON;
            case UNSUBSCRIBING: return DELETING;
            case DELETING: return OFF;
            default: return this;
        }
    }
}
