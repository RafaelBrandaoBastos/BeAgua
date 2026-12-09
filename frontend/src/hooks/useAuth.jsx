import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { entrar as apiEntrar, getConta } from '../services/api.js';
import { EVENTO_SESSAO, lerSessao, limparSessao } from '../services/sessao.js';
import { definirChaveDaConta } from './useChaveIA.js';
import { limparCacheAnalise } from './useAnalise.js';

const Ctx = createContext(null);

/** Quem está logado. `conta` é null sem sessão; `carregando` vale enquanto a sessão guardada é conferida. */
export function AuthProvider({ children }) {
  const [conta, setContaEstado] = useState(null);
  const [carregando, setCarregando] = useState(() => Boolean(lerSessao()));

  const setConta = useCallback((c) => {
    setContaEstado(c);
    definirChaveDaConta(c);
  }, []);

  const recarregar = useCallback(async () => {
    const c = await getConta();
    setConta(c);
    return c;
  }, [setConta]);

  useEffect(() => {
    if (!lerSessao()) return;
    recarregar()
      .catch((e) => {
        // sessão recusada pelo servidor: sai. Se foi só falha de rede, mantém o token e pede para tentar de novo.
        if (!/servidor/i.test(e.message)) limparSessao();
      })
      .finally(() => setCarregando(false));
  }, [recarregar]);

  useEffect(() => {
    const aoEncerrar = () => {
      setConta(null);
      limparCacheAnalise();
    };
    window.addEventListener(EVENTO_SESSAO, aoEncerrar);
    return () => window.removeEventListener(EVENTO_SESSAO, aoEncerrar);
  }, [setConta]);

  const entrar = useCallback(
    async (identificador, senha) => {
      await apiEntrar(identificador, senha);
      await recarregar();
    },
    [recarregar],
  );

  const sair = useCallback(() => limparSessao(), []);

  const valor = useMemo(() => ({ conta, carregando, entrar, sair, setConta, recarregar }), [conta, carregando, entrar, sair, setConta, recarregar]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
