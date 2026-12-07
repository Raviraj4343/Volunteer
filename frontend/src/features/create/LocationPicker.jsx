import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { Crosshair, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getCurrentPosition } from "@/hooks/useUserLocation";
import { cn } from "@/lib/utils";
import { TILE_ATTRIBUTION, TILE_URL } from "@/config/map";

const pinIcon = L.divIcon({
  className: "mission-pin",
  html: `<div class="flex size-11 items-center justify-center rounded-full rounded-br-none rotate-45 border-[3px] border-white bg-[var(--primary)] shadow-[0_6px_16px_rgb(0_0_0/0.3)]"><span class="block size-3 -rotate-45 rounded-full bg-white"></span></div>`,
  iconSize: [44, 44],
  iconAnchor: [22, 44],
});

function ClickToPlace({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function FlyTo({ point }) {
  const map = useMap();
  useEffect(() => {
    if (point) map.flyTo([point.lat, point.lng], Math.max(map.getZoom(), 15), { duration: 0.6 });
  }, [map, point]);
  return null;
}

const round = (n) => Math.round(n * 1e6) / 1e6;

/** Tap the map (or drag the pin) to choose exactly where people should meet. */
export function LocationPicker({ value, onChange, center, invalid }) {
  const [flyTarget, setFlyTarget] = useState(null);
  const [locating, setLocating] = useState(false);
  const start = useMemo(() => (value?.lat != null ? value : center), []); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (point) => onChange({ lat: round(point.lat), lng: round(point.lng) });

  const markerHandlers = useMemo(
    () => ({ dragend: (e) => pick(e.target.getLatLng()) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const useMine = async () => {
    setLocating(true);
    try {
      const pos = await getCurrentPosition();
      pick(pos);
      setFlyTarget(pos);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLocating(false);
    }
  };

  return (
    <div>
      <div className={cn("relative isolate h-64 overflow-hidden rounded-2xl border sm:h-72", invalid && "border-destructive ring-[3px] ring-destructive/20")}>
        <MapContainer center={[start.lat, start.lng]} zoom={14} className="size-full" scrollWheelZoom>
          <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
          <ClickToPlace onPick={pick} />
          <FlyTo point={flyTarget} />
          {value?.lat != null && (
            <Marker position={[value.lat, value.lng]} icon={pinIcon} draggable eventHandlers={markerHandlers} />
          )}
        </MapContainer>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={useMine}
          disabled={locating}
          className="absolute top-3 right-3 z-[1000] bg-background shadow-card"
        >
          {locating ? <Loader2 className="animate-spin" /> : <Crosshair />} Use my location
        </Button>
        {value?.lat == null && (
          <p className="pointer-events-none absolute inset-x-0 bottom-3 z-[1000] mx-auto w-fit rounded-full bg-foreground/85 px-3 py-1.5 text-xs font-semibold text-background">
            Tap the map to drop a pin
          </p>
        )}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {value?.lat != null
          ? "Drag the pin to fine-tune. Members check in within 300 m of this spot."
          : "Pick the exact meeting point — members check in when they're within 300 m of it."}
      </p>
    </div>
  );
}
