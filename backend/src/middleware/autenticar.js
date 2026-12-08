import { usuarioDoToken } from '../services/usuariosService.js';

/** Exige "Authorization: Bearer <token>" válido do Supabase. Coloca { id, email } em req.usuario. */
export async function autenticar(req, res, next) {
  const m = /^Bearer (\S+)$/.exec(req.get('authorization') || '');
  if (!m) return res.status(401).json({ erro: 'Entre na sua conta para continuar.' });
  try {
    const usuario = await usuarioDoToken(m[1]);
    if (!usuario) return res.status(401).json({ erro: 'Sessão expirada. Entre de novo.' });
    req.usuario = usuario;
    next();
  } catch (e) {
    res.status(e.status || 500).json({ erro: e.message });
  }
}
