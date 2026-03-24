import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix default leaflet icons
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
  geometry: [number, number][]; // [lng, lat] pairs from OSRM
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

const ROUTE_COLORS = ["#3b82f6", "#f59e0b", "#10b981"];
const ROUTE_LABELS = ["Rota Principal", "Rota Alternativa 1", "Rota Alternativa 2"];

export default function RouteMap({ origin, destination, routes, selectedRoute, onSelectRoute }: RouteMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const polylinesRef = useRef<L.Polyline[]>([]);
  const markersRef = useRef<L.Marker[]>([]);

  // Initialize map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    mapRef.current = L.map(containerRef.current, {
      center: [-15.8, -47.9],
      zoom: 5,
      zoomControl: true,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    }).addTo(mapRef.current);
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  // Update routes and markers when data changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Clear old layers
    polylinesRef.current.forEach(p => p.remove());
    polylinesRef.current = [];
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    const bounds: L.LatLngTuple[] = [];

    // Draw routes (unselected first, selected on top)
    const ordered = [...routes].sort((a, b) =>
      a.index === selectedRoute ? 1 : b.index === selectedRoute ? -1 : 0
    );

    ordered.forEach(route => {
      const latlngs: L.LatLngTuple[] = route.geometry.map(([lng, lat]) => [lat, lng]);
      const isSelected = route.index === selectedRoute;
      const poly = L.polyline(latlngs, {
        color: route.color,
        weight: isSelected ? 5 : 3,
        opacity: isSelected ? 1 : 0.45,
        dashArray: isSelected ? undefined : "8 6",
      }).addTo(map);
      poly.on("click", () => onSelectRoute(route.index));
      poly.bindTooltip(
        `<strong>${ROUTE_LABELS[route.index] ?? `Rota ${route.index + 1}`}</strong><br/>${route.distanceKm.toFixed(0)} km · ${Math.round(route.durationMin / 60)}h${Math.round(route.durationMin % 60)}min`,
        { sticky: true }
      );
      polylinesRef.current.push(poly);
      latlngs.forEach(ll => bounds.push(ll));
    });

    // Origin marker
    if (origin) {
      const icon = L.divIcon({
        className: "",
        html: `<div style="background:#22c55e;color:white;border-radius:50% 50% 50% 0;width:28px;height:28px;transform:rotate(-45deg);border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><span style="transform:rotate(45deg);font-size:12px;font-weight:bold;">O</span></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 28],
      });
      const m = L.marker([origin.lat, origin.lng], { icon })
        .addTo(map)
        .bindPopup(`<strong>Origem</strong><br/>${origin.label}`);
      markersRef.current.push(m);
      bounds.push([origin.lat, origin.lng]);
    }

    // Destination marker
    if (destination) {
      const icon = L.divIcon({
        className: "",
        html: `<div style="background:#ef4444;color:white;border-radius:50% 50% 50% 0;width:28px;height:28px;transform:rotate(-45deg);border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><span style="transform:rotate(45deg);font-size:12px;font-weight:bold;">D</span></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 28],
      });
      const m = L.marker([destination.lat, destination.lng], { icon })
        .addTo(map)
        .bindPopup(`<strong>Destino</strong><br/>${destination.label}`);
      markersRef.current.push(m);
      bounds.push([destination.lat, destination.lng]);
    }

    // Fit map to all content
    if (bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds as L.LatLngTuple[]), { padding: [30, 30] });
    }
  }, [routes, origin, destination, selectedRoute, onSelectRoute]);

  return (
    <div ref={containerRef} style={{ width: "100%", height: "100%", minHeight: 320 }} className="rounded-2xl overflow-hidden" />
  );
}
