import { jsPDF } from 'jspdf';
import { getCursos, getMapa, getRede } from '../services/api.js';
import { gerarMapaPng, RAIO_M } from './mapaPng.js';
import { prioridadeDe } from '../components/analiseEstilo.js';

// Os dados do entorno são grandes: busca uma vez por sessão.
let dadosEntorno = null;
function carregarEntorno() {
  dadosEntorno ??= Promise.all([getRede(), getCursos(), getMapa()])
    .then(([r, c, j]) => ({ rede: r.itens, cursos: c.itens, jardins: j.itens, arquivos: { rede: r.arquivo, cursos: c.arquivo, jardins: j.arquivo } }))
    .catch((e) => {
      dadosEntorno = null; // tenta de novo na próxima
      throw e;
    });
  return dadosEntorno;
}

const centro = (poligono) => {
  const n = poligono.length;
  return [poligono.reduce((s, p) => s + p[0], 0) / n, poligono.reduce((s, p) => s + p[1], 0) / n];
};
const fmtM = (n) => Math.round(n).toLocaleString('pt-BR');

// A gota do logo do app (mesmo traço do cabeçalho), desenhada num PNG transparente para entrar no PDF
const GOTA = 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z';
function logoGota(cor = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 240;
  c.height = 240;
  const ctx = c.getContext('2d');
  ctx.scale(10, 10);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = cor;
  ctx.stroke(new Path2D(GOTA));
  return c.toDataURL('image/png');
}

