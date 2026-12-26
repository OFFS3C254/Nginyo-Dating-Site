import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False until the page's scripts run. A form we submit by hand must keep its
 * button off until then: the browser would send it itself, putting the
 * answers in the page address.
 */
export const useReady = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
