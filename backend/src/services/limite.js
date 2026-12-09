/*
 * Limite de tentativas em memória (por processo), contra força bruta e abuso nas rotas de login e conta.
 * limitar({ janelaMs, max, nome, chave }): `chave(req)` diz quem está sendo contado (padrão: o IP).
 */
const contadores = new Map();

setInterval(() => {
  const agora = Date.now();
  for (const [k, v] of contadores) if (v.expira <= agora) contadores.delete(k);
}, 60_000).unref();

export function limitar({ janelaMs, max, nome, chave = (req) => req.ip }) {
  return (req, res, next) => {
    const k = `${nome}:${chave(req)}`;
    const agora = Date.now();
    let c = contadores.get(k);
    if (!c || c.expira <= agora) {
      c = { n: 0, expira: agora + janelaMs };
      contadores.set(k, c);
    }
    c.n += 1;
    if (c.n > max) {
      const seg = Math.ceil((c.expira - agora) / 1000);
      res.set('Retry-After', String(seg));
      return res.status(429).json({ erro: `Muitas tentativas. Tente de novo em ${seg > 90 ? `${Math.ceil(seg / 60)} minutos` : `${seg} segundos`}.` });
    }
    next();
  };
}

// só para testes
export const _zerar = () => contadores.clear();
