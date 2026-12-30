import { withSupabase } from 'npm:@supabase/server@1';

const WATER_URL = 'https://publicinfobanjir.water.gov.my/index.php/aras-air/data-paras-air/aras-air-data/?state=SEL&district=ALL&station=ALL';
const RAIN_URL = 'https://publicinfobanjir.water.gov.my/wp-content/themes/shapely/agency/searchresultrainfall.php?state=SEL&district=ALL&station=ALL';
const JKR_URL = 'https://bencana.jkr.gov.my/portal/disasters?page=1&state_id=11&disaster=all';
const WATER_SOURCE = 'https://publicinfobanjir.water.gov.my/aras-air/data-paras-air/?state=SEL';
const RAIN_SOURCE = 'https://publicinfobanjir.water.gov.my/hujan/data-hujan/?state=SEL';
const JKR_SOURCE = 'https://bencana.jkr.gov.my/';

function cleanCell(html: string): string {
  return html
    .replace(/<br\s*\/?\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_match, code) => String.fromCodePoint(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

function stationKey(prefix: string, district: string, title: string): string {
  const slug = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${prefix}-${slug(district)}-${slug(title)}`;
}

function sourceTimestamp(value: string): string | null {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}:\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const [, day, month, year, hourMinute, seconds = '00'] = match;
  return `${year}-${month}-${day}T${hourMinute}:${seconds}+08:00`;
}

function numeric(value: string): number | null {
  if (!value || value === '-' || value === '-9999.0') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

async function getText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'TeduhFloodPrototype/1.0 (public JPS data sync)' },
  });
  if (!response.ok) throw new Error(`Source request failed (${response.status}) for ${url}`);
  return await response.text();
}

async function getJson(url: string): Promise<Record<string, unknown>> {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Source request failed (${response.status}) for ${url}`);
  return await response.json();
}

function parseWaterLevels(html: string) {
  const rows: Record<string, unknown>[] = [];
  for (const match of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...match[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(cell => cleanCell(cell[1]));
    if (cells.length < 12 || !/^\d+$/.test(cells[0])) continue;
    const level = numeric(cells[7]);
    const observedAt = sourceTimestamp(cells[6]);
    if (level === null || !observedAt || !cells[2] || !cells[3]) continue;
    rows.push({
      station_key: stationKey('wl', cells[3], cells[2]),
      title: cells[2], district: cells[3], river_basin: cells[4] || '', level_m: level,
      normal_m: numeric(cells[8]), alert_m: numeric(cells[9]),
      warning_m: numeric(cells[10]), danger_m: numeric(cells[11]),
      observed_at: observedAt, source_url: WATER_SOURCE, is_dummy: false,
    });
  }
  return rows;
}

function parseRainfall(html: string) {
  const rows: Record<string, unknown>[] = [];
  const starts = [...html.matchAll(/<td\s+data-th=['"]No['"]>\s*\d+\s*<\/td>/gi)];
  for (let i = 0; i < starts.length; i++) {
    const start = starts[i].index!;
    const end = i + 1 < starts.length ? starts[i + 1].index! : html.length;
    const segment = html.slice(start, end);
    const cells = [...segment.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(cell => cleanCell(cell[1]));
    if (cells.length < 13 || !/^\d+$/.test(cells[0])) continue;
    const rainfallToday = numeric(cells.at(-1)!);
    const latestHour = numeric(cells.at(-2)!);
    const observedAt = sourceTimestamp(cells[4]);
    if (rainfallToday === null || latestHour === null || !observedAt || !cells[2] || !cells[3]) continue;
    rows.push({
      station_key: stationKey('rain', cells[3], cells[2]),
      title: cells[2], district: cells[3], rainfall_today_mm: rainfallToday,
      rainfall_last_hour_mm: latestHour, station_status: 'Data available',
      observed_at: observedAt, source_url: RAIN_SOURCE, is_dummy: false,
    });
  }
  return rows;
}

function parseJkr(payload: Record<string, unknown>) {
  const data = Array.isArray(payload.data) ? payload.data as Record<string, unknown>[] : [];
  return data.filter(row => Number(row.state_id) === 11 && Number(row.is_active) === 1
      && Number(row.is_archive) !== 1 && !row.deleted_at)
    .map(row => {
      const type = (row.disaster_type as Record<string, unknown> | undefined)?.label_en || 'Road hazard';
      const routeStatus = (row.disaster_route_status as Record<string, unknown> | undefined)?.label_en || 'Status unavailable';
      const updatedAt = String(row.updated_at || row.created_at || '');
      const parsedDate = Date.parse(updatedAt);
      return {
        source_record_id: `jkr-${row.id}`,
        title: `${type} - ${row.route_name || 'Unnamed road'}`,
        status: String(routeStatus),
        priority: /completely closed/i.test(String(routeStatus)) ? 'Critical' : 'High',
        location: `${row.district_name || 'Selangor'}, Selangor`,
        description: `JKR report ${row.id}; report date ${row.date || 'unavailable'}; ${type}.`,
        lat: numeric(String(row.latitude ?? '')),
        lng: numeric(String(row.longitude ?? '')),
        source_name: 'JKR Public Disaster Portal',
        source_url: String(row.disaster_url || JKR_SOURCE),
        source_observed_at: Number.isFinite(parsedDate) ? new Date(parsedDate).toISOString() : null,
        is_dummy: false,
      };
    });
}

async function upsertBatches(client: any, table: string, rows: Record<string, unknown>[], onConflict: string) {
  for (let start = 0; start < rows.length; start += 100) {
    const { error } = await client.from(table).upsert(rows.slice(start, start + 100), { onConflict });
    if (error) throw new Error(`${table} upsert failed: ${error.message}`);
  }
}

async function syncJkrRows(client: any, rows: Record<string, unknown>[]) {
  for (const row of rows) {
    const { source_record_id, ...values } = row;
    const { data, error } = await client.from('road_conditions').select('id')
      .eq('source_record_id', source_record_id).maybeSingle();
    if (error) throw new Error(`JKR lookup failed: ${error.message}`);
    const result = data?.id
      ? await client.from('road_conditions').update(values).eq('id', data.id)
      : await client.from('road_conditions').insert({ ...values, source_record_id });
    if (result.error) throw new Error(`JKR upsert failed: ${result.error.message}`);
  }
}

export default {
  fetch: withSupabase({ auth: 'secret' }, async (_request, context) => {
    try {
      const [waterHtml, rainHtml, jkrPayload] = await Promise.all([
        getText(WATER_URL), getText(RAIN_URL), getJson(JKR_URL),
      ]);
      const water = parseWaterLevels(waterHtml);
      const rain = parseRainfall(rainHtml);
      const jkr = parseJkr(jkrPayload);
      if (water.length < 100 || rain.length < 150) {
        throw new Error(`Refusing partial JPS response: ${water.length} river rows, ${rain.length} rain rows.`);
      }
      await upsertBatches(context.supabaseAdmin, 'flood_gauges', water, 'station_key');
      await upsertBatches(context.supabaseAdmin, 'rain_gauges', rain, 'station_key');
      await syncJkrRows(context.supabaseAdmin, jkr);
      return Response.json({ ok: true, synced_at: new Date().toISOString(), river_stations: water.length, rain_stations: rain.length, jkr_reports: jkr.length });
    } catch (error) {
      return Response.json({ ok: false, error: error instanceof Error ? error.message : String(error) }, { status: 502 });
    }
  }),
};
