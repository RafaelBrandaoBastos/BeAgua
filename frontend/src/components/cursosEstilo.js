// Estilo da camada "cursos d'água": todas as linhas em azul; a seleção usa o vermelho da rede

import { esc, fmt } from './redeEstilo.js';

export const COR_CURSO = '#1E6FEB'; // azul
export const ESPESSURA_CURSO = 2.5;

// rótulos legíveis dos códigos da base
export const TIPO_CANAL = {
  'LEITO NATURAL': 'Leito natural',
  'LEITO ALTERADO': 'Leito alterado',
  'LEITO SEMINATURAL': 'Leito seminatural',
  'CANAL REVESTIDO ABERTO': 'Canal revestido aberto',
  'CANAL REVESTIDO FECHADO': 'Canal revestido fechado',
  OUTRO: 'Outro',
  'NAO CADASTRADO': 'Não cadastrado',
};

export const CLASSIFICACAO = {
  CORREGO: 'Córrego',
  RIBEIRAO: 'Ribeirão',
  RIO: 'Rio',
  DRENAGEM: 'Drenagem',
  EFEMERO: 'Efêmero',
  OUTRO: 'Outro',
};

export const rotuloTipo = (t) => (t ? (TIPO_CANAL[t] ?? t) : 'Não informado');
export const rotuloClassificacao = (c) => (c ? (CLASSIFICACAO[c] ?? c) : 'Não informada');
export const rotuloNome = (c) => c.nome ?? 'Sem nome';

// APP (faixa de proteção do Código Florestal) não vale para canal revestido: a base traz o valor, mas o app não o mostra nem o usa
export const temApp = (c) => c.app != null && !/^CANAL REVESTIDO/.test(c.tipoCanal ?? '');

export function popupCurso(c) {
  const linhas = [`<b>${esc(rotuloNome(c))}</b> (#${esc(c.id)})`];
  linhas.push(`Classificação: ${esc(rotuloClassificacao(c.classificacao))}`);
  linhas.push(`Tipo de canal: ${esc(rotuloTipo(c.tipoCanal))}`);
  if (temApp(c)) linhas.push(`APP: ${fmt(c.app)} m`);
  return linhas.join('<br>');
}
