import { useEffect, useState } from 'react';
import { getRede } from '../services/api.js';
import { gravarCache, lerCache, removerCache } from '../services/cacheLocal.js';

// cache do módulo: o mapa e a página de informações compartilham o mesmo download (~2 MB)
let cache = null;
let pendente = null;

function carregar() {
  if (cache) return Promise.resolve(cache);
  // primeiro o localStorage; só baixa da API se não houver cópia guardada
  pendente ??= (async () => {
    const salvo = await lerCache('rede');
    if (salvo) return (cache = salvo);
    const r = await getRede();
    cache = r;
    gravarCache('rede', r);
    return r;
  })().finally(() => (pendente = null));
  return pendente;
}

/** Descarta o cache (ex.: depois de "Atualizar dados") para a próxima leitura baixar a versão nova. */
export function limparCacheRede() {
  cache = null;
  removerCache('rede');
}

/** Carrega a rede de microdrenagem só quando `ativo` fica verdadeiro. */
export function useRede(ativo = true) {
  const [rede, setRede] = useState(cache);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!ativo || rede) return;
    let cancelado = false;
    setCarregando(true);
    setErro('');
    carregar()
      .then((r) => !cancelado && setRede(r))
      .catch((e) => !cancelado && setErro(e.message))
      .finally(() => !cancelado && setCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [ativo, rede]);

  return { rede, carregando, erro };
}
