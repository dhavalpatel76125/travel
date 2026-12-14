"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function cssVar(name, fallback) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function busIconHtml(fill, ring) {
  return `<span style="box-sizing:border-box;display:grid;place-items:center;width:30px;height:30px;border-radius:999px;background:${fill};border:3px solid ${ring};color:${ring}">
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <rect x="3" y="1.75" width="10" height="10.5" rx="2" /><path d="M3 7.5h10M5.5 14.25v-2M10.5 14.25v-2" />
  </svg>
</span>`;
}

/** Puts the bus marker on the map, or moves it. `state` is the object built when the map loads. */
function placeBus(state, bus) {
  if (!state || !bus) return;
  if (state.marker) {
    state.marker.setLatLng([bus.lat, bus.lng]);
    return;
  }
  state.marker = state.L.marker([bus.lat, bus.lng], {
    icon: state.icon,
    keyboard: false,
    interactive: false,
    zIndexOffset: 1000,
    alt: "Estimated bus position",
  }).addTo(state.map);
}

/**
 * Leaflet map of the route. `stops`: [{ code, name, lat, lng }] (keep the array identity stable);
 * `bus`: { lat, lng } or null; `fromStop` / `toStop`: the passenger's stops, drawn filled.
 */
export function LiveMap({ stops, bus, fromStop, toStop, label }) {
  const elRef = useRef(null);
  const mapState = useRef(null);
  const latestBus = useRef(bus);
  const lat = bus?.lat;
  const lng = bus?.lng;

  // Keep the bus marker in step with the estimate.
  useEffect(() => {
    const next = lat == null || lng == null ? null : { lat, lng };
    latestBus.current = next;
    placeBus(mapState.current, next);
  }, [lat, lng]);

  // Build the map once per route; Leaflet is loaded in the browser only.
  useEffect(() => {
    let cancelled = false;
    let map = null;

    (async () => {
      const mod = await import("leaflet");
      const L = mod.default ?? mod; // CommonJS build: default; ES build: the namespace
      if (cancelled || !elRef.current) return;

      const action = cssVar("--color-action", "#1f4fb0");
      const paper = cssVar("--color-paper", "#fbfaf8");

      map = L.map(elRef.current, { scrollWheelZoom: false, zoomSnap: 0.25 });
      map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
      L.tileLayer(TILE_URL, { maxZoom: 18, attribution: TILE_ATTRIBUTION }).addTo(map);

      const latlngs = stops.map((s) => [s.lat, s.lng]);
      L.polyline(latlngs, { color: action, weight: 4, opacity: 0.85 }).addTo(map);

      for (const s of stops) {
        const mine = s.code === fromStop || s.code === toStop;
        L.circleMarker([s.lat, s.lng], {
          radius: mine ? 7 : 5,
          color: action,
          weight: 2,
          fillColor: mine ? action : paper,
          fillOpacity: 1,
        })
          .bindTooltip(s.name, { direction: "top", offset: [0, -6] })
          .addTo(map);
      }

      map.fitBounds(L.latLngBounds(latlngs), { padding: [36, 36] });

      const icon = L.divIcon({
        className: "",
        html: busIconHtml(action, paper),
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });
      mapState.current = { L, map, icon, marker: null };
      placeBus(mapState.current, latestBus.current);
    })();

    return () => {
      cancelled = true;
      if (map) map.remove();
      mapState.current = null;
    };
  }, [stops, fromStop, toStop]);

  return (
    <div className="relative isolate z-0 overflow-hidden rounded-md border border-line">
      <div
        ref={elRef}
        role="region"
        aria-label={label}
        className="h-[320px] w-full md:h-[420px]"
        style={{ background: "var(--color-surface)", fontFamily: "var(--font-sans)" }}
      />
    </div>
  );
}
