// Where things live. Raw downloads stay outside the repo (D41).
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const sourcesDir = path.resolve(process.env.TIBYAN_SOURCES ?? path.join(repoRoot, '..', 'sources'));
export const contentDir = path.join(repoRoot, 'content');
/** Working files that are not the product (drafts, checker verdicts, rejected attempts): outside the repo. */
export const workDir = path.resolve(process.env.TIBYAN_WORK ?? path.join(repoRoot, '..', 'work'));
