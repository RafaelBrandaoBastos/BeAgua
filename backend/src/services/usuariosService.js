import { admin, novoAnon, BUCKET_AVATARES } from './supabase.js';
import { cifrar, decifrar } from './cripto.js';
import { verificarCaptcha } from './captcha.js';
import { chaveValida } from './analiseService.js';

/*
 * Contas de usuário. Login e senha ficam no Supabase Auth; o resto (nome de usuário, foto, chave de IA cifrada)
 * fica na tabela public.usuarios. Tudo passa por aqui, com a chave service_role.
 */

const erro = (mensagem, status = 400) => Object.assign(new Error(mensagem), { status });

// ---------- validação ----------

const RE_USUARIO = /^[A-Za-z0-9_.]{3,30}$/;
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validarUsuario(u) {
  if (typeof u !== 'string' || !RE_USUARIO.test(u)) {
    throw erro('O nome de usuário deve ter de 3 a 30 caracteres: letras, números, ponto ou sublinhado.');
  }
  return u;
}

export function validarEmail(e) {
  const v = String(e ?? '').trim().toLowerCase();
  if (v.length > 254 || !RE_EMAIL.test(v)) throw erro('Informe um e-mail válido.');
  return v;
}

export function validarSenha(s) {
  if (typeof s !== 'string' || s.length < 8 || s.length > 72 || !/[A-Za-z]/.test(s) || !/\d/.test(s)) {
    throw erro('A senha deve ter de 8 a 72 caracteres, com pelo menos uma letra e um número.');
  }
  return s;
}

/** Foto enviada como data URL (png, jpeg ou webp, até 500 KB). Confere o tipo declarado e os primeiros bytes do arquivo. */
export function lerFoto(dataUrl) {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(dataUrl ?? ''));
  if (!m) throw erro('A foto deve ser uma imagem PNG, JPEG ou WebP.');
  const buffer = Buffer.from(m[2], 'base64');
  if (buffer.length > 500 * 1024) throw erro('A foto é grande demais (máximo de 500 KB).');
  const assinaturas = {
    'image/png': buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
    'image/jpeg': buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
    'image/webp': buffer.subarray(0, 4).toString('latin1') === 'RIFF' && buffer.subarray(8, 12).toString('latin1') === 'WEBP',
  };
  if (!assinaturas[m[1]]) throw erro('O arquivo não parece ser uma imagem válida.');
  return { buffer, mime: m[1], ext: m[1] === 'image/jpeg' ? 'jpg' : m[1].slice(6) };
}

// ---------- consultas ----------

const usuarios = () => admin().from('usuarios');

async function achar(coluna, valor) {
  const { data, error } = await usuarios().select('id, usuario, email').eq(coluna, valor).maybeSingle();
  if (error) throw erro('Não foi possível consultar o usuário.', 500);
  return data;
}

export async function usuarioDisponivel(usuario) {
  validarUsuario(usuario);
  return !(await achar('usuario', usuario));
}

/** Aceita e-mail ou nome de usuário e devolve o e-mail da conta (ou null se não existir). */
async function emailDe(identificador) {
  const v = String(identificador ?? '').trim();
  if (!v || v.length > 254) return null;
  if (v.includes('@')) return v.toLowerCase();
  if (!RE_USUARIO.test(v)) return null;
  return (await achar('usuario', v))?.email ?? null;
}

const sessaoPublica = (s) => ({
  accessToken: s.access_token,
  refreshToken: s.refresh_token,
  expiraEm: s.expires_at, // segundos desde 1970
});

// ---------- criar conta, entrar, renovar, recuperar senha ----------

