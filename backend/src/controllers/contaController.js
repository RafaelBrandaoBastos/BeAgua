import { mudarUsuario, obterConta, removerChaveIA, removerFoto, salvarChaveIA, trocarFoto, trocarSenha } from '../services/usuariosService.js';

const tratar = (fn) => async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    res.json(await fn(req));
  } catch (e) {
    res.status(e.status || 500).json({ erro: e.status ? e.message : 'Erro inesperado no servidor.' });
  }
};

export const conta = tratar((req) => obterConta(req.usuario.id));
export const alterarUsuario = tratar((req) => mudarUsuario(req.usuario.id, req.body?.usuario));
export const enviarFoto = tratar((req) => trocarFoto(req.usuario.id, req.body?.foto));
export const apagarFoto = tratar((req) => removerFoto(req.usuario.id));
export const alterarSenha = tratar((req) => trocarSenha(req.usuario.id, req.usuario.email, req.body ?? {}));
export const guardarChave = tratar((req) => salvarChaveIA(req.usuario.id, String(req.body?.chave ?? '')));
export const apagarChave = tratar((req) => removerChaveIA(req.usuario.id));
