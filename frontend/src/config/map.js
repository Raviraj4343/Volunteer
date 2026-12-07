// Map tiles used by every Leaflet map in the app.
// CARTO's free basemaps now answer with an "API KEY REQUIRED" image, so the default is
// OpenStreetMap's standard tiles — fine for development and light traffic
// (https://operations.osmfoundation.org/policies/tiles/). Before a real launch, set
// VITE_MAP_TILE_URL (and VITE_MAP_ATTRIBUTION) to a provider with a key, e.g. MapTiler or Stadia.
export const TILE_URL = import.meta.env.VITE_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export const TILE_ATTRIBUTION =
  import.meta.env.VITE_MAP_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