export async function criarConta({ usuario, email, senha, foto, captcha }, ip) {
  validarUsuario(usuario);
  const mail = validarEmail(email);
  validarSenha(senha);
  const arquivo = foto ? lerFoto(foto) : null;

  // o captcha vale uma vez; checado antes de gastar qualquer recurso
  if (!(await verificarCaptcha(captcha, ip))) throw erro('Não foi possível confirmar o captcha. Tente de novo.', 400);

  if (await achar('usuario', usuario)) throw erro('Esse nome de usuário já está em uso.', 409);

  const { data, error } = await admin().auth.admin.createUser({
    email: mail,
    password: senha,
    email_confirm: true, // sem e-mail de confirmação: o captcha e o limite de tentativas protegem o cadastro
    user_metadata: { usuario },
  });
  if (error || !data?.user) {
    if (/already|registered|exists/i.test(error?.message ?? '')) throw erro('Já existe uma conta com esse e-mail.', 409);
    throw erro('Não foi possível criar a conta agora. Tente de novo.', 500);
  }
  const id = data.user.id;

  const { error: e2 } = await usuarios().insert({ id, usuario, email: mail });
  if (e2) {
    await admin().auth.admin.deleteUser(id); // desfaz: sem perfil, não fica conta pela metade
    if (e2.code === '23505') throw erro('Esse nome de usuário já está em uso.', 409);
    throw erro('Não foi possível criar a conta agora. Tente de novo.', 500);
  }
  if (arquivo) {
    try {
      await salvarFoto(id, arquivo);
    } catch {
      /* a conta existe; a foto pode ser enviada depois em Configurações */
    }
  }
  return { ok: true };
}

export async function entrar({ identificador, senha }) {
  const falha = erro('Usuário ou senha incorretos.', 401); // a mesma resposta para "não existe" e "senha errada"
  const email = await emailDe(identificador);
  if (!email || typeof senha !== 'string' || !senha || senha.length > 200) throw falha;
  const { data, error } = await novoAnon().auth.signInWithPassword({ email, password: senha });
  if (error || !data?.session) throw falha;
  return sessaoPublica(data.session);
}

export async function renovar(refreshToken) {
  if (typeof refreshToken !== 'string' || refreshToken.length < 8 || refreshToken.length > 500) throw erro('Sessão inválida.', 401);
  const { data, error } = await novoAnon().auth.refreshSession({ refresh_token: refreshToken });
  if (error || !data?.session) throw erro('Sessão expirada. Entre de novo.', 401);
  return sessaoPublica(data.session);
}

/** Pede o código de recuperação. Responde igual exista a conta ou não (não revela quem tem conta). */
export async function esqueciSenha(identificador) {
  const email = await emailDe(identificador);
  if (email) await novoAnon().auth.resetPasswordForEmail(email).catch(() => {});
  return { ok: true };
}

/** Confere o código recebido por e-mail e troca a senha. */
export async function redefinirSenha({ identificador, codigo, novaSenha }) {
  validarSenha(novaSenha);
  const falha = erro('Código inválido ou expirado.', 400);
  const email = await emailDe(identificador);
  if (!email || !/^\d{6,10}$/.test(String(codigo ?? '').trim())) throw falha;
  const { data, error } = await novoAnon().auth.verifyOtp({ email, token: String(codigo).trim(), type: 'recovery' });
  if (error || !data?.user) throw falha;
  const { error: e2 } = await admin().auth.admin.updateUserById(data.user.id, { password: novaSenha });
  if (e2) throw erro('Não foi possível trocar a senha agora. Tente de novo.', 500);
  return { ok: true };
}

/** Valida o token de acesso e devolve { id, email }. */
const cacheTokens = new Map(); // token -> { usuario, expira }
export async function usuarioDoToken(token) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 4096) return null;
  const c = cacheTokens.get(token);
  if (c && c.expira > Date.now()) return c.usuario;
  const { data, error } = await admin().auth.getUser(token);
  if (error || !data?.user) return null;
  const usuario = { id: data.user.id, email: data.user.email };
  cacheTokens.set(token, { usuario, expira: Date.now() + 30_000 });
  if (cacheTokens.size > 500) cacheTokens.delete(cacheTokens.keys().next().value);
  return usuario;
}
export const _limparCacheTokens = () => cacheTokens.clear();

// ---------- a conta do usuário logado ----------

export async function obterConta(id) {
  const { data, error } = await usuarios()
    .select('usuario, email, avatar_url, chave_ia_final, chave_ia_cifrada')
    .eq('id', id)
    .maybeSingle();
  if (error) throw erro('Não foi possível carregar a conta.', 500);
  if (!data) throw erro('Conta não encontrada.', 404);
  return {
    usuario: data.usuario,
    email: data.email,
    avatarUrl: data.avatar_url,
    temChave: Boolean(data.chave_ia_cifrada),
    chaveFinal: data.chave_ia_final ?? null,
  };
}

