import { useEffect, useState } from 'react';
import { atualizarDados } from '../services/api.js';
import { temCache } from '../services/cacheLocal.js';
import { limparCacheAnalise } from './useAnalise.js';
import { limparCacheCursos } from './useCursos.js';
import { limparCacheJardins } from './useMapa.js';
import { limparCacheRede } from './useRede.js';

// Guardado no módulo: voltar ao mapa depois de visitar outra página não repete o download.
let tentativa = null;

/** O mapa só precisa travar (e atualizar os dados) se faltar algum dado no localStorage e ainda não houve atualização nesta aba. */
export const faltamDados = () => tentativa === null && !['jardins', 'rede', 'cursos'].every(temCache);

function atualizarUmaVez() {
  tentativa ??= atualizarDados()
    .catch(() => {}) // se falhar (ex.: PBH fora do ar), o mapa usa os arquivos que o servidor já tem
    .finally(() => {
      // dados novos no servidor: as cópias antigas (memória e localStorage) deixam de valer
      limparCacheJardins();
      limparCacheRede();
      limparCacheCursos();
      limparCacheAnalise();
    });
  return tentativa;
}

/** `atualizando` fica verdadeiro enquanto os dados são atualizados; sem `precisa`, nem começa. */
export function useAtualizacaoInicial(precisa) {
  const [atualizando, setAtualizando] = useState(precisa);

  useEffect(() => {
    if (!precisa) return;
    let vivo = true;
    atualizarUmaVez().then(() => vivo && setAtualizando(false));
    return () => {
      vivo = false;
    };
  }, [precisa]);

  return atualizando;
}
