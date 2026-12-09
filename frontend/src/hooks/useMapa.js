import { useCallback, useEffect, useState } from 'react';
import { getMapa } from '../services/api.js';
import { gravarCache, lerCache, removerCache } from '../services/cacheLocal.js';

export const estaDisponivel = (i) => i.disponibilidade === 'Disponível';

/** Descarta a cópia guardada dos jardins (ex.: depois de "Atualizar dados"). */
export const limparCacheJardins = () => removerCache('jardins');

/** Carrega os jardins quando `ativo` fica verdadeiro (o mapa espera a atualização inicial dos dados). */
export function useMapa(ativo = true) {
  const [mapa, setMapa] = useState({ arquivo: null, itens: [] });
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const recarregar = useCallback(async () => {
    setCarregando(true);
    try {
      // primeiro o localStorage; só consulta a API se não houver cópia guardada
      let m = await lerCache('jardins');
      if (!m) {
        m = await getMapa();
        gravarCache('jardins', m);
      }
      setMapa(m);
      setErro('');
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (ativo) recarregar();
  }, [ativo, recarregar]);

  return { ...mapa, carregando, erro, recarregar };
}
