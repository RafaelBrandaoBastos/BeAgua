import { useEffect, useState } from 'react';
import { getCursos } from '../services/api.js';
import { gravarCache, lerCache, removerCache } from '../services/cacheLocal.js';

// cache do módulo: o mapa e a página de informações compartilham o mesmo download (~3 MB)
let cache = null;
let pendente = null;

function carregar() {
  if (cache) return Promise.resolve(cache);
  // primeiro o localStorage; só baixa da API se não houver cópia guardada
  pendente ??= (async () => {
    const salvo = await lerCache('cursos');
    if (salvo) return (cache = salvo);
    const r = await getCursos();
    cache = r;
    gravarCache('cursos', r);
    return r;
  })().finally(() => (pendente = null));
  return pendente;
}

/** Descarta o cache (ex.: depois de "Atualizar dados") para a próxima leitura baixar a versão nova. */
export function limparCacheCursos() {
  cache = null;
  removerCache('cursos');
}

/** Carrega os cursos d'água só quando `ativo` fica verdadeiro. */
export function useCursos(ativo = true) {
  const [cursos, setCursos] = useState(cache);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!ativo || cursos) return;
    let cancelado = false;
    setCarregando(true);
    setErro('');
    carregar()
      .then((r) => !cancelado && setCursos(r))
      .catch((e) => !cancelado && setErro(e.message))
      .finally(() => !cancelado && setCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [ativo, cursos]);

  return { cursos, carregando, erro };
}
