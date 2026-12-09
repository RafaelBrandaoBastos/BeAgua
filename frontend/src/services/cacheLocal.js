/*
 * Cópia dos dados do mapa (jardins, rede, cursos d'água) no localStorage, para abrir o mapa sem baixar tudo de novo.
 * A rede e os cursos têm ~5 milhões de caracteres juntos, perto do limite do localStorage (~5 MB), então o JSON
 * é comprimido (gzip) antes de guardar. Se o navegador não comprimir ou o armazenamento estiver cheio/bloqueado,
 * nada é guardado e o site segue funcionando (só baixa de novo na próxima abertura).
 */
const PREFIXO = 'beagua:dados:';

/** Confere só se existe (sem ler nem descomprimir). */
export function temCache(nome) {
  try {
    return localStorage.getItem(PREFIXO + nome) !== null;
  } catch {
    return false;
  }
}

export function removerCache(nome) {
  try {
    localStorage.removeItem(PREFIXO + nome);
  } catch {
    /* armazenamento bloqueado */
  }
}

async function comprimir(texto) {
  const fluxo = new Blob([texto]).stream().pipeThrough(new CompressionStream('gzip'));
  const blob = await new Response(fluxo).blob();
  const url = await new Promise((ok, falha) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => falha(r.error);
    r.readAsDataURL(blob);
  });
  return url.slice(url.indexOf(',') + 1); // base64 sem o cabeçalho "data:...;base64,"
}

async function descomprimir(base64) {
  const blob = await (await fetch(`data:application/octet-stream;base64,${base64}`)).blob();
  return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

/** Devolve os dados guardados ou null (inexistente, corrompido ou sem suporte); dado ruim é apagado. */
export async function lerCache(nome) {
  try {
    const guardado = localStorage.getItem(PREFIXO + nome);
    if (guardado === null) return null;
    return JSON.parse(await descomprimir(guardado));
  } catch {
    removerCache(nome);
    return null;
  }
}

export async function gravarCache(nome, dados) {
  try {
    localStorage.setItem(PREFIXO + nome, await comprimir(JSON.stringify(dados)));
  } catch {
    removerCache(nome); /* cheio, bloqueado ou sem compressão: segue sem guardar */
  }
}