export async function mudarUsuario(id, usuario) {
  validarUsuario(usuario);
  const outro = await achar('usuario', usuario);
  if (outro && outro.id !== id) throw erro('Esse nome de usuário já está em uso.', 409);
  const { error } = await usuarios().update({ usuario }).eq('id', id);
  if (error) throw erro(error.code === '23505' ? 'Esse nome de usuário já está em uso.' : 'Não foi possível salvar.', error.code === '23505' ? 409 : 500);
  return obterConta(id);
}

async function apagarFotosAntigas(id, manter) {
  const { data } = await admin().storage.from(BUCKET_AVATARES).list(id);
  const velhos = (data ?? []).map((f) => `${id}/${f.name}`).filter((p) => p !== manter);
  if (velhos.length) await admin().storage.from(BUCKET_AVATARES).remove(velhos);
}

export async function salvarFoto(id, arquivo) {
  const caminho = `${id}/avatar-${Date.now()}.${arquivo.ext}`; // nome novo a cada troca: o navegador não mostra a foto antiga em cache
  const { error } = await admin().storage.from(BUCKET_AVATARES).upload(caminho, arquivo.buffer, { contentType: arquivo.mime, upsert: false });
  if (error) throw erro('Não foi possível enviar a foto.', 500);
  const { data } = admin().storage.from(BUCKET_AVATARES).getPublicUrl(caminho);
  const { error: e2 } = await usuarios().update({ avatar_url: data.publicUrl }).eq('id', id);
  if (e2) throw erro('Não foi possível salvar a foto.', 500);
  await apagarFotosAntigas(id, caminho).catch(() => {});
}

export async function trocarFoto(id, dataUrl) {
  await salvarFoto(id, lerFoto(dataUrl));
  return obterConta(id);
}

export async function removerFoto(id) {
  await apagarFotosAntigas(id, null).catch(() => {});
  await usuarios().update({ avatar_url: null }).eq('id', id);
  return obterConta(id);
}

export async function trocarSenha(id, email, { senhaAtual, novaSenha }) {
  validarSenha(novaSenha);
  const { data, error } = await novoAnon().auth.signInWithPassword({ email, password: String(senhaAtual ?? '') });
  if (error || !data?.session) throw erro('A senha atual está incorreta.', 400);
  const { error: e2 } = await admin().auth.admin.updateUserById(id, { password: novaSenha });
  if (e2) throw erro('Não foi possível trocar a senha agora.', 500);
  return { ok: true };
}

// ---------- chave de IA do usuário (cifrada na tabela) ----------

export async function salvarChaveIA(id, chave) {
  if (!chaveValida(chave)) throw erro('A chave parece inválida: sem espaços e com pelo menos 8 caracteres.');
  const { error } = await usuarios()
    .update({ chave_ia_cifrada: cifrar(chave, id), chave_ia_final: chave.slice(-4), chave_ia_atualizada_em: new Date().toISOString() })
    .eq('id', id);
  if (error) throw erro('Não foi possível salvar a chave.', 500);
  return obterConta(id);
}

export async function removerChaveIA(id) {
  const { error } = await usuarios().update({ chave_ia_cifrada: null, chave_ia_final: null, chave_ia_atualizada_em: null }).eq('id', id);
  if (error) throw erro('Não foi possível remover a chave.', 500);
  return obterConta(id);
}

/** A chave em texto puro, só para repassar ao provedor de IA nesta requisição. Nunca é devolvida ao navegador nem registrada. */
export async function lerChaveIA(id) {
  const { data, error } = await usuarios().select('chave_ia_cifrada').eq('id', id).maybeSingle();
  if (error || !data?.chave_ia_cifrada) return null;
  try {
    return decifrar(data.chave_ia_cifrada, id);
  } catch {
    return null; // cifra de outra CHAVE_CRIPTO ou dado corrompido: trata como "sem chave"
  }
}
