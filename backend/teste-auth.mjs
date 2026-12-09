// Teste local do sistema de contas com um Supabase falso (não toca em rede). Rodar: node teste-auth.mjs
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

process.env.CHAVE_CRIPTO = crypto.randomBytes(32).toString('base64');
process.env.TURNSTILE_SECRET = 'x';

const { _injetar } = await import('./src/services/supabase.js');
const S = await import('./src/services/usuariosService.js');
const { cifrar, decifrar } = await import('./src/services/cripto.js');
const { autenticar } = await import('./src/middleware/autenticar.js');
const { limitar, _zerar } = await import('./src/services/limite.js');

// ---- banco falso ----
const db = { auth: new Map(), usuarios: new Map(), storage: new Map() };
let seq = 0;
const tabela = () => {
  let filtro = null, op = 'select', dados = null;
  const q = {
    select: () => q,
    eq: (c, v) => ((filtro = [c, v]), q),
    insert: (d) => { op = 'insert'; dados = d; return q; },
    update: (d) => { op = 'update'; dados = d; return q; },
    maybeSingle: async () => ({ data: [...db.usuarios.values()].find((u) => String(u[filtro[0]]).toLowerCase() === String(filtro[1]).toLowerCase()) ?? null, error: null }),
    then: (ok) => {
      if (op === 'insert') {
        if ([...db.usuarios.values()].some((u) => u.usuario.toLowerCase() === dados.usuario.toLowerCase())) return ok({ error: { code: '23505' } });
        db.usuarios.set(dados.id, { avatar_url: null, chave_ia_cifrada: null, chave_ia_final: null, ...dados });
      } else if (op === 'update') {
        const u = [...db.usuarios.values()].find((x) => x[filtro[0]] === filtro[1]);
        Object.assign(u, dados);
      }
      return ok({ error: null });
    },
  };
  return q;
};
const admin = {
  from: () => tabela(),
  auth: {
    getUser: async (t) => (db.auth.has(t) ? { data: { user: db.auth.get(t) }, error: null } : { data: {}, error: {} }),
    admin: {
      createUser: async ({ email, password }) => {
        if ([...db.auth.values()].some((u) => u.email === email && u.id)) return { error: { message: 'already registered' } };
        const user = { id: `u${++seq}`, email, password };
        db.auth.set(`tok-${'a'.repeat(24)}${user.id}`, user);
        return { data: { user }, error: null };
      },
      deleteUser: async (id) => { for (const [k, u] of db.auth) if (u.id === id) db.auth.delete(k); return {}; },
      updateUserById: async (id, a) => { for (const u of db.auth.values()) if (u.id === id) u.password = a.password; return {}; },
    },
  },
  storage: { from: () => ({ list: async () => ({ data: [] }), remove: async () => ({}), upload: async () => ({ error: null }), getPublicUrl: (p) => ({ data: { publicUrl: `https://x/${p}` } }) }) },
};
const anon = () => ({
  auth: {
    signInWithPassword: async ({ email, password }) => {
      for (const [k, u] of db.auth) if (u.email === email && u.password === password) return { data: { session: { access_token: k, refresh_token: 'r'.repeat(12), expires_at: 1 } }, error: null };
      return { data: {}, error: { message: 'bad' } };
    },
    refreshSession: async () => ({ data: {}, error: {} }),
    resetPasswordForEmail: async () => ({}),
    verifyOtp: async ({ email, token }) => (token === '123456' ? { data: { user: [...db.auth.values()].find((u) => u.email === email) }, error: null } : { data: {}, error: {} }),
  },
});
_injetar({ admin, anon });
globalThis.fetch = async () => ({ ok: true, json: async () => ({ success: true }) });

const rejeita = async (p, status, re) => {
  await assert.rejects(p, (e) => { assert.equal(e.status, status, e.message); if (re) assert.match(e.message, re); return true; });
};

// cripto
const k = cifrar('AIzaSyEXAMPLE-segredo', 'u1');
assert.ok(k.startsWith('v1.') && !k.includes('segredo'));
assert.equal(decifrar(k, 'u1'), 'AIzaSyEXAMPLE-segredo');
assert.throws(() => decifrar(k, 'u2')); // amarrada ao usuário
assert.throws(() => decifrar(k.slice(0, -2) + 'AA', 'u1')); // adulterada

