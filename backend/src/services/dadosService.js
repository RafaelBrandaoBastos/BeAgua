import fs from 'node:fs/promises';
import path from 'node:path';
import { DATASETS, HEADERS } from '../config/index.js';

// O portal da PBH às vezes "trava" sem responder (até um arquivo de 12 KB já levou 15 s) e, outras vezes, é só lento
// (1 MB em ~15 s). Por isso são dois prazos: se o servidor não começa a responder em 8 s, desiste e tenta de novo; depois
// que ele responde, deixa até 45 s para o arquivo chegar inteiro.
const TENTATIVAS = 4;
const PRAZO_RESPOSTA_MS = 8000;
const PRAZO_CORPO_MS = 45000;

async function baixar(url, comoTexto = false) {
  let ultimo;
  for (let n = 1; n <= TENTATIVAS; n++) {
    const ctrl = new AbortController();
    let timer = setTimeout(() => ctrl.abort(), PRAZO_RESPOSTA_MS);
    try {
      const res = await fetch(url, { headers: HEADERS, signal: ctrl.signal });
      clearTimeout(timer);
      timer = setTimeout(() => ctrl.abort(), PRAZO_CORPO_MS);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return comoTexto ? await res.text() : Buffer.from(await res.arrayBuffer());
    } catch (e) {
      ultimo = e.name === 'AbortError' ? new Error('O portal da PBH não respondeu a tempo.') : e;
      if (n < TENTATIVAS) await new Promise((r) => setTimeout(r, 300 * n));
    } finally {
      clearTimeout(timer);
    }
  }
  throw ultimo;
}

// Captura links .csv/.pdf da página, absolutos e sem duplicatas (ordem mantida)
export async function listarLinks(urlPagina) {
  const html = await baixar(urlPagina, true);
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
  if (!recente) throw new Error('Nenhum arquivo CSV foi encontrado no HTML da página.');
  // só o CSV mais recente interessa ao app; os PDFs de documentação não são lidos por ninguém e travavam a atualização
  const links = todos.filter((u) => nomeDoArquivo(u) === recente);
  // os arquivos do dataset baixam ao mesmo tempo; a falha de um não impede os outros
  const resultados = await Promise.all(
    links.map(async (url) => {
      let nome = url;
      try {
        nome = nomeDoArquivo(url);
        const novo = await baixar(url);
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
      if (nome !== recente) { // CSVs antigos e PDFs de atualizações anteriores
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
        itens.push({ datasetId: ds.id, dataset: ds.nome, nome, tamanho: st.size, modificadoEm: st.mtime.toISOString() });
      }
    }
  }
  return itens.sort((a, b) => a.dataset.localeCompare(b.dataset) || a.nome.localeCompare(b.nome));
}
