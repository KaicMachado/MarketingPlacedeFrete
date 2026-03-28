import { Controller, Get, Query, HttpException, HttpStatus } from '@nestjs/common';

const STATE_TO_UF: Record<string, string> = {
  "Acre":"AC","Alagoas":"AL","Amapá":"AP","Amazonas":"AM","Bahia":"BA",
  "Ceará":"CE","Distrito Federal":"DF","Espírito Santo":"ES","Goiás":"GO",
  "Maranhão":"MA","Mato Grosso":"MT","Mato Grosso do Sul":"MS","Minas Gerais":"MG",
  "Pará":"PA","Paraíba":"PB","Paraná":"PR","Pernambuco":"PE","Piauí":"PI",
  "Rio de Janeiro":"RJ","Rio Grande do Norte":"RN","Rio Grande do Sul":"RS",
  "Rondônia":"RO","Roraima":"RR","Santa Catarina":"SC","São Paulo":"SP",
  "Sergipe":"SE","Tocantins":"TO",
};

const UF_TO_STATE: Record<string, string> = Object.fromEntries(
  Object.entries(STATE_TO_UF).map(([k, v]) => [v, k])
);

interface CityResult {
  lat: string;
  lon: string;
  label: string;
  cityName: string;
  stateName: string;
  uf: string;
}

@Controller('cities')
export class CitiesController {
  @Get('search')
  async search(@Query('q') q: string): Promise<CityResult[]> {
    if (!q || q.trim().length < 1) return [];

    const trimmed = q.trim();
    const ufQuery = UF_TO_STATE[trimmed.toUpperCase()];
    const searchTerm = ufQuery ?? trimmed;

    // Tenta Photon primeiro
    try {
      const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(searchTerm)}&lang=pt&limit=12&bbox=-73.9872,-33.7683,-34.7299,5.2718`;
      const res = await fetch(photonUrl, { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const data = await res.json() as { features: any[] };
        const CITY_TYPES = new Set(['city','town','village','municipality','borough','suburb','locality','hamlet','district']);
        const seen = new Set<string>();
        const items: CityResult[] = [];
        for (const f of data.features ?? []) {
          const p = f.properties ?? {};
          if ((p.countrycode ?? '').toUpperCase() !== 'BR') continue;
          const cityName: string = p.name ?? p.city ?? p.municipality ?? '';
          if (!cityName) continue;
          const t = (p.type ?? '').toLowerCase();
          if (!CITY_TYPES.has(t)) continue;
          const stateName: string = p.state ?? '';
          const uf = STATE_TO_UF[stateName] ?? stateName.slice(0, 2).toUpperCase();
          const label = uf ? `${cityName}, ${uf}` : cityName;
          if (seen.has(label)) continue;
          seen.add(label);
          const [lng, lat] = f.geometry.coordinates as [number, number];
          items.push({ lat: String(lat), lon: String(lng), label, cityName, stateName, uf });
          if (items.length >= 8) break;
        }
        if (items.length > 0) return items;
      }
    } catch (_) {}

    // Fallback: Nominatim (OpenStreetMap)
    try {
      const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchTerm + ', Brasil')}&format=json&addressdetails=1&limit=10&accept-language=pt-BR&countrycodes=br`;
      const res = await fetch(nomUrl, {
        signal: AbortSignal.timeout(6000),
        headers: { 'User-Agent': 'FreteRas/1.0 (marketplace de fretes)' },
      });
      if (res.ok) {
        const data = await res.json() as any[];
        const PLACE_TYPES = new Set(['city','town','village','municipality','administrative','suburb','hamlet','locality']);
        const seen = new Set<string>();
        const items: CityResult[] = [];
        for (const item of data) {
          const addr = item.address ?? {};
          const cityName: string = addr.city ?? addr.town ?? addr.village ?? addr.municipality ?? addr.county ?? '';
          if (!cityName) continue;
          const t = (item.type ?? item.addresstype ?? '').toLowerCase();
          if (!PLACE_TYPES.has(t) && !item.display_name?.includes('Brasil')) {
            if (!['city','town','village'].includes(t)) continue;
          }
          const stateName: string = addr.state ?? '';
          const uf = STATE_TO_UF[stateName] ?? '';
          const label = uf ? `${cityName}, ${uf}` : cityName;
          if (seen.has(label)) continue;
          seen.add(label);
          items.push({
            lat: String(item.lat),
            lon: String(item.lon),
            label,
            cityName,
            stateName,
            uf,
          });
          if (items.length >= 8) break;
        }
        if (items.length > 0) return items;
      }
    } catch (_) {}

    return [];
  }
}
