import { useCallback, useEffect, useState } from 'react';
import { getMapa } from '../services/api.js';

export const estaDisponivel = (i) => i.disponibilidade === 'Disponível';

/** Carrega os jardins quando `ativo` fica verdadeiro (o mapa espera a atualização inicial dos dados). */
export function useMapa(ativo = true) {
  const [mapa, setMapa] = useState({ arquivo: null, itens: [] });
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const recarregar = useCallback(() => {
    setCarregando(true);
    return getMapa()
      .then((m) => {
        setMapa(m);
        setErro('');
      })
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }, []);

  useEffect(() => {
    if (ativo) recarregar();
  }, [ativo, recarregar]);

  return { ...mapa, carregando, erro, recarregar };
}
