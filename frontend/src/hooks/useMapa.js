import { useCallback, useEffect, useState } from 'react';
import { getMapa } from '../services/api.js';

export const estaDisponivel = (i) => i.disponibilidade === 'Disponível';

export function useMapa() {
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
    recarregar();
  }, [recarregar]);

  return { ...mapa, carregando, erro, recarregar };
}
