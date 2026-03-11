// AUTOMATICALLY GENERATED SERVICE
import { APP_IDS, LOOKUP_OPTIONS, FIELD_TYPES } from '@/types/app';
import type { Kategorien, Aufgaben, SchnelleAufgabenerfassung } from '@/types/app';

// Base Configuration
const API_BASE_URL = 'https://my.living-apps.de/rest';

// --- HELPER FUNCTIONS ---
export function extractRecordId(url: unknown): string | null {
  if (!url) return null;
  if (typeof url !== 'string') return null;
  const match = url.match(/([a-f0-9]{24})$/i);
  return match ? match[1] : null;
}

export function createRecordUrl(appId: string, recordId: string): string {
  return `https://my.living-apps.de/rest/apps/${appId}/records/${recordId}`;
}

async function callApi(method: string, endpoint: string, data?: any) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',  // Nutze Session Cookies für Auth
    body: data ? JSON.stringify(data) : undefined
  });
  if (!response.ok) throw new Error(await response.text());
  // DELETE returns often empty body or simple status
  if (method === 'DELETE') return true;
  return response.json();
}

/** Upload a file to LivingApps. Returns the file URL for use in record fields. */
export async function uploadFile(file: File | Blob, filename?: string): Promise<string> {
  const formData = new FormData();
  formData.append('file', file, filename ?? (file instanceof File ? file.name : 'upload'));
  const res = await fetch(`${API_BASE_URL}/files`, {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });
  if (!res.ok) throw new Error(`File upload failed: ${res.status}`);
  const data = await res.json();
  return data.url;
}

function enrichLookupFields<T extends { fields: Record<string, unknown> }>(
  records: T[], entityKey: string
): T[] {
  const opts = LOOKUP_OPTIONS[entityKey];
  if (!opts) return records;
  return records.map(r => {
    const fields = { ...r.fields };
    for (const [fieldKey, options] of Object.entries(opts)) {
      const val = fields[fieldKey];
      if (typeof val === 'string') {
        const m = options.find(o => o.key === val);
        fields[fieldKey] = m ?? { key: val, label: val };
      } else if (Array.isArray(val)) {
        fields[fieldKey] = val.map(v => {
          if (typeof v === 'string') {
            const m = options.find(o => o.key === v);
            return m ?? { key: v, label: v };
          }
          return v;
        });
      }
    }
    return { ...r, fields } as T;
  });
}

/** Normalize fields for API writes: strip lookup objects to keys, fix date formats. */
export function cleanFieldsForApi(
  fields: Record<string, unknown>,
  entityKey: string
): Record<string, unknown> {
  const clean: Record<string, unknown> = { ...fields };
  for (const [k, v] of Object.entries(clean)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && 'key' in v) clean[k] = (v as any).key;
    if (Array.isArray(v)) clean[k] = v.map((item: any) => item && typeof item === 'object' && 'key' in item ? item.key : item);
  }
  const types = FIELD_TYPES[entityKey];
  if (types) {
    for (const [k, ft] of Object.entries(types)) {
      const val = clean[k];
      if (typeof val !== 'string' || !val) continue;
      if (ft === 'date/datetimeminute') clean[k] = val.slice(0, 16);
      else if (ft === 'date/date') clean[k] = val.slice(0, 10);
    }
  }
  return clean;
}

let _cachedUserProfile: Record<string, unknown> | null = null;

export async function getUserProfile(): Promise<Record<string, unknown>> {
  if (_cachedUserProfile) return _cachedUserProfile;
  const raw = await callApi('GET', '/user');
  const skip = new Set(['id', 'image', 'lang', 'gender', 'title', 'fax', 'menus', 'initials']);
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v != null && !skip.has(k)) data[k] = v;
  }
  _cachedUserProfile = data;
  return data;
}

