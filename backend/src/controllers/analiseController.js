import { analisarBairro, analisarEndereco, chaveValida, erroTransitorio, gerarRelatorio, infoAnalise, testarChave } from '../services/analiseService.js';
import { geocodificar } from '../services/geocodeService.js';
import { lerChaveIA } from '../services/usuariosService.js';

// A chave de IA fica cifrada na conta do usuário; aqui ela é lida só para esta requisição e nunca volta ao navegador.
const SEM_CHAVE = 'Salve sua chave de IA em Configurações para usar a IA.';

export function info(req, res) {
  res.json(infoAnalise());
}

// Botão "Testar chave" de Configurações: testa a chave digitada (cabeçalho, não é guardada) ou, se não houver, a salva na conta.
export async function testar(req, res) {
  const chave = req.get('x-ia-chave') || (await lerChaveIA(req.usuario.id)) || '';
  if (!chaveValida(chave)) {
    return res.status(400).json({ ok: false, erro: 'A chave informada não parece válida (sem espaços, com pelo menos 8 caracteres).' });
  }
  res.set('Cache-Control', 'no-store');
  try {
    res.json(await testarChave(chave));
  } catch (e) {
    res.status(500).json({ ok: false, erro: `Erro inesperado no servidor: ${e.message}` });
  }
}

// ?ia=1 pede o texto da IA com a chave salva na conta do usuário.
export async function jardins(req, res) {
  const { bairro } = req.query;
  if (!bairro) return res.status(400).json({ erro: 'Informe o bairro (?bairro=ID).' });

  let chave = '';
  try {
    if (req.query.ia) {
      chave = (await lerChaveIA(req.usuario.id)) || '';
      if (!chave) return res.status(400).json({ erro: SEM_CHAVE });
    }
    res.set('Cache-Control', 'no-store'); // a resposta pode ter sido gerada com a chave de alguém
    const t = Number.parseInt(String(req.query.tentativa ?? ''), 10);
    res.json(await analisarBairro(String(bairro), chave, Number.isInteger(t) && t >= 0 && t < 10 ? t : null));
  } catch (e) {
    res.status(e.status || 500).json({ erro: e.message });
  }
}

// endereço digitado -> coordenadas (consulta um serviço externo de endereços)
export async function geocodificarEndereco(req, res) {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(await geocodificar(req.query.cep));
  } catch (e) {
    res.status(e.status || 500).json({ erro: e.message });
  }
}

// análise de um ponto (lat/lng). Mesma regra de chave e de tentativas da análise de bairro.
export async function endereco(req, res) {
  const t = Number.parseInt(String(req.query.tentativa ?? ''), 10);
  try {
    let chave = '';
    if (req.query.ia) {
      chave = (await lerChaveIA(req.usuario.id)) || '';
      if (!chave) return res.status(400).json({ erro: SEM_CHAVE });
    }
    res.set('Cache-Control', 'no-store');
    res.json(await analisarEndereco(Number(req.query.lat), Number(req.query.lng), chave, Number.isInteger(t) && t >= 0 && t < 10 ? t : null));
  } catch (e) {
    res.status(e.status || 500).json({ erro: e.message });
  }
}

// Relatório de um local escrito pela IA (chave do usuário no cabeçalho). Uma tentativa por pedido; o navegador repete.
export async function relatorio(req, res) {
  const t = Number.parseInt(String(req.query.tentativa ?? ''), 10);
  try {
    const chave = (await lerChaveIA(req.usuario.id)) || '';
    if (!chave) return res.status(400).json({ erro: SEM_CHAVE });
    res.set('Cache-Control', 'no-store');
    const alvo = { lat: Number(req.query.lat), lng: Number(req.query.lng), jardimId: req.query.jardim ? String(req.query.jardim) : null };
    res.json(await gerarRelatorio(alvo, chave, Number.isInteger(t) && t >= 0 && t < 10 ? t : 0));
  } catch (e) {
    res.status(e.status || 500).json({ erro: e.name === 'TimeoutError' ? 'a IA demorou demais para responder' : e.message, transitorio: erroTransitorio(e) });
  }
}
