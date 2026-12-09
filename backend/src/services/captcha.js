/*
 * Verifica o captcha (Cloudflare Turnstile) no servidor. O navegador só entrega o token que o widget gerou;
 * quem decide se vale é este servidor, com a chave secreta TURNSTILE_SECRET.
 * Sem a chave secreta configurada, a criação de conta fica BLOQUEADA (nunca "libera sem captcha").
 */
const URL_VERIFICACAO = process.env.TURNSTILE_VERIFY_URL || 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function verificarCaptcha(token, ip) {
  const secreto = process.env.TURNSTILE_SECRET;
  if (!secreto) throw Object.assign(new Error('O captcha não está configurado no servidor (TURNSTILE_SECRET).'), { status: 503 });
  if (typeof token !== 'string' || token.length < 10 || token.length > 4096) return false;
  try {
    const res = await fetch(URL_VERIFICACAO, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret: secreto, response: token, ...(ip ? { remoteip: ip } : {}) }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return false;
    return (await res.json()).success === true;
  } catch {
    return false;
  }
}
