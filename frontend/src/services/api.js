import { BASE_URL, apiFetch, guardarSessao, limparSessao } from './sessao.js';

export async function getHealth() {
  const res = await apiFetch(`${BASE_URL}/health`);
  if (!res.ok) throw new Error('Falha na API');
  return res.json();
}

export async function getDados() {
  const res = await apiFetch(`${BASE_URL}/dados`);
  if (!res.ok) throw new Error('Falha ao listar dados');
  return res.json();
}

export async function getMapa() {
  const res = await apiFetch(`${BASE_URL}/dados/mapa`);
  if (!res.ok) throw new Error('Falha ao carregar o mapa');
  return res.json();
}

export async function getRede() {
  const res = await apiFetch(`${BASE_URL}/dados/rede`);
  if (!res.ok) throw new Error('Falha ao carregar a rede de microdrenagem');
  return res.json();
}

export async function getCursos() {
  const res = await apiFetch(`${BASE_URL}/dados/cursos`);
  if (!res.ok) throw new Error("Falha ao carregar os cursos d'água");
  return res.json();
}

export async function getBairros() {
  const res = await apiFetch(`${BASE_URL}/dados/bairros`);
  if (!res.ok) throw new Error('Falha ao carregar os bairros');
  return res.json();
}

export async function getAnaliseInfo() {
  const res = await apiFetch(`${BASE_URL}/analise/info`);
  if (!res.ok) throw new Error('Falha ao carregar as informações da análise');
  return res.json();
}

// `chave` (opcional): truthy = usar a IA com a chave salva na conta (o servidor a lê; ela não passa pelo navegador)
// `tentativa` (opcional): pede uma única chamada à IA; quem repete é o navegador, que avisa o usuário a cada vez
export async function getAnaliseJardins(bairroId, chave, tentativa) {
  const extra = tentativa == null ? '' : `&tentativa=${tentativa}`;
  const res = await apiFetch(`${BASE_URL}/analise/jardins?bairro=${encodeURIComponent(bairroId)}${chave ? '&ia=1' : ''}${extra}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.erro || 'Falha ao analisar o bairro');
  return body;
}

// Confere a chave de IA com um pedido mínimo ao provedor: a digitada (ainda não salva) ou, sem argumento, a da conta.
// Resolve { ok, modelo?, provedor?, erro? }
export async function testarChaveIA(chave) {
  const res = await apiFetch(`${BASE_URL}/analise/testar-chave`, { method: 'POST', headers: chave ? { 'x-ia-chave': chave } : {} });
  const body = await res.json().catch(() => ({}));
  if (!res.ok && body.ok === undefined) {
    throw new Error(
      `Falha ao testar a chave (resposta HTTP ${res.status} do servidor). Reinicie o backend e confira se a rota /api/analise/testar-chave existe.`,
    );
  }
  return body;
}

export async function atualizarDados() {
  const res = await apiFetch(`${BASE_URL}/dados/atualizar`, { method: 'POST' });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.erro || 'Falha ao atualizar dados');
  return body;
}

// CEP -> posição aproximada { lat, lng, nome, cep, rua, bairro } (o backend consulta serviços de CEP e de mapas)
export async function geocodificarEndereco(cep) {
  const res = await apiFetch(`${BASE_URL}/analise/geocodificar?cep=${encodeURIComponent(cep)}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.erro || 'Falha ao buscar o CEP');
  return body;
}

// Mesmos critérios da análise de bairro, aplicados a um ponto (o endereço). `chave` e `tentativa` como em getAnaliseJardins.
export async function getAnaliseEndereco(lat, lng, chave, tentativa) {
  const extra = tentativa == null ? '' : `&tentativa=${tentativa}`;
  const res = await apiFetch(`${BASE_URL}/analise/endereco?lat=${lat}&lng=${lng}${chave ? '&ia=1' : ''}${extra}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.erro || 'Falha ao analisar o endereço');
  return body;
}

// Relatório de um local escrito pela IA (chave do usuário). Uma tentativa por chamada; o erro traz `transitorio` se vale repetir.
export async function getRelatorio(alvo, _chave, tentativa = 0) {
  const q = new URLSearchParams({ lat: String(alvo.lat), lng: String(alvo.lng), tentativa: String(tentativa) });
  if (alvo.jardimId) q.set('jardim', String(alvo.jardimId));
  const res = await apiFetch(`${BASE_URL}/analise/relatorio?${q}`, );
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(body.erro || 'Falha ao gerar o relatório');
    e.transitorio = Boolean(body.transitorio);
    throw e;
  }
  return body;
}

// ---------- login e conta ----------

async function pedir(caminho, metodo, corpo, autenticado = true) {
  const opcoes = { method: metodo, headers: corpo ? { 'Content-Type': 'application/json' } : {}, body: corpo ? JSON.stringify(corpo) : undefined };
  let res;
  try {
    res = await (autenticado ? apiFetch : fetch)(`${BASE_URL}${caminho}`, opcoes);
  } catch {
    throw new Error('Não foi possível falar com o servidor. Verifique se o backend está no ar.');
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.erro || 'Algo deu errado. Tente de novo.');
  return body;
}

export async function entrar(identificador, senha) {
  guardarSessao(await pedir('/auth/entrar', 'POST', { identificador, senha }, false));
}

export const criarConta = (dados) => pedir('/auth/criar-conta', 'POST', dados, false);
export const usuarioDisponivel = (u) => pedir(`/auth/usuario-disponivel?usuario=${encodeURIComponent(u)}`, 'GET', null, false);
export const esqueciSenha = (identificador) => pedir('/auth/esqueci-senha', 'POST', { identificador }, false);
export const redefinirSenha = (dados) => pedir('/auth/redefinir-senha', 'POST', dados, false);
export const sair = limparSessao;

export const getConta = () => pedir('/conta', 'GET');
export const salvarUsuario = (usuario) => pedir('/conta', 'PATCH', { usuario });
export const salvarFoto = (foto) => pedir('/conta/foto', 'PUT', { foto });
export const removerFoto = () => pedir('/conta/foto', 'DELETE');
export const trocarSenha = (senhaAtual, novaSenha) => pedir('/conta/senha', 'PUT', { senhaAtual, novaSenha });
export const salvarChaveConta = (chave) => pedir('/conta/chave-ia', 'PUT', { chave });
export const removerChaveConta = () => pedir('/conta/chave-ia', 'DELETE');