// validações
S.validarUsuario('rafa_01');
for (const ruim of ['ab', 'a b c', 'a@b.com', 'x'.repeat(31), '']) assert.throws(() => S.validarUsuario(ruim));
for (const ruim of ['curta1', 'semnumeroaqui', '12345678', 'x'.repeat(73) + '1']) assert.throws(() => S.validarSenha(ruim));
S.validarSenha('senha1234');
assert.throws(() => S.validarEmail('nao-e-email'));
assert.throws(() => S.lerFoto('data:image/png;base64,AAAA')); // bytes não são PNG
assert.throws(() => S.lerFoto('data:text/html;base64,PGI+')); // tipo errado
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(50)]).toString('base64');
assert.equal(S.lerFoto(`data:image/png;base64,${png}`).ext, 'png');

// captcha negado
globalThis.fetch = async () => ({ ok: true, json: async () => ({ success: false }) });
await rejeita(S.criarConta({ usuario: 'rafa', email: 'a@b.co', senha: 'senha1234', captcha: 'token-ruim-123456' }, '1.1.1.1'), 400, /captcha/i);
globalThis.fetch = async () => ({ ok: true, json: async () => ({ success: true }) });

// criar conta, duplicados
await S.criarConta({ usuario: 'Rafa', email: 'Rafa@Ex.com', senha: 'senha1234', captcha: 'token-valido-1234', foto: `data:image/png;base64,${png}` }, '1.1.1.1');
await rejeita(S.criarConta({ usuario: 'rafa', email: 'outro@ex.com', senha: 'senha1234', captcha: 'token-valido-1234' }, 'i'), 409, /usuário/);
await rejeita(S.criarConta({ usuario: 'outro', email: 'rafa@ex.com', senha: 'senha1234', captcha: 'token-valido-1234' }, 'i'), 409, /e-mail/);
assert.equal(await S.usuarioDisponivel('rafa'), false);
assert.equal(await S.usuarioDisponivel('livre'), true);

// login por e-mail e por usuário; mesma mensagem para erros
const s1 = await S.entrar({ identificador: 'rafa@ex.com', senha: 'senha1234' });
const s2 = await S.entrar({ identificador: 'rafa', senha: 'senha1234' });
assert.equal(s1.accessToken, s2.accessToken);
await rejeita(S.entrar({ identificador: 'rafa', senha: 'errada123' }), 401, /incorretos/);
await rejeita(S.entrar({ identificador: 'naoexiste', senha: 'senha1234' }), 401, /incorretos/);

// middleware
const chama = async (auth) => {
  const r = { code: 0, status(c) { this.code = c; return this; }, json() { return this; } };
  let passou = false;
  const req = { get: () => auth };
  await autenticar(req, r, () => { passou = true; });
  return { passou, code: r.code, req };
};
assert.equal((await chama(undefined)).code, 401);
assert.equal((await chama('Bearer lixo')).code, 401);
const bom = await chama(`Bearer ${s1.accessToken}`);
assert.ok(bom.passou && bom.req.usuario.email === 'rafa@ex.com');
const id = bom.req.usuario.id;

// conta e chave de IA
let c = await S.obterConta(id);
assert.equal(c.temChave, false);
c = await S.salvarChaveIA(id, 'AIzaSy-chave-de-teste-1234');
assert.deepEqual([c.temChave, c.chaveFinal], [true, '1234']);
assert.ok(!JSON.stringify(c).includes('AIzaSy')); // a conta nunca devolve a chave
assert.ok(!db.usuarios.get(id).chave_ia_cifrada.includes('AIzaSy')); // no banco está cifrada
assert.equal(await S.lerChaveIA(id), 'AIzaSy-chave-de-teste-1234');
await rejeita(S.salvarChaveIA(id, 'curta'), 400);
c = await S.removerChaveIA(id);
assert.equal(await S.lerChaveIA(id), null);

// senha: trocar exige a atual; recuperar exige código
await rejeita(S.trocarSenha(id, 'rafa@ex.com', { senhaAtual: 'errada123', novaSenha: 'nova12345' }), 400);
await S.trocarSenha(id, 'rafa@ex.com', { senhaAtual: 'senha1234', novaSenha: 'nova12345' });
await S.entrar({ identificador: 'rafa', senha: 'nova12345' });
await rejeita(S.redefinirSenha({ identificador: 'rafa', codigo: '000000', novaSenha: 'outra12345' }), 400, /código/i);
await S.redefinirSenha({ identificador: 'rafa', codigo: '123456', novaSenha: 'outra12345' });
await S.entrar({ identificador: 'rafa@ex.com', senha: 'outra12345' });
assert.deepEqual(await S.esqueciSenha('naoexiste'), { ok: true }); // não revela se a conta existe

// limitador
_zerar();
const lim = limitar({ nome: 't', janelaMs: 1000, max: 2 });
const r = { code: 200, set() {}, status(c) { this.code = c; return this; }, json() {} };
for (let i = 0; i < 3; i++) lim({ ip: 'x' }, r, () => {});
assert.equal(r.code, 429);

console.log('todos os testes passaram');
