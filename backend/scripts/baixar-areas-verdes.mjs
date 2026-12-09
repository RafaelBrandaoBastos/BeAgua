// Gera backend/geodados/areas_verdes.json: matas, florestas e reservas naturais de Belo Horizonte, do OpenStreetMap (Overpass).
// Rodar só quando quiser atualizar o arquivo (leva cerca de 1 minuto): node scripts/baixar-areas-verdes.mjs
// O arquivo vai junto no git; o servidor só o lê, então a análise não depende do Overpass em tempo de uso.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CAIXA = '-20.06,-44.07,-19.77,-43.85'; // sul, oeste, norte, leste: cobre Belo Horizonte
const FILTROS = ['["natural"="wood"]', '["landuse"="forest"]', '["leisure"="nature_reserve"]'];
const consulta = `[out:json][timeout:120];(${FILTROS.flatMap((f) => [`way${f}(${CAIXA});`, `relation${f}(${CAIXA});`]).join('')});out geom;`;

// o Overpass é público e às vezes responde 502/504: tenta de novo e alterna entre servidores espelho
const SERVIDORES = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
let res = null;
for (let n = 0; n < 6 && !res?.ok; n++) {
  const url = SERVIDORES[n % SERVIDORES.length];
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'User-Agent': 'BeAgua/1.0 (projeto academico)', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ data: consulta }),
      signal: AbortSignal.timeout(180000),
    });
  } catch (e) {
    res = null;
  }
  if (!res?.ok) {
    console.log(`tentativa ${n + 1} falhou (${url}: ${res ? 'HTTP ' + res.status : 'sem resposta'}); aguardando...`);
    await new Promise((r) => setTimeout(r, 8000));
  }
}
if (!res?.ok) throw new Error('Overpass indisponível: tente de novo mais tarde.');
const { elements } = await res.json();

const arred = (g) => g.map((p) => [Math.round(p.lat * 1e5) / 1e5, Math.round(p.lon * 1e5) / 1e5]);
const igual = (a, b) => a[0] === b[0] && a[1] === b[1];

// junta pedaços de linha (ways) em anéis fechados
function montarAneis(linhas) {
  const resto = linhas.filter((l) => l.length > 1).map((l) => l.slice());
  const aneis = [];
  while (resto.length) {
    let anel = resto.shift();
    let mudou = true;
    while (mudou && !igual(anel[0], anel.at(-1))) {
      mudou = false;
      for (let i = 0; i < resto.length; i++) {
        const w = resto[i];
        if (igual(anel.at(-1), w[0])) anel = anel.concat(w.slice(1));
        else if (igual(anel.at(-1), w.at(-1))) anel = anel.concat(w.slice(0, -1).reverse());
        else if (igual(anel[0], w.at(-1))) anel = w.concat(anel.slice(1));
        else if (igual(anel[0], w[0])) anel = w.slice().reverse().concat(anel.slice(1));
        else continue;
        resto.splice(i, 1);
        mudou = true;
        break;
      }
    }
    if (igual(anel[0], anel.at(-1)) && anel.length >= 4) aneis.push(anel);
  }
  return aneis;
}

const dentro = ([la, ln], anel) => {
  let d = false;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [yi, xi] = anel[i];
    const [yj, xj] = anel[j];
    if (xi > ln !== xj > ln && la < ((yj - yi) * (ln - xi)) / (xj - xi) + yi) d = !d;
  }
  return d;
};

// formato: lista de polígonos; cada um é [anel externo, ...buracos], com pontos [lat, lng]
const poligonos = [];
for (const e of elements) {
  if (e.type === 'way' && e.geometry) {
    const [anel] = montarAneis([arred(e.geometry)]);
    if (anel) poligonos.push([anel]);
  } else if (e.type === 'relation') {
    const linhas = (papel) => (e.members ?? []).filter((m) => m.type === 'way' && m.role === papel && m.geometry).map((m) => arred(m.geometry));
    const externos = montarAneis(linhas('outer'));
    const buracos = montarAneis(linhas('inner'));
    for (const ext of externos) poligonos.push([ext, ...buracos.filter((b) => dentro(b[0], ext))]);
  }
}

const destino = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../geodados/areas_verdes.json');
await fs.mkdir(path.dirname(destino), { recursive: true });
await fs.writeFile(destino, JSON.stringify({ fonte: 'OpenStreetMap (Overpass)', geradoEm: new Date().toISOString().slice(0, 10), poligonos }));
console.log(`${poligonos.length} áreas verdes gravadas em ${destino}`);
