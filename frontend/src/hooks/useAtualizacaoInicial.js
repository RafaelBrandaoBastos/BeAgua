import { useEffect, useState } from 'react';
import { atualizarDados } from '../services/api.js';
import { limparCacheAnalise } from './useAnalise.js';
import { limparCacheCursos } from './useCursos.js';
import { limparCacheRede } from './useRede.js';

// Uma vez por abertura do site: a primeira vez que o mapa abre, os dados da PBH são baixados de novo.
// Guardado no módulo, então voltar ao mapa depois de visitar outra página não repete o download.
let tentativa = null;

function atualizarUmaVez() {
  tentativa ??= atualizarDados()
    .catch(() => {}) // se falhar (ex.: PBH fora do ar), o mapa usa os arquivos que o servidor já tem
    .finally(() => {
      limparCacheRede();
      limparCacheCursos();
      limparCacheAnalise();
    });
  return tentativa;
}

/** `atualizando` fica verdadeiro até a primeira atualização dos dados terminar; só então o mapa busca os dados. */
export function useAtualizacaoInicial() {
  const [atualizando, setAtualizando] = useState(true);

  useEffect(() => {
    let vivo = true;
    atualizarUmaVez().then(() => vivo && setAtualizando(false));
    return () => {
      vivo = false;
    };
  }, []);

  return atualizando;
}
