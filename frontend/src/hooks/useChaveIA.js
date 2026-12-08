import { useEffect, useState } from 'react';
import { limparCacheAnalise } from './useAnalise.js';

// A chave de IA fica CIFRADA na conta do usuário, no servidor. O navegador só sabe se existe uma ('conta') e os 4 últimos
// caracteres; nunca recebe a chave de volta. O texto da IA é pedido ao servidor, que lê a chave da conta.
const EVENTO = 'beagua:chaveIA';
let estado = { tem: false, final: null };

/** Chamado quando os dados da conta chegam ou mudam. */
export function definirChaveDaConta(conta) {
  const novo = { tem: Boolean(conta?.temChave), final: conta?.chaveFinal ?? null };
  if (novo.tem === estado.tem && novo.final === estado.final) return;
  estado = novo;
  limparCacheAnalise(); // análises feitas com outra chave (ou sem) não valem mais
  window.dispatchEvent(new Event(EVENTO));
}

/** 'conta' se há chave salva na conta; '' se não. (Só serve para saber SE existe; o valor da chave nunca chega aqui.) */
export const lerChave = () => (estado.tem ? 'conta' : '');
export const chaveFinal = () => estado.final;

export function useChaveIA() {
  const [valor, setValor] = useState(lerChave);
  useEffect(() => {
    const atualizar = () => setValor(lerChave());
    window.addEventListener(EVENTO, atualizar);
    atualizar();
    return () => window.removeEventListener(EVENTO, atualizar);
  }, []);
  return valor;
}
