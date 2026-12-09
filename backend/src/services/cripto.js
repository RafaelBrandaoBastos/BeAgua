import crypto from 'node:crypto';

/*
 * Cifra a chave de IA do usuário antes de ir para o banco (AES-256-GCM).
 * A chave de cifra (CHAVE_CRIPTO, 32 bytes em base64) fica só no ambiente do servidor, nunca no banco nem no navegador.
 * O id do usuário entra como "dado associado": um texto cifrado copiado para outra linha não decifra.
 * Formato guardado: v1.<iv>.<tag>.<texto cifrado>, tudo em base64.
 */

function chaveMestra() {
  const k = Buffer.from(process.env.CHAVE_CRIPTO ?? '', 'base64');
  if (k.length !== 32) {
    throw Object.assign(new Error('Servidor sem CHAVE_CRIPTO válida (32 bytes em base64).'), { status: 503 });
  }
  return k;
}

export function cifrar(texto, usuarioId) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', chaveMestra(), iv);
  c.setAAD(Buffer.from(String(usuarioId)));
  const cifrado = Buffer.concat([c.update(String(texto), 'utf8'), c.final()]);
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), cifrado.toString('base64')].join('.');
}

export function decifrar(valor, usuarioId) {
  const [versao, iv, tag, cifrado] = String(valor ?? '').split('.');
  if (versao !== 'v1' || !iv || !tag || !cifrado) throw new Error('Formato de chave cifrada desconhecido.');
  const d = crypto.createDecipheriv('aes-256-gcm', chaveMestra(), Buffer.from(iv, 'base64'));
  d.setAAD(Buffer.from(String(usuarioId)));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(cifrado, 'base64')), d.final()]).toString('utf8');
}
