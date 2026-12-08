import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Pasta base dos dados baixados (padrão: backend/data)
const BASE = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.resolve(__dirname, '../../data');

// Cada dataset tem a própria pasta: o "CSV mais recente" é escolhido por dataset
export const DATASETS = {
  jardins: {
    id: 'jardins',
    nome: 'Jardins de chuva',
    url: process.env.DATASET_URL || 'https://dados.pbh.gov.br/dataset/programa-adote-um-jardim-de-chuva',
    pasta: path.join(BASE, 'arquivos'),
  },
  rede: {
    id: 'rede',
    nome: 'Rede de microdrenagem',
    url: process.env.REDE_URL || 'https://dados.pbh.gov.br/dataset/rede-microdrenagem',
    pasta: path.join(BASE, 'microdrenagem'),
  },
  cursos: {
    id: 'cursos',
    nome: "Cursos d'água",
    url: process.env.CURSOS_URL || 'https://dados.pbh.gov.br/dataset/curso-dagua2',
    pasta: path.join(BASE, 'cursos'),
  },
  bairros: {
    id: 'bairros',
    nome: 'Bairros populares',
    url: process.env.BAIRROS_URL || 'https://dados.pbh.gov.br/dataset/bairro-popular',
    pasta: path.join(BASE, 'bairros'),
  },
};

// IA da análise de bairros. Padrão: API do Google Gemini (a chave gratuita é criada no Google AI Studio).
// Funciona com qualquer provedor compatível com a API da OpenAI (ex.: Groq, OpenRouter), trocando IA_URL e IA_MODEL.
// A chave NÃO fica no servidor: cada usuário cola a própria em Configurações e ela vem em cada requisição.
export const IA = {
  modelo: process.env.IA_MODEL || 'gemini-2.5-flash-lite',
  url: process.env.IA_URL || 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  modeloFixo: Boolean(process.env.IA_MODEL), // se definido no .env, não troca de modelo sozinho
  provedor: process.env.IA_PROVEDOR || 'Google Gemini',
  timeoutMs: 60000,
};

export const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
};

export const TIMEOUT_MS = 30000;
