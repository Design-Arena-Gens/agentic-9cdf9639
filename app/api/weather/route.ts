import { NextRequest } from 'next/server';

async function geocode(city: string) {
  const u = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
  const r = await fetch(u, { next: { revalidate: 3600 } });
  if (!r.ok) throw new Error('geocode failed');
  const j = await r.json();
  const item = j?.results?.[0];
  if (!item) throw new Error('no results');
  return { lat: item.latitude as number, lon: item.longitude as number, name: item.name as string };
}

async function currentWeather(lat: number, lon: number) {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,wind_speed_10m&timezone=auto`;
  const r = await fetch(u, { next: { revalidate: 300 } });
  if (!r.ok) throw new Error('weather failed');
  return r.json();
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();
  if (!q) return new Response(JSON.stringify({ error: 'missing q' }), { status: 400 });
  try {
    const { lat, lon } = await geocode(q);
    const data = await currentWeather(lat, lon);
    return new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: 'failed' }), { status: 500 });
  }
}