// Fontes oficiais: o portal de dados abertos da Prefeitura de Belo Horizonte (links dos conjuntos de dados usados)
const PORTAL = 'https://dados.pbh.gov.br';
const FONTES = [
  { chave: 'jardins', titulo: 'Jardins de chuva', conjunto: 'Programa Adote um Jardim de Chuva', url: 'https://dados.pbh.gov.br/dataset/programa-adote-um-jardim-de-chuva' },
  { chave: 'rede', titulo: 'Rede de microdrenagem', conjunto: 'Rede de Microdrenagem', url: 'https://dados.pbh.gov.br/dataset/rede-microdrenagem' },
  { chave: 'cursos', titulo: "Cursos d'água", conjunto: "Curso d'água", url: 'https://dados.pbh.gov.br/dataset/curso-dagua2' },
];
// o nome do arquivo publicado começa com a data (AAAAMMDD): mostra como a versão dos dados
const versaoDe = (arquivo) => {
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(arquivo ?? '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
};

// ---------- visual do relatório (formal, uma só identidade: azul e cinza) ----------
const COR = {
  azul: [77, 150, 255], // azul da logo (#4D96FF)
  azulEsc: [77, 150, 255], // títulos: o mesmo azul da logo
  txt: [33, 37, 41],
  suave: [96, 104, 115],
  linha: [200, 208, 220],
  branco: [255, 255, 255],
  link: [47, 111, 209],
};
const LIMITE_Y = 280; // abaixo disso fica o rodapé

// por que cada critério importa (a razão geral do critério; os números do ponto vêm no texto de cada análise)
const POR_QUE = {
  curso:
    "A proximidade de um curso d'água indica um local onde o escoamento da chuva chega rápido ao leito. Um jardim de chuva ali retém e infiltra parte dessa água antes que ela alcance o córrego, o que ajuda a reduzir cheias.",
  rede:
    'Onde não há microdrenagem, ou ela é interrompida, a água da chuva não tem por onde ser conduzida e tende a se acumular. Um jardim de chuva funciona como ponto de retenção e infiltração onde a rede falta. O cadastro da PBH pode estar incompleto, por isso a ausência precisa ser confirmada em vistoria.',
  confluencia:
    'Nos encontros de córregos as águas se somam. Quando também não há microdrenagem por perto, o risco de transbordamento nesse ponto é maior, o que agrava a situação e torna a intervenção mais necessária.',
  lacuna:
    'Distribuir os jardins com espaçamento amplia a área atendida e evita concentrar a intervenção num só trecho. Pontos muito próximos de jardins já existentes pontuam menos.',
};

// resumo da prioridade, em texto corrido
function resumoPrioridade(nivel, ponto) {
  const n = `${ponto.estrelas} de ${ponto.maxEstrelas} critérios`;
  if (nivel === 'urgente') {
    return `O ponto reúne um encontro de córregos próximo e a ausência de microdrenagem no local, as duas condições que caracterizam a situação de maior necessidade. Atende a ${n}. Recomenda-se vistoria com prioridade.`;
  }
  if (nivel === 'necessario') {
    return `O ponto atende a ${n}, mas não reúne, ao mesmo tempo, um encontro de córregos próximo e a ausência de microdrenagem. A intervenção é recomendável e deve ser confirmada em vistoria.`;
  }
  return `O ponto atende a poucos critérios (${n}). Pode ser aproveitado, mas há outros locais com maior necessidade de intervenção.`;
}
const ROTULO_PRIORIDADE = { urgente: 'URGENTE', necessario: 'NECESSÁRIO', adequado: 'ADEQUADO' };

/**
 * Gera e baixa o PDF do relatório de um local: jardim existente ou ponto sugerido pela análise.
 * jardim: item de /dados/mapa; ponto: ponto roxo da análise; texto: escrito pela IA; modelo: nome do modelo que escreveu.
 */
export async function baixarRelatorioPdf({ jardim, ponto, texto, modelo }) {
  const [lat, lng] = jardim ? centro(jardim.poligono) : [ponto.lat, ponto.lng];
  const id = jardim ? jardim.id : ponto.id;
  const { rede, cursos, jardins, arquivos } = await carregarEntorno();
  const mapa = await gerarMapaPng({ lat, lng, rotulo: `#${id}`, rede, cursos, jardins, jardimId: jardim?.id ?? null });
  const r = mapa.resumo;

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const L = 18; // margem
  const W = 210 - 2 * L;
  let y = 0;
  let secao = 0;

  const cor = (c) => pdf.setTextColor(...c);
  const traco = (c, w = 0.3) => {
    pdf.setDrawColor(...c);
    pdf.setLineWidth(w);
  };
  const fonte = (estilo = 'normal', tam = 10) => {
    pdf.setFont('helvetica', estilo);
    pdf.setFontSize(tam);
  };
  const novaPagina = () => {
    pdf.addPage();
    y = 22;
  };
  const garantir = (h) => {
    if (y + h > LIMITE_Y) novaPagina();
  };
  const regua = (c = COR.linha, w = 0.25) => {
    traco(c, w);
    pdf.line(L, y, L + W, y);
  };
  // título de seção numerado, com um filete fino embaixo
  const titulo = (t) => {
    garantir(20);
    secao += 1;
    fonte('bold', 12);
    cor(COR.azulEsc);
    pdf.text(`${secao}. ${t}`, L, y);
    y += 2;
    regua(COR.azulEsc, 0.4);
    y += 6.5;
  };
  const texto_ = (t, x, largura, { tam = 10, passo = 4.9, c = COR.txt, estilo = 'normal' } = {}) => {
    fonte(estilo, tam);
    cor(c);
    const partes = pdf.splitTextToSize(String(t), largura);
    garantir(passo * partes.length);
    pdf.text(partes, x, y);
    y += passo * partes.length;
  };
  // pares "rótulo: valor" em linhas, com filete entre elas
  const pares = (linhas) => {
    for (const [k, v] of linhas) {
      fonte('normal', 9.8);
      const partes = pdf.splitTextToSize(String(v), W - 40);
      const h = 4.9 * partes.length + 2.2;
      garantir(h);
      fonte('bold', 9.8);
      cor(COR.suave);
      pdf.text(k, L, y);
      fonte('normal', 9.8);
      cor(COR.txt);
      pdf.text(partes, L + 40, y);
      y += h - 1;
      regua();
      y += 4.2;
    }
  };

  // ---------- cabeçalho ----------
  pdf.setFillColor(...COR.azul);
  pdf.rect(0, 0, 210, 34, 'F');
  pdf.addImage(logoGota('#ffffff'), 'PNG', L, 9, 16, 16);
  fonte('bold', 19);
  cor(COR.branco);
  pdf.text('BeAgua', L + 20, 20);
  const site = window.location.host;
  fonte('normal', 9);
  pdf.text('Acesse a plataforma em', L + W, 15, { align: 'right' });
  fonte('bold', 10);
  pdf.textWithLink(site, L + W, 20.5, { align: 'right', url: window.location.origin });
  fonte('normal', 8.5);
  pdf.text(`Emitido em ${new Date().toLocaleString('pt-BR')}`, L + W, 26, { align: 'right' });
  y = 47;

  fonte('bold', 16);
  cor(COR.txt);
  const tituloDoc = jardim ? 'Relatório do jardim de chuva' : 'Relatório de ponto sugerido para jardim de chuva';
  pdf.text(tituloDoc, L, y);
  y += 7;
  const subt = jardim ? jardim.endereco : ponto.bairroNome ? `Bairro ${ponto.bairroNome}` : 'Ponto sugerido pela análise';
  texto_(subt, L, W, { tam: 11, c: COR.suave });
  y += 5;

  // ---------- 1. mapa (como estava) ----------
  const altImg = (W * mapa.altura) / mapa.largura;
  garantir(altImg + 22);
  titulo(`Mapa do entorno (raio de ${RAIO_M / 1000} km)`);
  traco(COR.linha, 0.5);
  pdf.setFillColor(...COR.branco);
  pdf.roundedRect(L - 1, y - 1, W + 2, altImg + 2, 2, 2, 'FD');
  pdf.addImage(mapa.dataUrl, 'PNG', L, y, W, altImg);
  y += altImg + 9;

  // ---------- 2. prioridade e critérios (ponto) / situação (jardim) ----------
  if (ponto) {
    const { nivel } = prioridadeDe(ponto.motivos);
    titulo('Prioridade e critérios de análise');
    fonte('bold', 11);
    cor(COR.txt);
    pdf.text(`Prioridade de intervenção: ${ROTULO_PRIORIDADE[nivel]}`, L, y);
    fonte('normal', 9.5);
    cor(COR.suave);
    pdf.text(`Nota ${ponto.nota}/100`, L + W, y, { align: 'right' });
    y += 6;
    texto_(resumoPrioridade(nivel, ponto), L, W, { tam: 10 });
    y += 5;

    ponto.motivos.forEach((m, i) => {
      fonte('normal', 9.3);
      const analise = pdf.splitTextToSize(m.texto, W - 6);
      const porque = pdf.splitTextToSize(POR_QUE[m.criterio] ?? '', W - 6);
      garantir(8 + 4.4 * (analise.length + porque.length) + 12);
      fonte('bold', 10.5);
      cor(COR.azulEsc);
      pdf.text(`2.${i + 1}  ${m.nome}`, L, y);
      fonte('bold', 9);
      cor(m.atendido ? COR.azulEsc : COR.suave);
      pdf.text(`${m.atendido ? 'Atendido' : 'Não atendido'}  ·  ${m.pontos} de ${m.max} pontos`, L + W, y, { align: 'right' });
      y += 5.6;
      fonte('bold', 8.8);
      cor(COR.suave);
      pdf.text('Neste ponto', L + 3, y);
      y += 4.4;
      fonte('normal', 9.3);
      cor(COR.txt);
      pdf.text(analise, L + 3, y);
      y += 4.4 * analise.length + 1.6;
      if (porque.length) {
        fonte('bold', 8.8);
        cor(COR.suave);
        pdf.text('Por que este critério importa', L + 3, y);
        y += 4.4;
        fonte('normal', 9.3);
        cor(COR.txt);
        pdf.text(porque, L + 3, y);
        y += 4.4 * porque.length;
      }
      y += 2.5;
      regua();
      y += 6;
    });
    y += 1;
  } else {
    titulo('Situação do jardim');
    pares([
      ['Disponibilidade', jardim.disponibilidade ?? 'Não informada'],
      ['Bairro / regional', `${jardim.bairro} — ${jardim.regional}`],
      ['Área', `${jardim.area} m²`],
    ]);
    y += 3;
  }

  // ---------- 4. entorno ----------
  titulo('Entorno');
  texto_('Dados considerados em um raio de 1 km em volta do local.', L, W, { tam: 9.5, passo: 4.6, c: COR.suave });
  y += 2;
  const resumo = [
    r.trechos
      ? `Rede de microdrenagem: ${r.trechos} trecho(s), cerca de ${fmtM(r.metrosRede)} m dentro do raio. Por material: ${r.materiais
          .map((e) => `${e.material} ${fmtM(e.metros)} m`)
          .join('; ')}.`
      : 'Rede de microdrenagem: nenhum trecho cadastrado dentro do raio.',
    `Cursos d'água: cerca de ${fmtM(r.metrosAbertos)} m abertos e ${fmtM(r.metrosFechados)} m em canal fechado dentro do raio${r.nomesCursos.length ? ` (${r.nomesCursos.slice(0, 6).join(', ')})` : ''}.`,
    `Outros jardins de chuva dentro do raio: ${r.outrosDisp} disponível(is) e ${r.outrosIndisp} indisponível(is).`,
  ];
  for (const t of resumo) {
    fonte('normal', 10);
    const partes = pdf.splitTextToSize(t, W - 6);
    garantir(4.9 * partes.length + 2);
    cor(COR.azulEsc);
    pdf.text('–', L, y);
    cor(COR.txt);
    pdf.text(partes, L + 5, y);
    y += 4.9 * partes.length + 2;
  }
  y += 5;

  // ---------- 5. análise escrita por IA ----------
  garantir(40);
  titulo('Análise');
  const secoes = [];
  for (const p of String(texto).split(/\n+/).map((l) => l.trim()).filter(Boolean)) {
    const tit = /^(Situação|Pontos de atenção|Próximos passos):/.exec(p);
    if (tit) secoes.push({ titulo: tit[1], corpo: p.slice(tit[0].length).trim() });
    else if (secoes.length) secoes[secoes.length - 1].corpo += ` ${p}`;
    else secoes.push({ titulo: null, corpo: p });
  }
  for (const s of secoes) {
    fonte('normal', 10);
    const partes = pdf.splitTextToSize(s.corpo, W);
    garantir((s.titulo ? 6 : 0) + 4.9 * partes.length + 3);
    if (s.titulo) {
      fonte('bold', 10.5);
      cor(COR.azulEsc);
      pdf.text(s.titulo, L, y);
      y += 5.4;
    }
    fonte('normal', 10);
    cor(COR.txt);
    pdf.text(partes, L, y);
    y += 4.9 * partes.length + 4;
  }
  y += 4;

  // ---------- 6. fontes ----------
  garantir(70);
  titulo('Fontes dos dados');
  texto_(
    "Os dados de jardins de chuva, rede de microdrenagem e cursos d'água são dados abertos oficiais, publicados pela Prefeitura de Belo Horizonte no Portal de Dados Abertos:",
    L,
    W,
    { tam: 9.5, passo: 4.6, c: COR.suave },
  );
  y += 1;
  fonte('normal', 9.5);
  cor(COR.link);
  pdf.textWithLink(PORTAL, L, y, { url: PORTAL });
  y += 7;
  for (const f of FONTES) {
    garantir(16);
    const arquivo = arquivos?.[f.chave];
    const versao = versaoDe(arquivo);
    fonte('bold', 9.5);
    cor(COR.txt);
    pdf.text(`${f.titulo} — ${f.conjunto}`, L, y);
    fonte('normal', 9);
    cor(COR.link);
    pdf.textWithLink(f.url, L + 4, y + 4.5, { url: f.url });
    fonte('normal', 8.5);
    cor(COR.suave);
    pdf.text(arquivo ? `Arquivo usado: ${arquivo}${versao ? ` (versão de ${versao})` : ''}` : 'Arquivo: não informado', L + 4, y + 8.8);
    y += 13.5;
  }
  garantir(10);
  fonte('bold', 9.5);
  cor(COR.txt);
  pdf.text('Mapa base — OpenStreetMap', L, y);
  fonte('normal', 9);
  cor(COR.link);
  pdf.textWithLink('https://www.openstreetmap.org/copyright', L + 52, y, { url: 'https://www.openstreetmap.org/copyright' });
  y += 10;

  // ---------- observações ----------
  const notas = [
    `O texto de análise foi escrito por IA (${modelo}) a partir de dados abertos da Prefeitura de Belo Horizonte. Números, mapa, critérios e prioridade são calculados pelo BeAgua, não pela IA.`,
    'As indicações são sugestões para vistoria, não um projeto: a base não traz declividade, largura de calçada, histórico de alagamentos, tipo de solo nem propriedade do terreno.',
    r.comBase ? 'Mapa base: © contribuidores do OpenStreetMap.' : 'O mapa base não pôde ser carregado; o desenho mostra apenas os dados.',
  ];
  fonte('italic', 8.5);
  const blocos = notas.map((t) => pdf.splitTextToSize(t, W));
  garantir(blocos.reduce((s, p) => s + 4 * p.length + 1, 0) + 6);
  regua();
  y += 5;
  cor(COR.suave);
  for (const p of blocos) {
    pdf.text(p, L, y);
    y += 4 * p.length + 1;
  }

  // ---------- rodapé em todas as páginas ----------
  const total = pdf.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    pdf.setPage(i);
    traco(COR.linha, 0.3);
    pdf.line(L, 287, L + W, 287);
    fonte('normal', 8);
    cor(COR.suave);
    pdf.text('BeAgua · dados abertos da Prefeitura de Belo Horizonte', L, 291.5);
    pdf.text(`Página ${i} de ${total}`, L + W, 291.5, { align: 'right' });
  }

  pdf.save(jardim ? `relatorio-jardim-${jardim.id}.pdf` : `relatorio-ponto-sugerido-${id}.pdf`);
}
