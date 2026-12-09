import { criarConta, entrar, esqueciSenha, redefinirSenha, renovar, usuarioDisponivel } from '../services/usuariosService.js';

const tratar = (fn) => async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    res.json(await fn(req));
  } catch (e) {
    res.status(e.status || 500).json({ erro: e.status ? e.message : 'Erro inesperado no servidor.' });
  }
};

export const disponivel = tratar(async (req) => ({ disponivel: await usuarioDisponivel(String(req.query.usuario ?? '')) }));
export const criar = tratar((req) => criarConta(req.body ?? {}, req.ip));
export const login = tratar((req) => entrar(req.body ?? {}));
export const renovarSessao = tratar((req) => renovar(req.body?.refreshToken));
export const esqueci = tratar((req) => esqueciSenha(req.body?.identificador));
export const redefinir = tratar((req) => redefinirSenha(req.body ?? {}));
