import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { ResolvedConfig } from 'vite';
import { productionApiGuard, unsafeApiBase } from '../../app/lib/apiBaseGuard';

const root = resolve(__dirname, '../..');

describe('unsafeApiBase', () => {
  it('accepts no value (the engine default) and public https API hosts', () => {
    for (const ok of [undefined, null, '', '  ', 'https://api.salla.dev/store/v1', 'https://beta-api.salla.dev/store/v1']) {
      expect(unsafeApiBase(ok)).toBeNull();
    }
  });

  it('refuses a local demo-data mock, on this machine or on the LAN', () => {
    for (const local of [
      'http://localhost:5199/store/v1',
      'https://localhost/store/v1',
      'http://127.0.0.1:5199/store/v1',
      'http://10.0.0.5:5199/store/v1',
      'https://10.0.0.5/store/v1',
      'https://192.168.1.20/store/v1',
      'https://172.20.0.1/store/v1',
      'https://169.254.1.1/store/v1',
      'https://[::1]/store/v1',
      'https://[fd12:3456::1]/store/v1',
      'https://mock.local/store/v1',
      'https://api.localhost/store/v1',
      'https://0.0.0.0/store/v1',
    ]) {
      expect(unsafeApiBase(local), local).toMatch(/local or private-network/);
    }
  });

  it('refuses plain http and values that are not URLs', () => {
    expect(unsafeApiBase('http://api.salla.dev/store/v1')).toMatch(/https/);
    expect(unsafeApiBase('api.salla.dev/store/v1')).toMatch(/not a valid URL/);
  });
});

describe('productionApiGuard (the plugin vite.config.ts registers)', () => {
  afterEach(() => vi.unstubAllEnvs());

  const run = (env: Record<string, string>) => {
    const plugin = productionApiGuard();
    const hook = plugin.configResolved as (config: ResolvedConfig) => void;
    return () => hook.call({} as never, { env } as unknown as ResolvedConfig);
  };

  it('only runs on `vite build`, never on `vite dev`', () => {
    expect(productionApiGuard().apply).toBe('build');
  });

  it('stops a build pointed at the local mock, from an env file or the shell', () => {
    expect(run({ VITE_API_URL: 'http://10.0.0.5:5199/store/v1' })).toThrow(/production-api-guard/);
    vi.stubEnv('VITE_API_URL', 'http://localhost:5199/store/v1');
    expect(run({})).toThrow(/production-api-guard/);
  });

  it('lets a normal production build through', () => {
    vi.stubEnv('VITE_API_URL', '');
    expect(run({})).not.toThrow();
    expect(run({ VITE_API_URL: 'https://api.salla.dev/store/v1' })).not.toThrow();
  });

  it('is registered in vite.config.ts', () => {
    const config = readFileSync(join(root, 'vite.config.ts'), 'utf8');
    expect(config).toMatch(/import \{ productionApiGuard \} from '\.\/app\/lib\/apiBaseGuard'/);
    expect(config).toMatch(/^\s*productionApiGuard\(\),/m);
  });
});

describe('the theme has no path to the local demo data', () => {
  /** Every file the theme ships from: its source, locales, public files and Salla manifest. */
  function shipped(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      return statSync(full).isDirectory() ? shipped(full) : [full];
    });
  }

  it('no source, locale, public file or manifest mentions the mock, its data or its port', () => {
    const files = [
      ...shipped(join(root, 'app')),
      ...shipped(join(root, 'locales')),
      ...shipped(join(root, 'public')),
      join(root, 'twilight.json'),
      join(root, 'package.json'),
    ].filter((f) => /\.(tsx?|jsx?|s?css|json|html|svg|txt)$/.test(f));
    const offenders = files.filter((f) => /alomda-dev-mock|demo-data\.json|:5199\b|demo-images\//.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('only the guard reads VITE_API_URL in the theme source', () => {
    const readers = shipped(join(root, 'app'))
      .filter((f) => /\.(tsx?|jsx?)$/.test(f))
      .filter((f) => readFileSync(f, 'utf8').includes('VITE_API_URL'))
      .map((f) => f.slice(root.length + 1).replace(/\\/g, '/'));
    expect(readers).toEqual(['app/lib/apiBaseGuard.ts']);
  });
});