export class LivingAppsService {
  // --- KATEGORIEN ---
  static async getKategorien(): Promise<Kategorien[]> {
    const data = await callApi('GET', `/apps/${APP_IDS.KATEGORIEN}/records`);
    const records = Object.entries(data).map(([id, rec]: [string, any]) => ({
      record_id: id, ...rec
    })) as Kategorien[];
    return enrichLookupFields(records, 'kategorien');
  }
  static async getKategorienEntry(id: string): Promise<Kategorien | undefined> {
    const data = await callApi('GET', `/apps/${APP_IDS.KATEGORIEN}/records/${id}`);
    const record = { record_id: data.id, ...data } as Kategorien;
    return enrichLookupFields([record], 'kategorien')[0];
  }
  static async createKategorienEntry(fields: Kategorien['fields']) {
    return callApi('POST', `/apps/${APP_IDS.KATEGORIEN}/records`, { fields });
  }
  static async updateKategorienEntry(id: string, fields: Partial<Kategorien['fields']>) {
    return callApi('PATCH', `/apps/${APP_IDS.KATEGORIEN}/records/${id}`, { fields });
  }
  static async deleteKategorienEntry(id: string) {
    return callApi('DELETE', `/apps/${APP_IDS.KATEGORIEN}/records/${id}`);
  }

  // --- AUFGABEN ---
  static async getAufgaben(): Promise<Aufgaben[]> {
    const data = await callApi('GET', `/apps/${APP_IDS.AUFGABEN}/records`);
    const records = Object.entries(data).map(([id, rec]: [string, any]) => ({
      record_id: id, ...rec
    })) as Aufgaben[];
    return enrichLookupFields(records, 'aufgaben');
  }
  static async getAufgabenEntry(id: string): Promise<Aufgaben | undefined> {
    const data = await callApi('GET', `/apps/${APP_IDS.AUFGABEN}/records/${id}`);
    const record = { record_id: data.id, ...data } as Aufgaben;
    return enrichLookupFields([record], 'aufgaben')[0];
  }
  static async createAufgabenEntry(fields: Aufgaben['fields']) {
    return callApi('POST', `/apps/${APP_IDS.AUFGABEN}/records`, { fields });
  }
  static async updateAufgabenEntry(id: string, fields: Partial<Aufgaben['fields']>) {
    return callApi('PATCH', `/apps/${APP_IDS.AUFGABEN}/records/${id}`, { fields });
  }
  static async deleteAufgabenEntry(id: string) {
    return callApi('DELETE', `/apps/${APP_IDS.AUFGABEN}/records/${id}`);
  }

  // --- SCHNELLE_AUFGABENERFASSUNG ---
  static async getSchnelleAufgabenerfassung(): Promise<SchnelleAufgabenerfassung[]> {
    const data = await callApi('GET', `/apps/${APP_IDS.SCHNELLE_AUFGABENERFASSUNG}/records`);
    const records = Object.entries(data).map(([id, rec]: [string, any]) => ({
      record_id: id, ...rec
    })) as SchnelleAufgabenerfassung[];
    return enrichLookupFields(records, 'schnelle_aufgabenerfassung');
  }
  static async getSchnelleAufgabenerfassungEntry(id: string): Promise<SchnelleAufgabenerfassung | undefined> {
    const data = await callApi('GET', `/apps/${APP_IDS.SCHNELLE_AUFGABENERFASSUNG}/records/${id}`);
    const record = { record_id: data.id, ...data } as SchnelleAufgabenerfassung;
    return enrichLookupFields([record], 'schnelle_aufgabenerfassung')[0];
  }
  static async createSchnelleAufgabenerfassungEntry(fields: SchnelleAufgabenerfassung['fields']) {
    return callApi('POST', `/apps/${APP_IDS.SCHNELLE_AUFGABENERFASSUNG}/records`, { fields });
  }
  static async updateSchnelleAufgabenerfassungEntry(id: string, fields: Partial<SchnelleAufgabenerfassung['fields']>) {
    return callApi('PATCH', `/apps/${APP_IDS.SCHNELLE_AUFGABENERFASSUNG}/records/${id}`, { fields });
  }
  static async deleteSchnelleAufgabenerfassungEntry(id: string) {
    return callApi('DELETE', `/apps/${APP_IDS.SCHNELLE_AUFGABENERFASSUNG}/records/${id}`);
  }

}