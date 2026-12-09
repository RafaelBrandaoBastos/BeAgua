import fs from 'node:fs/promises';
import path from 'node:path';
import proj4 from 'proj4';
import { DATASETS } from '../config/index.js';
import { csvMaisRecente } from './dadosService.js';

// SIRGAS 2000 / UTM zona 23S (EPSG:31983), usado pela PBH
const UTM = '+proj=utm +zone=23 +south +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs';

const arredonda = (n) => Math.round(n * 1e6) / 1e6; // ~0,1 m: reduz muito o JSON da rede

// "x y, x y, ..." -> [[lat, lng], ...]
function converterPares(texto) {
  return texto.split(',').map((par) => {
    const [x, y] = par.trim().split(/\s+/).map(Number);
    const [lng, lat] = proj4(UTM, 'WGS84', [x, y]);
    return [arredonda(lat), arredonda(lng)];
  });
}

function parsePolygon(wkt) {
  const m = /POLYGON\s*\(\((.+?)\)\)/i.exec(wkt || '');
  return m ? converterPares(m[1]) : null;
}

function parseLine(wkt) {
  const m = /^\s*LINESTRING\s*\((.+)\)\s*$/i.exec(wkt || '');
  return m ? converterPares(m[1]) : null;
}

// POLYGON ou MULTIPOLYGON -> [polígono][anel][[lat, lng]] (o 1º anel é o contorno, os outros são buracos)
function parsePoligonos(wkt) {
  const m = /^\s*(MULTI)?POLYGON\s*\((.+)\)\s*$/is.exec(wkt || '');
  if (!m) return null;
  const pedacos = m[1]
    ? m[2].split(/\)\)\s*,\s*\(\(/).map((p) => p.replace(/^\s*\(\(/, '').replace(/\)\)\s*$/, ''))
    : [m[2].replace(/^\s*\(/, '').replace(/\)\s*$/, '')];
  return pedacos.map((p) => p.split(/\)\s*,\s*\(/).map(converterPares));
}

const num = (v) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

// Lê o CSV mais recente da pasta do dataset e converte cada linha com `converter`.
// Guarda em memória por arquivo+data de modificação (a rede tem ~15 mil linhas).
const cache = new Map();

async function carregarAtual(ds, converter) {
  let nomes = [];
  try {
    nomes = await fs.readdir(ds.pasta);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  const nome = csvMaisRecente(nomes);
  if (!nome) return { arquivo: null, itens: [] };

  const caminho = path.join(ds.pasta, nome);
  const { mtimeMs } = await fs.stat(caminho);
  const chave = `${ds.id}:${nome}:${mtimeMs}`;
  if (cache.has(ds.id) && cache.get(ds.id).chave === chave) return cache.get(ds.id).valor;

  const texto = (await fs.readFile(caminho, 'utf8')).replace(/^﻿/, '');
  const [cab, ...linhas] = texto.split(/\r?\n/).filter(Boolean);
  const cols = cab.split(';');
  // GEOMETRIA não contém ';', então split simples é seguro
  const itens = linhas
    .map((l) => {
      const v = l.split(';');
      return converter(Object.fromEntries(cols.map((c, i) => [c, v[i]])));
    })
    .filter(Boolean);

  const valor = { arquivo: nome, itens };
  cache.set(ds.id, { chave, valor });
  return valor;
}

export const mapaAtual = () =>
  carregarAtual(DATASETS.jardins, (r) => {
    const poligono = parsePolygon(r.GEOMETRIA);
    if (!poligono) return null;
    return {
      id: r.ID_PROGRAMA_ADOTE_JARDIM_CHUVA,
      endereco: `${r.TIPO_LOGRADOURO} ${r.NOME_LOGRADOURO}, ${r.NUMERO}`,
      bairro: r.BAIRRO,
      regional: r.REGIONAL,
      area: r.AREA_INTERNA,
      disponibilidade: r.DISPONIBILIDADE,
      poligono,
    };
  });

// texto livre da PBH: vazio vira null; o resto é aparado e padronizado em maiúsculas
const texto = (v) => (v?.trim() ? v.trim().toUpperCase() : null);

// A classificação vem com variações ("Córrego"/"CORREGO", "DRENO", "DR PLUVIAL", "1"): junta no que importa
const SINONIMOS = { DRENO: 'DRENAGEM', 'DR PLUVIAL': 'DRENAGEM' };
function classificar(v) {
  const t = texto(v)?.normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (!t || /^\d+$/.test(t)) return null; // vazio ou código numérico sem significado
  return SINONIMOS[t] ?? t;
}

export const cursosAtual = () =>
  carregarAtual(DATASETS.cursos, (r) => {
    const linha = parseLine(r.GEOMETRIA);
    if (!linha) return null;
    return {
      id: r.ID_CURDG,
      nome: r.NOME?.trim() || null,
      tipoCanal: texto(r.TIPO_CANAL),
      classificacao: classificar(r.CLASSIF_HIDROLOGICA),
      app: num(r.APP),
      codigoFlorestal: r.CODIGO_FLORESTAL?.trim() || null,
      linha,
    };
  });

export const bairrosAtual = () =>
  carregarAtual(DATASETS.bairros, (r) => {
    const poligonos = parsePoligonos(r.GEOMETRIA);
    if (!poligonos) return null;
    return {
      id: r.ID,
      nome: r.NOME?.trim(),
      areaKm2: num(r.AREA_KM2),
      poligonos,
    };
  });

export const redeAtual = () =>
  carregarAtual(DATASETS.rede, (r) => {
    const linha = parseLine(r.GEOMETRIA);
    if (!linha) return null;
    return {
      id: r.ID_REDE_MICRODRENAGEM,
      material: r.MATERIAL || null,
      diametro: num(r.DIAMETRO),
      altura: num(r.ALTURA),
      largura: num(r.LARGURA),
      comprimento: num(r.COMPRIMENTO),
      linha,
    };
  });
