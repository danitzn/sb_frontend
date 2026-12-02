/**
 * Configuración del backend (Django). Se lee solo en el servidor
 * (next.config.ts y proxy.ts), nunca se expone al navegador.
 */
const DEFAULT_API_BASE_URL = 'http://localhost:8000';
const HEALTH_PATH = '/api/productos/';
const HEALTH_TIMEOUT_MS = 10_000;

type Env = Record<string, string | undefined>;

export function getBackendUrl(env: Env = process.env): string {
  return (env.API_BASE_URL ?? DEFAULT_API_BASE_URL).replace(/\/+$/, '');
}

/**
 * Secreto de "Protection Bypass for Automation" de Vercel.
 * Permite que este servidor llame al backend protegido con Vercel Authentication.
 * Sin prefijo NEXT_PUBLIC_: nunca llega al navegador.
 */
export function getBackendBypassSecret(env: Env = process.env): string | undefined {
  return env.VERCEL_PROTECTION_BYPASS?.trim() || undefined;
}

/**
 * Revisa la configuración del backend sin hacer peticiones.
 * Devuelve una lista de problemas (vacía si todo está bien).
 */
export function getBackendConfigIssues(env: Env = process.env): string[] {
  const issues: string[] = [];
  const onVercel = Boolean(env.VERCEL);
  const rawUrl = env.API_BASE_URL?.trim();

  if (!rawUrl) {
    if (onVercel) {
      issues.push(`API_BASE_URL no está definida; se usaría ${DEFAULT_API_BASE_URL}, que no existe en Vercel.`);
    }
    return issues;
  }

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    issues.push(`API_BASE_URL no es una URL válida: "${rawUrl}".`);
    return issues;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    issues.push(`API_BASE_URL debe empezar con http:// o https:// (tiene "${url.protocol}").`);
  }
  if (onVercel && ['localhost', '127.0.0.1'].includes(url.hostname)) {
    issues.push('API_BASE_URL apunta a localhost, que no existe en Vercel.');
  }
  if (url.hostname.endsWith('.trycloudflare.com')) {
    issues.push('API_BASE_URL usa un túnel rápido de Cloudflare: su URL cambia en cada reinicio.');
  }
  if (url.hostname.endsWith('.vercel.app') && !getBackendBypassSecret(env)) {
    issues.push('El backend está en Vercel pero VERCEL_PROTECTION_BYPASS no está definida; si tiene Deployment Protection, responderá 401.');
  }

  return issues;
}

export type BackendDiagnosis =
  | 'ok'
  | 'falta_variable'
  | 'dns_no_encontrado'
  | 'bypass_rechazado'
  | 'timeout'
  | 'error_backend'
  | 'error_red';

export interface BackendHealth {
  diagnosis: BackendDiagnosis;
  apiBaseUrlConfigured: boolean;
  bypassConfigured: boolean;
  backendStatus: number | null;
  issues: string[];
}

function errorCode(error: unknown): string | undefined {
  const cause = (error as { cause?: { code?: string } })?.cause;
  return cause?.code ?? (error as { code?: string })?.code;
}

/**
 * Llama al backend desde el servidor, con el secreto de bypass si existe,
 * y explica el resultado. Nunca incluye el secreto en la respuesta.
 */
export async function checkBackendHealth(
  env: Env = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<BackendHealth> {
  const issues = getBackendConfigIssues(env);
  const bypass = getBackendBypassSecret(env);
  const base: Omit<BackendHealth, 'diagnosis' | 'backendStatus'> = {
    apiBaseUrlConfigured: Boolean(env.API_BASE_URL?.trim()),
    bypassConfigured: Boolean(bypass),
    issues,
  };

  if (env.VERCEL && !base.apiBaseUrlConfigured) {
    return { ...base, diagnosis: 'falta_variable', backendStatus: null };
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (bypass) headers['x-vercel-protection-bypass'] = bypass;

  let response: Response;
  try {
    response = await fetchImpl(`${getBackendUrl(env)}${HEALTH_PATH}`, {
      headers,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
  } catch (error) {
    const name = (error as { name?: string })?.name;
    if (name === 'TimeoutError' || name === 'AbortError') {
      return { ...base, diagnosis: 'timeout', backendStatus: null };
    }
    const code = errorCode(error);
    const diagnosis = code === 'ENOTFOUND' || code === 'EAI_AGAIN' ? 'dns_no_encontrado' : 'error_red';
    return { ...base, diagnosis, backendStatus: null };
  }

  const status = response.status;
  const location = response.headers.get('location') ?? '';
  const protectedByVercel =
    status === 401 || status === 403 || (status >= 300 && status < 400 && location.includes('vercel.com/sso-api'));

  let diagnosis: BackendDiagnosis;
  if (protectedByVercel) diagnosis = 'bypass_rechazado';
  else if (response.ok) diagnosis = 'ok';
  else diagnosis = 'error_backend';

  return { ...base, diagnosis, backendStatus: status };
}
