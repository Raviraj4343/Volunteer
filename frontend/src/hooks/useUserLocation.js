import { useQuery } from "@tanstack/react-query";
import { DEFAULT_LOCATION } from "@/config/site";
import { usersApi } from "@/services/api";

// Where distances are measured from: the home location saved on the user's
// profile (Profile → Edit → "Use my current location"), else a sensible default.
// Shares the ["me"] query with useMe(), so this costs no extra request.
export function useUserLocation() {
  const { data: me, isPending } = useQuery({ queryKey: ["me"], queryFn: usersApi.me, staleTime: 5 * 60_000 });
  // `ready` lets queries wait for the profile, so the list isn't fetched twice (default → home).
  const ready = !isPending;
  const home = me?.homeLocation;
  if (home?.lat != null && home?.lng != null) {
    return { lat: home.lat, lng: home.lng, label: me.city || "Your home area", isDefault: false, ready };
  }
  return { ...DEFAULT_LOCATION, isDefault: true, ready };
}

/** One-shot browser geolocation as a promise, with friendly error messages. */
export function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Your browser can't share your location."));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? "Location permission was denied. Allow it in your browser settings and try again."
              : "We couldn't get your location. Try again in a moment."
          )
        ),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 }
    );
  });
}
