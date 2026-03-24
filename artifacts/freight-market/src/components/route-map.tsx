import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

export interface RouteOption {
  index: number;
  distanceKm: number;
  durationMin: number;
  geometry: [number, number][];
  label: string;
  color: string;
}

interface RouteMapProps {
  origin: { lat: number; lng: number; label: string } | null;
  destination: { lat: number; lng: number; label: string } | null;
  routes: RouteOption[];
  selectedRoute: number;
  onSelectRoute: (idx: number) => void;
}

function makeMarkerIcon(color: string, letter: string) {
  return L.divIcon({
    className: "",
    html: `<div style="
      background:${color};color:white;
      border-radius:50% 50% 50% 0;
      width:32px;height:32px;
      transform:rotate(-45deg);
      border:2.5px solid white;
      box-shadow:0 3px 8px rgba(0,0,0,0.35);
      display:flex;align-items:center;justify-content:center;">
      <span style="transform:rotate(45deg);font-size:13px;font-weight:800;line-height:1;">${letter}</span>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
}

export default function RouteMap({ origin, destination, routes, selectedRoute, onSelectRoute }: RouteMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const polylinesRef = useRef<L.Polyline[]>([]);
  const markersRef = useRef<L.Marker[]>([]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    mapRef.current = L.map(containerRef.current, {
      center: [-15.8, -47.9],
      zoom: 5,
      zoomControl: true,
      attributionControl: true,
    });

    // CartoDB Voyager — estilo moderno similar ao Google Maps, gratuito e sem API key
    L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · © <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: "abcd",
      maxZoom: 19,
    }).addTo(mapRef.current);

    return () => { mapRef.current?.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    polylinesRef.current.forEach(p => p.remove());
    polylinesRef.current = [];
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    const bounds: L.LatLngTuple[] = [];

    // Draw unselected first, then selected on top
    const ordered = [...routes].sort((a, b) =>
      a.index === selectedRoute ? 1 : b.index === selectedRoute ? -1 : 0
    );

    ordered.forEach(route => {
      const latlngs: L.LatLngTuple[] = route.geometry.map(([lng, lat]) => [lat, lng]);
      const isSel = route.index === selectedRoute;
      const poly = L.polyline(latlngs, {
        color: route.color,
        weight: isSel ? 6 : 3.5,
        opacity: isSel ? 0.95 : 0.4,
        dashArray: isSel ? undefined : "10 7",
        lineCap: "round",
        lineJoin: "round",
      }).addTo(map);
      poly.on("click", () => onSelectRoute(route.index));
      const h = Math.floor(route.durationMin / 60);
      const m = Math.round(route.durationMin % 60);
      poly.bindTooltip(
        `<strong>${route.label}</strong><br/>${route.distanceKm.toFixed(0)} km · ${h}h${String(m).padStart(2, "0")}min`,
        { sticky: true, className: "leaflet-tooltip-route" }
      );
      polylinesRef.current.push(poly);
      latlngs.forEach(ll => bounds.push(ll));
    });

    if (origin) {
      const m = L.marker([origin.lat, origin.lng], { icon: makeMarkerIcon("#22c55e", "A") })
        .addTo(map).bindPopup(`<strong>🟢 Origem</strong><br/>${origin.label}`);
      markersRef.current.push(m);
      bounds.push([origin.lat, origin.lng]);
    }
    if (destination) {
      const m = L.marker([destination.lat, destination.lng], { icon: makeMarkerIcon("#ef4444", "B") })
        .addTo(map).bindPopup(`<strong>🔴 Destino</strong><br/>${destination.label}`);
      markersRef.current.push(m);
      bounds.push([destination.lat, destination.lng]);
    }

    if (bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds as L.LatLngTuple[]), { padding: [40, 40], maxZoom: 14 });
    }
  }, [routes, origin, destination, selectedRoute, onSelectRoute]);

  return (
    <div ref={containerRef}
      style={{ width: "100%", height: "100%", minHeight: 320 }}
      className="rounded-2xl overflow-hidden" />
  );
}
