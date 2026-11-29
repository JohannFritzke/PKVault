import React from 'react';

// opened state of the friends drawer, shared with the bell (a friend notification opens it)
let opened = false;
const listeners = new Set<() => void>();

export const setFriendsDrawerOpened = (value: boolean | ((current: boolean) => boolean)) => {
    opened = typeof value === 'function' ? value(opened) : value;
    listeners.forEach(listener => listener());
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export const useFriendsDrawerOpened = () => React.useSyncExternalStore(subscribe, () => opened);
