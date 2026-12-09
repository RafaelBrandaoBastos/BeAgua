import fs from 'node:fs/promises';
import path from 'node:path';
import { DATASETS, HEADERS, TIMEOUT_MS } from '../config/index.js';

async function fetchComTimeout(url) {
  const res = await fetch(url, {
    headers: HEADERS,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}

// Captura links .csv/.pdf da página, absolutos e sem duplicatas (ordem mantida)
export async function listarLinks(urlPagina) {
  const html = await (await fetchComTimeout(urlPagina)).text();
  const brutos = [...html.matchAll(/href=["']([^"']+\.(?:csv|pdf))["']/gi)].map((m) => m[1]);
  const links = [...new Set(brutos.map((l) => new URL(l, urlPagina).href))];
  if (links.length === 0) {
    throw new Error('Nenhum arquivo CSV ou PDF foi encontrado no HTML da página.');
  }
  return links;
}

const ehCsv = (nome) => nome.toLowerCase().endsWith('.csv');

// Os CSVs começam com a data (AAAAMMDD), então o maior nome é o mais recente
export function csvMaisRecente(nomes) {
  return nomes.filter(ehCsv).sort().at(-1) ?? null;
}

function nomeDoArquivo(url) {
  // basename evita path traversal via nomes como "..%2F..%2Fx"
  return path.basename(decodeURIComponent(new URL(url).pathname));
}

async function lerSeExiste(caminho) {
  try {
    return await fs.readFile(caminho);
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

/**
 * Atualiza um dataset. Baixa só o CSV mais recente (e os demais arquivos, como o PDF).
 * Para cada arquivo:
 *  - não existe localmente -> salva ("novo")
 *  - existe e é diferente  -> apaga o antigo e grava o novo ("atualizado")
 *  - existe e é idêntico   -> não faz nada ("inalterado")
 * CSVs antigos da pasta são removidos se o mais recente foi salvo com sucesso.
 */
async function atualizarDataset(ds) {
  await fs.mkdir(ds.pasta, { recursive: true });
  const todos = await listarLinks(ds.url);
  const recente = csvMaisRecente(todos.map(nomeDoArquivo));
  const links = todos.filter((u) => !ehCsv(nomeDoArquivo(u)) || nomeDoArquivo(u) === recente);
  // os arquivos do dataset baixam ao mesmo tempo; a falha de um não impede os outros
  const resultados = await Promise.all(
    links.map(async (url) => {
      let nome = url;
      try {
        nome = nomeDoArquivo(url);
        const novo = Buffer.from(await (await fetchComTimeout(url)).arrayBuffer());
        const caminho = path.join(ds.pasta, nome);
        const antigo = await lerSeExiste(caminho);

        let status;
        if (antigo === null) {
          await fs.writeFile(caminho, novo);
          status = 'novo';
        } else if (!antigo.equals(novo)) {
          await fs.unlink(caminho);
          await fs.writeFile(caminho, novo);
          status = 'atualizado';
        } else {
          status = 'inalterado';
        }
        return { nome, status };
      } catch (e) {
        return { nome, status: 'erro', erro: e.message };
      }
    }),
  );

  const okRecente = resultados.some((r) => r.nome === recente && r.status !== 'erro');
  if (okRecente) {
    for (const nome of await fs.readdir(ds.pasta)) {
      if (ehCsv(nome) && nome !== recente) {
        await fs.unlink(path.join(ds.pasta, nome));
        resultados.push({ nome, status: 'removido' });
      }
    }
  }

  return resultados.map((r) => ({ dataset: ds.id, ...r }));
}

/** Atualiza todos os datasets; a falha de um não impede o outro. */
export async function atualizarDados() {
  const resultados = [];
  const falhas = [];

  // os datasets também são atualizados ao mesmo tempo (antes, um depois do outro)
  const porDataset = await Promise.allSettled(Object.values(DATASETS).map(atualizarDataset));
  Object.values(DATASETS).forEach((ds, i) => {
    const r = porDataset[i];
    if (r.status === 'fulfilled') resultados.push(...r.value);
    else {
      falhas.push(r.reason);
      resultados.push({ dataset: ds.id, nome: ds.nome, status: 'erro', erro: r.reason.message });
    }
  });
  if (falhas.length === Object.keys(DATASETS).length) throw falhas[0];

  const conta = (s) => resultados.filter((r) => r.status === s).length;
  return {
    total: resultados.length - conta('removido'),
    novos: conta('novo'),
    atualizados: conta('atualizado'),
    inalterados: conta('inalterado'),
    removidos: conta('removido'),
    erros: conta('erro'),
    resultados,
  };
}

export async function listarArquivos() {
  const itens = [];
  for (const ds of Object.values(DATASETS)) {
    await fs.mkdir(ds.pasta, { recursive: true });
    for (const nome of await fs.readdir(ds.pasta)) {
      const st = await fs.stat(path.join(ds.pasta, nome));
      if (st.isFile()) {
        itens.push({ dataset: ds.nome, nome, tamanho: st.size, modificadoEm: st.mtime.toISOString() });
      }
    }
  }
  return itens.sort((a, b) => a.dataset.localeCompare(b.dataset) || a.nome.localeCompare(b.nome));
}
