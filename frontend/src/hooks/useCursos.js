import { useEffect, useState } from 'react';
import { getCursos } from '../services/api.js';

// cache do módulo: o mapa e a página de informações compartilham o mesmo download (~3 MB)
let cache = null;
let pendente = null;

function carregar() {
  if (cache) return Promise.resolve(cache);
  pendente ??= getCursos()
    .then((r) => (cache = r))
    .finally(() => (pendente = null));
  return pendente;
}

/** Descarta o cache (ex.: depois de "Atualizar dados") para a próxima leitura baixar a versão nova. */
export function limparCacheCursos() {
  cache = null;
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
