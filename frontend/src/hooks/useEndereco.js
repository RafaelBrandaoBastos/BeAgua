import { useCallback, useState } from 'react';
import { geocodificarEndereco, getAnaliseEndereco } from '../services/api.js';

/**
 * Análise do endereço do usuário, em duas etapas:
 *  1. buscar(cep): acha a posição aproximada do CEP e põe um pin amarelo, que o usuário arrasta até o local exato;
 *  2. confirmar(): só então calcula os critérios (texto automático) e o pin vira roxo.
 * Os pontos só aparecem no mapa quando o usuário clica em "Analisar" (o resultado já está guardado aqui).
 */
export function useEndereco() {
  const [local, setLocal] = useState(null); // { id, lat, lng, nome, cep, rua, bairro }
  const [analise, setAnalise] = useState(null);
  const [confirmado, setConfirmado] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState({ texto: '', vez: 0 }); // `vez` faz o pop-up reaparecer se o mesmo erro se repetir
  const falhar = (e) => setErro((a) => ({ texto: e.message, vez: a.vez + 1 }));

  const buscar = useCallback(async (cep) => {
    setBuscando(true);
    setErro((e) => ({ texto: '', vez: e.vez }));
    setAnalise(null);
    setConfirmado(false);
    setLocal(null);
    try {
      const g = await geocodificarEndereco(cep);
      setLocal({ ...g, id: Date.now() });
    } catch (e) {
      falhar(e);
    } finally {
      setBuscando(false);
    }
  }, []);

  // enquanto o pin é amarelo, só guarda a nova posição (nada é calculado)
  const mover = useCallback((lat, lng) => setLocal((l) => (l ? { ...l, lat, lng } : l)), []);

  const confirmar = useCallback(async () => {
    if (!local) return;
    setBuscando(true);
    try {
      const r = await getAnaliseEndereco(local.lat, local.lng, '');
      setAnalise({ ...r, endereco: local });
      setConfirmado(true);
    } catch (e) {
      falhar(e); // por exemplo, o pin foi solto fora de Belo Horizonte: o pin amarelo continua para ser ajustado
    } finally {
      setBuscando(false);
    }
  }, [local]);

  const limpar = useCallback(() => {
    setLocal(null);
    setAnalise(null);
    setConfirmado(false);
    setErro((e) => ({ texto: '', vez: e.vez }));
  }, []);

  return { local, analise, confirmado, buscando, erro, buscar, mover, confirmar, limpar };
}
