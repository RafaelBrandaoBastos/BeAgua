import { useEffect, useState } from 'react';
import { atualizarDados, getDados } from '../services/api.js';
import { limparCacheAnalise } from './useAnalise.js';
import { limparCacheCursos } from './useCursos.js';
import { limparCacheRede } from './useRede.js';

/*
 * Garante que o servidor tem os arquivos da PBH antes de as telas pedirem os dados. No Render grátis o disco é
 * temporário: depois que o serviço dorme ou reinicia, a pasta de dados volta vazia. Se faltar o CSV de algum conjunto,
 * baixa tudo de novo ("atualizando"); se estão todos lá, não faz nada. Acontece uma vez por abertura do site.
 * fase: 'verificando' (pergunta rápida ao servidor) -> 'atualizando' (só se estava vazio) -> 'pronto'.
 */
const CONJUNTOS = ['jardins', 'rede', 'cursos', 'bairros']; // todos precisam de um CSV no servidor
let fase = 'verificando';
let iniciou = false;
const ouvintes = new Set();

function mudar(nova) {
  fase = nova;
  ouvintes.forEach((o) => o(nova));
}

function iniciar() {
  if (iniciou) return;
  iniciou = true;
  getDados()
    .then((arquivos) => {
      const completo = CONJUNTOS.every((id) => arquivos.some((a) => a.datasetId === id && /\.csv$/i.test(a.nome)));
      if (completo) return mudar('pronto');
      mudar('atualizando');
      return atualizarDados()
        .catch(() => {}) // se a PBH estiver fora do ar, as telas mostram o aviso de "sem dados"
        .finally(() => {
          limparCacheRede();
          limparCacheCursos();
          limparCacheAnalise();
          mudar('pronto');
        });
    })
    .catch(() => mudar('pronto')); // não deu para perguntar (rede, login): as telas mostram o próprio erro
}

/** `pronto`: já dá para buscar os dados. `atualizando`: o servidor estava vazio e está baixando os arquivos. */
export function useDadosDoServidor() {
  const [atual, setAtual] = useState(fase);
  useEffect(() => {
    ouvintes.add(setAtual);
    setAtual(fase);
    iniciar();
    return () => ouvintes.delete(setAtual);
  }, []);
  return { pronto: atual === 'pronto', atualizando: atual === 'atualizando' };
}
