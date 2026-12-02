/**
 * Se ejecuta una vez al iniciar el servidor de Next.js: avisa en los logs
 * (Vercel → Logs) si la configuración del backend tiene problemas.
 * No detiene la app, para no tumbar el deploy por una advertencia.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  const { getBackendConfigIssues } = await import('./lib/backend');
  const issues = getBackendConfigIssues();
  if (issues.length === 0) return;

  console.error(
    `[backend] Configuración con problemas:\n${issues.map(i => `  - ${i}`).join('\n')}\n` +
      'Revisa /api/health para probar la conexión.',
  );
}
