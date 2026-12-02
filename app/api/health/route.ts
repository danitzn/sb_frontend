import { checkBackendHealth } from '@/lib/backend';

/**
 * GET /api/health: comprueba desde el servidor que el frontend llega al
 * backend (incluido el secreto de bypass de Vercel). No expone el secreto.
 */
export async function GET() {
  const health = await checkBackendHealth();
  return Response.json(health, {
    status: health.diagnosis === 'ok' ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  });
}
