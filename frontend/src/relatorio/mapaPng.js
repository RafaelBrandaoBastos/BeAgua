// Desenha, num <canvas>, o mapa de um local num raio de 1 km: base do OpenStreetMap, rede de microdrenagem por
// material (uma cor cada), cursos d'água, outros jardins, escala, norte, legenda e coordenadas. Devolve um PNG.

export const RAIO_M = 1000;
const ZOOM = 16;
const LADO = 1100; // área do mapa, em pixels
const LARG_LEGENDA = 560;
const COR_CURSO = '#1565C0';
const COR_LOCAL = '#00A3E0'; // azul do botão do relatório
// cores bem distintas entre si, sem o azul (que é dos cursos d'água)
const PALETA = ['#D35400', '#16A085', '#C0392B', '#2E7D32', '#AD1457', '#6D4C41', '#F1C40F'];
const COR_OUTROS = '#7F8C8D';

const rad = (g) => (g * Math.PI) / 180;
const mundoPx = (lat, lng, z) => {
  const n = 256 * 2 ** z;
  return [((lng + 180) / 360) * n, ((1 - Math.log(Math.tan(rad(lat)) + 1 / Math.cos(rad(lat))) / Math.PI) / 2) * n];
};
const metrosPorPx = (lat, z) => (156543.03392 * Math.cos(rad(lat))) / 2 ** z;
const distM = (aLat, aLng, bLat, bLng) =>
  Math.hypot((aLat - bLat) * 110540, (aLng - bLng) * 111320 * Math.cos(rad(aLat)));

const secao = (t) => t.diametro ?? (Math.max(t.altura ?? 0, t.largura ?? 0) || null);
function espessura(t) {
  const s = secao(t);
  if (s == null) return 2;
  if (s <= 400) return 2;
  if (s <= 800) return 3.5;
  if (s <= 1200) return 5;
  return 7;
}
const rotuloMaterial = (m) => (m ? String(m).trim() : 'Material não informado');

