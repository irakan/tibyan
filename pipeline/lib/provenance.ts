// Every download records where it came from, when, and its SHA-256 (D42).
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

export type Provenance = {
  file: string;
  url: string;
  fetchedAt: string;
  sha256: string;
  bytes: number;
  note?: string;
};

export function sha256(buf: Uint8Array): string {
  return createHash('sha256').update(buf).digest('hex');
}

export async function recordProvenance(dir: string, entry: Provenance): Promise<void> {
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, 'provenance.json');
  let all: Provenance[] = [];
  try {
    all = JSON.parse(await readFile(file, 'utf8')) as Provenance[];
  } catch {
    all = [];
  }
  all = all.filter((p) => p.file !== entry.file);
  all.push(entry);
  all.sort((a, b) => a.file.localeCompare(b.file));
  await writeFile(file, JSON.stringify(all, null, 2) + '\n');
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
