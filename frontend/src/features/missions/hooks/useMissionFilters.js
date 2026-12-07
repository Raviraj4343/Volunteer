import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";

const BASE_DEFAULTS = { category: "all", distance: "10", date: "any", q: "", view: "list" };

// Filters live in the URL so they survive refreshes and can be shared.
// defaultDistance: "10" once we know where the user is; "any" while we only have the
// fallback city, so a new user isn't shown an empty list for a place they don't live in.
export function useMissionFilters({ defaultDistance = BASE_DEFAULTS.distance } = {}) {
  const [params, setParams] = useSearchParams();
  const DEFAULTS = useMemo(() => ({ ...BASE_DEFAULTS, distance: defaultDistance }), [defaultDistance]);

  const filters = useMemo(
    () => Object.fromEntries(Object.keys(DEFAULTS).map((key) => [key, params.get(key) ?? DEFAULTS[key]])),
    [params, DEFAULTS]
  );

  const setFilter = useCallback(
    (key, value) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value === DEFAULTS[key] || value == null) next.delete(key);
          else next.set(key, value);
          return next;
        },
        { replace: true }
      );
    },
    [setParams, DEFAULTS]
  );

  const resetFilters = useCallback(() => setParams({}, { replace: true }), [setParams]);

  const activeCount =
    (filters.category !== DEFAULTS.category) + (filters.distance !== DEFAULTS.distance) + (filters.date !== DEFAULTS.date) + Boolean(filters.q);

  return { filters, setFilter, resetFilters, activeCount };
}
