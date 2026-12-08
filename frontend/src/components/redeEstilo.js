// Estilo da camada "rede de microdrenagem": todas as linhas na mesma cor, espessura = seção

export const COR_REDE = '#FF8C1A'; // laranja
export const COR_SELECAO = '#E53935'; // trecho selecionado (vermelho)
export const COR_CONTORNO = '#1d2b45'; // contorno escuro sob o vermelho, para destacar no mapa

// seção em mm: diâmetro (tubos) ou a maior medida de altura/largura (galerias)
export const secao = (i) => i.diametro ?? (Math.max(i.altura ?? 0, i.largura ?? 0) || null);

export function espessura(i) {
  const s = secao(i);
  if (s == null) return 2;
  if (s <= 400) return 1.5;
  if (s <= 800) return 2.5;
  if (s <= 1200) return 3.5;
  return 5;
}

export const esc = (t) =>
  String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const fmt = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

export function popupRede(i) {
  const linhas = [`<b>Rede de microdrenagem</b> (#${esc(i.id)})`];
  linhas.push(`Material: ${i.material ? esc(i.material) : 'não informado'}`);
  if (i.diametro != null) linhas.push(`Diâmetro: ${fmt(i.diametro)} mm`);
  if (i.altura != null || i.largura != null) {
    linhas.push(`Seção: ${i.altura != null ? fmt(i.altura) : '?'} × ${i.largura != null ? fmt(i.largura) : '?'} mm`);
  }
  if (i.comprimento != null) linhas.push(`Comprimento: ${fmt(i.comprimento)} m`);
  return linhas.join('<br>');
}
