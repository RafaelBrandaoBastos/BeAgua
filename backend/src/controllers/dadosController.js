import * as dados from '../services/dadosService.js';
import { mapaAtual, redeAtual, cursosAtual, bairrosAtual } from '../services/mapaService.js';
import { limparCacheAnalise } from '../services/analiseService.js';

let emAndamento = false;

export async function listar(req, res) {
  try {
    res.json(await dados.listarArquivos());
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
}

export async function mapa(req, res) {
  try {
    res.json(await mapaAtual());
  } catch (e) {
    res.status(e.status || 500).json({ erro: e.message });
  }
}

export async function rede(req, res) {
  try {
    res.json(await redeAtual());
  } catch (e) {
    res.status(e.status || 500).json({ erro: e.message });
  }
}

export async function cursos(req, res) {
  try {
    res.json(await cursosAtual());
  } catch (e) {
    res.status(e.status || 500).json({ erro: e.message });
  }
}

// só o necessário para o dropdown: os polígonos vão junto da análise do bairro escolhido
export async function bairros(req, res) {
  try {
    const { arquivo, itens } = await bairrosAtual();
    const lista = itens
      .map(({ id, nome }) => ({ id, nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    res.json({ arquivo, itens: lista });
  } catch (e) {
    res.status(e.status || 500).json({ erro: e.message });
  }
}

export async function atualizar(req, res) {
  if (emAndamento) return res.status(409).json({ erro: 'Atualização já em andamento.' });
  emAndamento = true;
  try {
    const resultado = await dados.atualizarDados();
    limparCacheAnalise(); // os dados mudaram: as análises guardadas ficam velhas
    res.json(resultado);
  } catch (e) {
    res.status(502).json({ erro: e.message });
  } finally {
    emAndamento = false;
  }
}
