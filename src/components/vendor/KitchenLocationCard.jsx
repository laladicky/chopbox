import { useEffect, useState } from "react";
import { LocateFixed, MapPin, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getCampusPlaces, getMyKitchenLocation, saveMyKitchenLocation } from "@/services/kitchenLocation";

// Phones can report a position that is kilometres off when GPS is off. Don't save those.
const MAX_ACCURACY_METRES = 150;

const LOCATION_ERRORS = {
  1: "Location is blocked. Allow it for ChopBox in your browser settings, or pick a place below.",
  2: "Your phone couldn't find where you are. Turn on location, or pick a place below.",
  3: "Finding your location took too long. Try again, or pick a place below.",
};

function getPhonePosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("This device can't share its location. Pick a place below."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (coords.accuracy > MAX_ACCURACY_METRES) {
          reject(new Error(`Your phone is only sure to within ${Math.round(coords.accuracy)} m. Turn on GPS and try again, or pick a place below.`));
          return;
        }
        resolve({ lat: coords.latitude, lng: coords.longitude });
      },
      (error) => reject(new Error(LOCATION_ERRORS[error.code] ?? LOCATION_ERRORS[2])),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

// Close enough to name the nearest place; distances across campus are only a few km.
function nearestPlace(location, places) {
  const metres = (place) => Math.hypot(
    (place.lat - location.lat) * 111320,
    (place.lng - location.lng) * 111320 * Math.cos((location.lat * Math.PI) / 180),
  );
  const nearest = places.reduce((best, place) => (!best || metres(place) < metres(best) ? place : best), null);
  return nearest ? { name: nearest.name, metres: metres(nearest) } : null;
}

function describe(location, places) {
  const nearest = nearestPlace(location, places);
  if (!nearest) return "Saved";
  if (nearest.metres < 30) return `At ${nearest.name}`;
  const distance = nearest.metres < 1000 ? `${Math.round(nearest.metres / 10) * 10} m` : `${(nearest.metres / 1000).toFixed(1)} km`;
  return `${distance} from ${nearest.name}`;
}

export default function KitchenLocationCard() {
  const [location, setLocation] = useState(null);
  const [places, setPlaces] = useState([]);
  const [placeId, setPlaceId] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;
    Promise.all([getMyKitchenLocation(), getCampusPlaces()])
      .then(([saved, campusPlaces]) => {
        if (!isMounted) return;
        setLocation(saved);
        setPlaces(campusPlaces);
        setIsReady(true);
      })
      .catch((loadError) => isMounted && setError(loadError.message));
    return () => {
      isMounted = false;
    };
  }, []);

  async function save(source, getPosition) {
    setBusy(source);
    setError("");
    try {
      setLocation(await saveMyKitchenLocation(await getPosition()));
      setPlaceId("");
      toast.success("Kitchen location saved.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="mt-5 rounded-3xl border border-zinc-200 bg-white p-5 shadow-2xl shadow-zinc-950/5 dark:border-zinc-800 dark:bg-zinc-900/70 dark:shadow-black/20 md:p-6">
      <div className="flex gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-zinc-950 text-white dark:bg-lime-300 dark:text-zinc-950">
          <MapPin className="size-5" />
        </div>
        <div>
          <h2 className="text-xl font-black tracking-tight text-zinc-950 dark:text-white">Kitchen location</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Riders see how far each drop-off is from your kitchen. Set this once, while you're at the kitchen.
          </p>
        </div>
      </div>

      {isReady ? (
        <>
          <p className="mt-5 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm font-bold text-zinc-950 dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-white">
            {location ? describe(location, places) : "Not set yet"}
          </p>

          <Button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => save("phone", getPhonePosition)}
            className="mt-4 h-12 w-full rounded-2xl px-6 font-black sm:w-auto"
          >
            {busy === "phone" ? <RefreshCw className="size-4 animate-spin" /> : <LocateFixed className="size-4" />}
            {busy === "phone" ? "Finding you" : "Use my current location"}
          </Button>

          <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <label className="block text-sm font-bold text-zinc-700 dark:text-zinc-300">
              Or pick the campus place closest to your kitchen
              <select
                value={placeId}
                disabled={Boolean(busy)}
                onChange={(event) => setPlaceId(event.target.value)}
                className="mt-2 h-12 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 text-sm font-bold text-zinc-950 outline-none transition-colors focus:border-orange-400 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-lime-300"
              >
                <option value="">Choose a place</option>
                {places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
              </select>
            </label>
            <Button
              type="button"
              variant="outline"
              disabled={!placeId || Boolean(busy)}
              onClick={() => save("place", async () => places.find((place) => place.id === placeId))}
              className="h-12 rounded-2xl px-6 font-black"
            >
              {busy === "place" ? "Saving" : "Use this place"}
            </Button>
          </div>
        </>
      ) : null}

      {error ? <p role="alert" className="mt-4 text-sm font-semibold text-red-600 dark:text-red-400">{error}</p> : null}
    </section>
  );
}
