export const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

/*
 * Sessão do usuário. O login é feito pelo servidor, que devolve { accessToken, refreshToken, expiraEm }.
 * Ficam no localStorage (a sessão sobrevive ao fechar a aba). A chave de IA NÃO passa por aqui: fica só no servidor.
 */
const ARMAZEM = 'beagua.sessao';
export const EVENTO_SESSAO = 'beagua:sessao';

export function lerSessao() {
  try {
    return JSON.parse(localStorage.getItem(ARMAZEM) || 'null');
  } catch {
    return null;
  }
}

export function guardarSessao(s) {
  try {
    localStorage.setItem(ARMAZEM, JSON.stringify(s));
  } catch {
    /* armazenamento bloqueado: a sessão vale só até recarregar */
  }
  memoria = s;
}

export function limparSessao() {
  try {
    localStorage.removeItem(ARMAZEM);
  } catch {
    /* nada a fazer */
  }
  memoria = null;
  window.dispatchEvent(new Event(EVENTO_SESSAO));
}

let memoria = lerSessao();
let renovando = null;

async function renovar() {
  const atual = memoria ?? lerSessao();
  if (!atual?.refreshToken) throw new Error('sem sessão');
  renovando ??= (async () => {
    try {
      const res = await fetch(`${BASE_URL}/auth/renovar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: atual.refreshToken }),
      });
      if (!res.ok) throw new Error('sessão expirada');
      const nova = await res.json();
      guardarSessao(nova);
      return nova;
    } finally {
      renovando = null;
    }
  })();
  return renovando;
}

/** fetch com o token da sessão. Se o servidor responder 401, renova o token uma vez e repete; se não der, encerra a sessão. */
export async function apiFetch(url, opcoes = {}) {
  const enviar = (s) => fetch(url, { ...opcoes, headers: { ...opcoes.headers, ...(s ? { Authorization: `Bearer ${s.accessToken}` } : {}) } });
  let s = memoria ?? lerSessao();
  if (s && s.expiraEm && s.expiraEm * 1000 < Date.now() + 15_000) {
    try {
      s = await renovar();
    } catch {
      limparSessao();
    }
  }
  let res = await enviar(s);
  if (res.status === 401 && s) {
    try {
      res = await enviar(await renovar());
    } catch {
      limparSessao();
    }
  }
  return res;
}
