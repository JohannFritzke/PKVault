import React from 'react';
import { useFriendsPresence } from '../data/sdk/friends/friends.gen';

const HEARTBEAT_MS = 60_000;
/** no mouse, keyboard or touch for this long = away */
const IDLE_MS = 5 * 60_000;

/**
 * Tells the server the app is open, about every minute, so friends see online / away / offline.
 * Away = the window is hidden or minimized, or nothing was done for 5 minutes.
 * The backend ignores it when not logged in.
 */
export const FriendsPresenceWatcher: React.FC = () => {
    const { mutate } = useFriendsPresence();

    React.useEffect(() => {
        let lastInput = Date.now();
        let lastAway: boolean | undefined;

        const isAway = () => document.visibilityState === 'hidden' || Date.now() - lastInput > IDLE_MS;

        const send = () => {
            lastAway = isAway();
            mutate({ params: { away: lastAway } });
        };

        // only when it changes: the heartbeat sends it anyway
        const sendIfChanged = () => {
            if (isAway() !== lastAway)
                send();
        };

        const onInput = () => {
            lastInput = Date.now();
            if (lastAway)
                send();
        };

        const events = [ 'pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart' ] as const;
        events.forEach(event => window.addEventListener(event, onInput, { passive: true }));
        document.addEventListener('visibilitychange', sendIfChanged);

        send();
        const heartbeat = window.setInterval(send, HEARTBEAT_MS);
        const idleCheck = window.setInterval(sendIfChanged, 30_000);

        return () => {
            events.forEach(event => window.removeEventListener(event, onInput));
            document.removeEventListener('visibilitychange', sendIfChanged);
            window.clearInterval(heartbeat);
            window.clearInterval(idleCheck);
        };
    }, [ mutate ]);

    return null;
};
