import type { DatabaseSchema } from './db.ts';

function getAppsScriptConfig(): { url: string; token: string } {
  const url = (process.env.APPS_SCRIPT_URL || '').trim();
  const token = (process.env.APPS_SCRIPT_TOKEN || '').trim();
  return { url, token };
}

export function isAppsScriptConfigured(): boolean {
  const { url } = getAppsScriptConfig();
  return /^https:\/\/script\.(google|googleusercontent)\.com\/.+/.test(url);
}

export async function loadFromAppsScript(): Promise<DatabaseSchema | null> {
  if (!isAppsScriptConfigured()) return null;
  const { url, token } = getAppsScriptConfig();

  try {
    const target = new URL(url);
    target.searchParams.set('action', 'loadAll');
    if (token) {
      target.searchParams.set('token', token);
    }

    const res = await fetch(target.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      console.warn(`Apps Script load returned status ${res.status}`);
      return null;
    }

    const data = (await res.json()) as Partial<DatabaseSchema> & { ok?: boolean };
    if (!data || data.ok === false) return null;

    if (
      Array.isArray(data.users) &&
      Array.isArray(data.listings) &&
      Array.isArray(data.records)
    ) {
      return {
        users: data.users,
        listings: data.listings,
        inquiries: Array.isArray(data.inquiries) ? data.inquiries : [],
        records: data.records,
      };
    }
    return null;
  } catch (err) {
    console.warn('Unable to load initial data from Apps Script:', err);
    return null;
  }
}

export async function syncToAppsScript(db: DatabaseSchema): Promise<void> {
  if (!isAppsScriptConfigured()) return;
  const { url, token } = getAppsScriptConfig();

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'syncAll',
        ...(token ? { token } : {}),
        payload: db,
      }),
      redirect: 'follow',
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      console.warn(`Apps Script sync returned status ${res.status}`);
    }
  } catch (err) {
    console.warn('Unable to sync changes to Apps Script:', err);
  }
}
