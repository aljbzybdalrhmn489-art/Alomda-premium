import type { Plugin } from 'vite';

/**
 * Build-time guard for the store API base (`VITE_API_URL`).
 *
 * The engine calls the Salla store API at `VITE_API_URL` when it is set, else
 * at `https://api.salla.dev/store/v1`, and a build bakes the value in. A local
 * preview may point it at a developer's own machine (a demo-data mock on
 * localhost or the LAN): such a value must never reach a production build,
 * where every visitor's browser would call it. `vite.config.ts` runs this
 * check on `vite build` and stops the build when it reports a problem.
 *
 * Allowed: no value (the engine default) or any public `https://` address,
 * so Salla's own API hosts keep working. Refused: anything not `https://`,
 * and loopback, private-network, link-local or `.local` / `.localhost` hosts.
 *
 * @returns Why the value is unsafe for production, or `null` when it is fine.
 */
export function unsafeApiBase(value: string | undefined | null): string | null {
  const raw = (value ?? '').trim();
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return `VITE_API_URL is not a valid URL ("${raw}").`;
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const local =
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === '0.0.0.0' ||
    host === '::' ||
    host === '::1' ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^(fc|fd)[0-9a-f]{2}:/.test(host) ||
    /^fe80:/.test(host) ||
    /^::ffff:/.test(host);
  if (local) {
    return `VITE_API_URL points at a local or private-network host ("${raw}"): local preview data must not reach a production build.`;
  }

  if (url.protocol !== 'https:') {
    return `VITE_API_URL must use https:// in a production build ("${raw}").`;
  }

  return null;
}

/**
 * The Vite plugin `vite.config.ts` registers: on `vite build` only, it fails the
 * build when {@link unsafeApiBase} rejects `VITE_API_URL` (from the env files
 * Vite loaded or the shell). `vite dev` is untouched, so a local preview may
 * still use a local API base.
 */
export function productionApiGuard(): Plugin {
  return {
    name: 'alomda:production-api-guard',
    apply: 'build',
    configResolved(config) {
      const shell = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
      const problem = unsafeApiBase(config.env.VITE_API_URL ?? shell?.VITE_API_URL);
      if (problem) throw new Error(`[alomda:production-api-guard] ${problem}`);
    },
  };
}
