import { CatRecord, CreateCatPayload } from '../shared/types';

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export async function fetchCats(): Promise<CatRecord[]> {
  const res = await fetch('/api/cats');
  const data = await parseJson<{ cats: CatRecord[] }>(res);
  return data.cats;
}

export async function createCat(payload: CreateCatPayload): Promise<CatRecord> {
  const res = await fetch('/api/cats', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ cat: CatRecord }>(res);
  return data.cat;
}

export async function lockCatName(id: string, name: string): Promise<CatRecord> {
  const res = await fetch(`/api/cats/${encodeURIComponent(id)}/name`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  const data = await parseJson<{ cat: CatRecord }>(res);
  return data.cat;
}

export async function updateCatLocation(
  id: string,
  spottedLocation: string
): Promise<CatRecord> {
  const res = await fetch(`/api/cats/${encodeURIComponent(id)}/location`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ spottedLocation }),
  });
  const data = await parseJson<{ cat: CatRecord }>(res);
  return data.cat;
}

export async function updateCatPosition(id: string, x: number, y: number): Promise<CatRecord> {
  const res = await fetch(`/api/cats/${encodeURIComponent(id)}/position`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ x, y }),
  });
  const data = await parseJson<{ cat: CatRecord }>(res);
  return data.cat;
}

export async function removeCat(id: string): Promise<void> {
  const res = await fetch(`/api/cats/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await parseJson<{ removed: CatRecord }>(res);
}
