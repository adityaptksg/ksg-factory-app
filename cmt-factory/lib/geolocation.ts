"use client";

import type { Messages } from "@/lib/i18n";

export type Position = { latitude: number; longitude: number; accuracy: number };

/** Asks the device for a fresh GPS position. Rejects with a message that can be shown as it is. */
export function getPosition(t: Messages): Promise<Position> {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext) {
      reject(new Error(t.location.insecure));
      return;
    }
    if (!("geolocation" in navigator)) {
      reject(new Error(t.location.unsupported));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy }),
      (err) =>
        reject(new Error(
          err.code === err.PERMISSION_DENIED
            ? t.location.denied
            : err.code === err.TIMEOUT
              ? t.location.timeout
              : t.location.unavailable,
        )),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  });
}