function carregarTile(z, x, y) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null); // sem a base, o mapa sai só com os dados
    img.src = `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
  });
}

/**
 * dados: { lat, lng, rotulo, rede: [], cursos: [], jardins: [], jardimId }
 * Devolve { dataUrl, largura, altura, resumo } com o resumo do que há em volta (para o texto do PDF).
 */
export async function gerarMapaPng({ lat, lng, rotulo, rede, cursos, jardins, jardimId }) {
  const mpp = metrosPorPx(lat, ZOOM);
  const [cx, cy] = mundoPx(lat, lng, ZOOM);
  const x0 = cx - LADO / 2;
  const y0 = cy - LADO / 2;
  const aPx = (la, lo) => {
    const [x, y] = mundoPx(la, lo, ZOOM);
    return [x - x0, y - y0];
  };
  const raioPx = RAIO_M / mpp;

  const canvas = document.createElement('canvas');
  canvas.width = LADO + LARG_LEGENDA;
  canvas.height = LADO;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // ---- base do mapa (tiles)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, LADO, LADO);
  ctx.clip();
  ctx.fillStyle = '#e8ecf1';
  ctx.fillRect(0, 0, LADO, LADO);
  const tx0 = Math.floor(x0 / 256);
  const tx1 = Math.floor((x0 + LADO) / 256);
  const ty0 = Math.floor(y0 / 256);
  const ty1 = Math.floor((y0 + LADO) / 256);
  const pedidos = [];
  for (let tx = tx0; tx <= tx1; tx++) for (let ty = ty0; ty <= ty1; ty++) pedidos.push(carregarTile(ZOOM, tx, ty).then((img) => ({ img, tx, ty })));
  let comBase = 0;
  for (const { img, tx, ty } of await Promise.all(pedidos)) {
    if (!img) continue;
    comBase += 1;
    ctx.drawImage(img, tx * 256 - x0, ty * 256 - y0);
  }
  ctx.restore();

  // ---- fora do círculo de 1 km: véu claro
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, LADO, LADO);
  ctx.arc(LADO / 2, LADO / 2, raioPx, 0, Math.PI * 2, true);
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.fill('evenodd');
  ctx.restore();

  // ---- o que está dentro do círculo
  const dentro = (la, lo) => distM(lat, lng, la, lo) <= RAIO_M;
  const trechos = rede.filter((t) => t.linha.some(([la, lo]) => distM(lat, lng, la, lo) <= RAIO_M + 150));
  const fios = cursos.filter((c) => c.linha.some(([la, lo]) => distM(lat, lng, la, lo) <= RAIO_M + 150));

  // comprimento e contagem por material (só o que fica dentro do círculo)
  const porMaterial = new Map();
  for (const t of trechos) {
    let compr = 0;
    let algum = false;
    for (let k = 1; k < t.linha.length; k++) {
      const [a, b] = [t.linha[k - 1], t.linha[k]];
      if (dentro((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) {
        compr += distM(a[0], a[1], b[0], b[1]);
        algum = true;
      }
    }
    if (!algum) continue;
    const m = rotuloMaterial(t.material);
    const e = porMaterial.get(m) ?? { material: m, trechos: 0, metros: 0 };
    e.trechos += 1;
    e.metros += compr;
    porMaterial.set(m, e);
  }
  const ordem = [...porMaterial.values()].sort((a, b) => b.metros - a.metros);
  const corDe = new Map();
  ordem.forEach((e, i) => corDe.set(e.material, i < PALETA.length ? PALETA[i] : COR_OUTROS));

  ctx.save();
  ctx.beginPath();
  ctx.arc(LADO / 2, LADO / 2, raioPx, 0, Math.PI * 2);
  ctx.clip(); // linhas só dentro do círculo

  const desenhar = (linha, cor, largura, tracejado) => {
    ctx.beginPath();
    linha.forEach(([la, lo], i) => {
      const [x, y] = aPx(la, lo);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.setLineDash(tracejado ?? []);
    ctx.lineWidth = largura;
    ctx.strokeStyle = cor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.setLineDash([]);
  };

  // cursos primeiro (por baixo da rede)
  let metrosAbertos = 0; // comprimento dentro do raio
  let metrosFechados = 0;
  const nomesCursos = new Map();
  for (const c of fios) {
    const fechado = /FECHADO/i.test(c.tipoCanal ?? '');
    desenhar(c.linha, '#fff', 7);
    desenhar(c.linha, COR_CURSO, 4, fechado ? [10, 7] : null);
    for (let k = 1; k < c.linha.length; k++) {
      const [a, b] = [c.linha[k - 1], c.linha[k]];
      if (!dentro((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue;
      const m = distM(a[0], a[1], b[0], b[1]);
      if (fechado) metrosFechados += m;
      else metrosAbertos += m;
      if (c.nome) nomesCursos.set(c.nome, true);
    }
  }
  for (const t of trechos) {
    const e = espessura(t);
    desenhar(t.linha, '#fff', e + 2.5);
    desenhar(t.linha, corDe.get(rotuloMaterial(t.material)) ?? COR_OUTROS, e);
  }
  ctx.restore();

  // ---- círculo de 1 km
  ctx.save();
  ctx.beginPath();
  ctx.arc(LADO / 2, LADO / 2, raioPx, 0, Math.PI * 2);
  ctx.setLineDash([16, 10]);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#1d2b45';
  ctx.stroke();
  ctx.restore();

  // ---- outros jardins de chuva dentro do círculo
  let outrosDisp = 0;
  let outrosIndisp = 0;
  for (const j of jardins) {
    if (String(j.id) === String(jardimId)) continue;
    const n = j.poligono.length;
    const la = j.poligono.reduce((s, p) => s + p[0], 0) / n;
    const lo = j.poligono.reduce((s, p) => s + p[1], 0) / n;
    if (!dentro(la, lo)) continue;
    const disp = j.disponibilidade === 'Disponível';
    if (disp) outrosDisp += 1;
    else outrosIndisp += 1;
    const [x, y] = aPx(la, lo);
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = disp ? '#6BCB77' : '#FF6B6B';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  }

  // ---- o local do relatório (pino azul)
  {
    const x = LADO / 2;
    const y = LADO / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.45)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - 30, y - 34, x - 30, y - 74, x, y - 74);
    ctx.bezierCurveTo(x + 30, y - 74, x + 30, y - 34, x, y);
    ctx.fillStyle = COR_LOCAL;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, y - 52, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }

  // ---- escala (200 m) e norte
  {
    const barra = 200 / mpp;
    const bx = 36;
    const by = LADO - 40;
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.fillRect(bx - 14, by - 40, barra + 28, 62);
    ctx.fillStyle = '#1d2b45';
    ctx.fillRect(bx, by, barra, 6);
    ctx.fillRect(bx, by - 8, 3, 14);
    ctx.fillRect(bx + barra - 3, by - 8, 3, 14);
    ctx.font = '600 22px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('200 m', bx + barra / 2, by - 14);
    ctx.textAlign = 'left';

    const nx = LADO - 56;
    const ny = 78;
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.beginPath();
    ctx.arc(nx, ny, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d2b45';
    ctx.beginPath();
    ctx.moveTo(nx, ny - 28);
    ctx.lineTo(nx + 12, ny + 12);
    ctx.lineTo(nx, ny + 4);
    ctx.lineTo(nx - 12, ny + 12);
    ctx.closePath();
    ctx.fill();
    ctx.font = '700 20px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', nx, ny + 32);
    ctx.textAlign = 'left';
  }

  // moldura do mapa
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#1d2b45';
  ctx.strokeRect(1.5, 1.5, LADO - 3, LADO - 3);

  // ---- legenda (painel à direita)
  {
    const px = LADO + 28;
    let y = 50;
    const titulo = (t) => {
      ctx.font = '700 28px Helvetica, Arial, sans-serif';
      ctx.fillStyle = '#1d2b45';
      ctx.fillText(t, px, y);
      y += 14;
    };
    const texto = (t, tam = 22, cor = '#333', negrito = false) => {
      ctx.font = `${negrito ? '700 ' : ''}${tam}px Helvetica, Arial, sans-serif`;
      ctx.fillStyle = cor;
      // quebra simples por largura
      const maxW = LARG_LEGENDA - 56;
      let linha = '';
      for (const p of String(t).split(' ')) {
        const tentativa = linha ? `${linha} ${p}` : p;
        if (ctx.measureText(tentativa).width > maxW && linha) {
          y += tam + 6;
          ctx.fillText(linha, px, y);
          linha = p;
        } else linha = tentativa;
      }
      y += tam + 6;
      ctx.fillText(linha, px, y);
    };
    const item = (desenho, t, extra) => {
      y += 12;
      desenho(px, y + 6);
      ctx.font = '22px Helvetica, Arial, sans-serif';
      ctx.fillStyle = '#222';
      const ox = px + 74;
      const maxW = LARG_LEGENDA - 56 - 74;
      let linha = '';
      let primeira = true;
      for (const p of String(t).split(' ')) {
        const tentativa = linha ? `${linha} ${p}` : p;
        if (ctx.measureText(tentativa).width > maxW && linha) {
          y += primeira ? 22 : 28;
          ctx.fillText(linha, ox, y);
          primeira = false;
          linha = p;
        } else linha = tentativa;
      }
      y += primeira ? 22 : 28;
      ctx.fillText(linha, ox, y);
      if (extra) {
        ctx.font = '18px Helvetica, Arial, sans-serif';
        ctx.fillStyle = '#666';
        y += 24;
        ctx.fillText(extra, ox, y);
      }
      y += 8;
    };
    const linhaAmostra = (cor, larg, trac) => (x, yy) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.lineTo(x + 56, yy);
      ctx.setLineDash(trac ?? []);
      ctx.lineWidth = larg;
      ctx.strokeStyle = cor;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    };
    const bolinha = (cor) => (x, yy) => {
      ctx.beginPath();
      ctx.arc(x + 28, yy, 9, 0, Math.PI * 2);
      ctx.fillStyle = cor;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    };

    titulo('Legenda');
    y += 6;
    texto('Rede de microdrenagem, por material (metros dentro do raio):', 20, '#555');
    y += 4;
    if (!ordem.length) item(linhaAmostra('#bbb', 3), 'Sem rede cadastrada neste raio');
    ordem.slice(0, 6).forEach((e, i) => {
      const cor = i < PALETA.length ? PALETA[i] : COR_OUTROS;
      item(linhaAmostra(cor, 5), e.material, `${Math.round(e.metros).toLocaleString('pt-BR')} m · ${e.trechos} trecho(s)`);
    });
    if (ordem.length > 6) {
      const resto = ordem.slice(6);
      item(linhaAmostra(COR_OUTROS, 5), `Outros materiais (${resto.length})`, `${Math.round(resto.reduce((s, e) => s + e.metros, 0)).toLocaleString('pt-BR')} m`);
    }
    y += 4;
    texto('Espessura do traço = seção do tubo: fina (até 400 mm), média (até 800), grossa (até 1200), muito grossa (acima).', 18, '#666');

    y += 18;
    texto("Cursos d'água:", 20, '#555');
    item(linhaAmostra(COR_CURSO, 5), `Curso d'água aberto (${Math.round(metrosAbertos).toLocaleString('pt-BR')} m)`);
    item(linhaAmostra(COR_CURSO, 5, [10, 7]), `Canal fechado, enterrado (${Math.round(metrosFechados).toLocaleString('pt-BR')} m)`);

    y += 18;
    texto('Jardins de chuva:', 20, '#555');
    item(bolinha(COR_LOCAL), `Local deste relatório${rotulo ? ` (${rotulo})` : ''}`);
    item(bolinha('#6BCB77'), `Outros jardins disponíveis (${outrosDisp})`);
    item(bolinha('#FF6B6B'), `Outros jardins indisponíveis (${outrosIndisp})`);
    y += 12;
    item(
      (x, yy) => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x + 28, yy, 22, 0, Math.PI * 2);
        ctx.setLineDash([8, 5]);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#1d2b45';
        ctx.stroke();
        ctx.restore();
      },
      'Raio de 1 km em volta do local',
    );

    // coordenadas e fonte, no pé do painel
    let yb = LADO - 176;
    ctx.fillStyle = '#1d2b45';
    ctx.font = '700 22px Helvetica, Arial, sans-serif';
    ctx.fillText('Coordenadas do local', px, yb);
    ctx.font = '22px Helvetica, Arial, sans-serif';
    ctx.fillStyle = '#222';
    yb += 30;
    ctx.fillText(`Latitude  ${lat.toFixed(6)}`, px, yb);
    yb += 28;
    ctx.fillText(`Longitude ${lng.toFixed(6)}`, px, yb);
    yb += 34;
    ctx.font = '16px Helvetica, Arial, sans-serif';
    ctx.fillStyle = '#666';
    ctx.fillText('Dados oficiais: Prefeitura de Belo Horizonte', px, yb);
    yb += 20;
    ctx.fillText('Portal de Dados Abertos (dados.pbh.gov.br)', px, yb);
    yb += 22;
    ctx.fillText(comBase ? 'Mapa base: © contribuidores do OpenStreetMap' : 'Mapa base indisponível no momento da geração', px, yb);
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    largura: canvas.width,
    altura: canvas.height,
    resumo: {
      materiais: ordem,
      trechos: ordem.reduce((s, e) => s + e.trechos, 0),
      metrosRede: ordem.reduce((s, e) => s + e.metros, 0),
      metrosAbertos,
      metrosFechados,
      nomesCursos: [...nomesCursos.keys()],
      outrosDisp,
      outrosIndisp,
      comBase: comBase > 0,
    },
  };
}
