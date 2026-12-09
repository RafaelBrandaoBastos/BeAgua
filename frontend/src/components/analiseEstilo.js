// Estilo da análise de bairro com IA: tudo em roxo; um critério por linha, com uma estrela

import { esc } from './redeEstilo.js';

export const COR_IA = '#8E44AD';

/** Uma estrela: colorida (roxa) se o critério foi atendido, cinza se não. */
export const estrelaHtml = (atendido) =>
  `<span class="estrela ${atendido ? 'on' : 'off'}" role="img" aria-label="${atendido ? 'critério atendido' : 'critério não atendido'}">★</span>`;

/** Uma linha por critério: estrela + nome + texto que explica o resultado. */
export function criteriosHtml(motivos) {
  return motivos
    .map(
      (m) =>
        `<div class="crit">${estrelaHtml(m.atendido)}<div><b>${esc(m.nome)}</b>` +
        `<br><span class="crit-txt">${esc(m.texto)}</span></div></div>`,
    )
    .join('');
}

/**
 * Nota em estrelas, com meias: cada critério vale 1 estrela se atingiu 60% dos pontos dele, meia estrela se atingiu 30%.
 * Devolve um valor de 0 até o número de critérios, em passos de 0,5.
 */
export function estrelasComMeia(motivos) {
  return motivos.reduce((soma, m) => {
    const f = m.max ? m.pontos / m.max : 0;
    return soma + (f >= 0.6 ? 1 : f >= 0.3 ? 0.5 : 0);
  }, 0);
}

/**
 * Prioridade do ponto. Urgente só quando as duas condições valem juntas: há um encontro de córregos a até 150 m
 * E não há microdrenagem no local (as duas estrelas desses critérios). Fora isso, pela nota em estrelas
 * (com meias): 1,5 ou mais = necessário; abaixo disso = adequado.
 */
export function prioridadeDe(motivos) {
  const ok = (id) => motivos.find((m) => m.criterio === id)?.atendido === true;
  if (ok('confluencia') && ok('rede')) return { nivel: 'urgente', rotulo: 'Urgente' };
  if (estrelasComMeia(motivos) >= 1.5) return { nivel: 'necessario', rotulo: 'Necessário' };
  return { nivel: 'adequado', rotulo: 'Adequado' };
}

export const prioridadeHtml = (motivos) => {
  const { nivel, rotulo } = prioridadeDe(motivos);
  return `<span class="prioridade ${nivel}">${rotulo}</span>`;
};

export function popupSugestao(p, bairroNome) {
  return (
    `<b>${p.marcado ? 'Possível jardim de chuva no local que você marcou' : 'Possível jardim de chuva'}</b> (#${esc(p.id)})<br>` +
    `${prioridadeHtml(p.motivos)}<br>` +
    (p.escolha ? `<span class="escolha">Escolhido por: ${esc(p.escolha)}</span><br>` : '') +
    `${esc(bairroNome)}<br>` +
    `Nota ${esc(p.nota)}/100 · ${esc(p.estrelas)} de ${esc(p.maxEstrelas)} critérios atendidos` +
    `<details class="crits-det"><summary>Critérios (${esc(p.estrelas)} de ${esc(p.maxEstrelas)})</summary><div class="crits">${criteriosHtml(p.motivos)}</div></details>`
  );
}
