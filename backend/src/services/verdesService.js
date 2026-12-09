import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/*
 * Áreas verdes (matas, florestas e reservas naturais) de Belo Horizonte, do OpenStreetMap.
 * O arquivo backend/geodados/areas_verdes.json vai junto no git (gerado por scripts/baixar-areas-verdes.mjs),
 * então a análise não depende de nenhum serviço externo. Sem o arquivo, não há áreas verdes a evitar.
 * Formato: lista de polígonos; cada um é [anel externo, ...buracos], com pontos [lat, lng].
 */
const ARQUIVO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../geodados/areas_verdes.json');

let cache = null;

export async function areasVerdes() {
  cache ??= fs
    .readFile(ARQUIVO, 'utf8')
    .then((t) => JSON.parse(t).poligonos ?? [])
    .catch(() => []);
  return cache;
}
