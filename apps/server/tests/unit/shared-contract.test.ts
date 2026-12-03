import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const serverShared = path.resolve(import.meta.dirname, '../../src/shared');
const webShared = path.resolve(import.meta.dirname, '../../../web/src/shared');

function normalise(source: string): string {
  return source.replace(/\r/g, '').replace(/(from '\.\/[a-z.-]+?)\.js'/g, "$1'");
}

describe('shared contract copies', () => {
  const serverFiles = readdirSync(serverShared).filter((file) => file.endsWith('.ts')).sort();
  const webFiles = readdirSync(webShared).filter((file) => file.endsWith('.ts')).sort();

  it('contain the same files in both apps', () => {
    expect(webFiles).toEqual(serverFiles);
  });

  it.each(serverFiles)('%s is identical in both apps (apart from .js import suffixes)', (file) => {
    const server = normalise(readFileSync(path.join(serverShared, file), 'utf8'));
    const web = normalise(readFileSync(path.join(webShared, file), 'utf8'));
    expect(web).toBe(server);
  });
});
