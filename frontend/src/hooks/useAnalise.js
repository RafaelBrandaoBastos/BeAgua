import { useCallback, useEffect, useRef, useState } from 'react';
import { getAnaliseEndereco, getAnaliseInfo, getAnaliseJardins, getBairros } from '../services/api.js';
import { lerChave } from './useChaveIA.js';

// Cache do módulo: o mapa e a página de informações compartilham a mesma análise.
// O servidor também guarda o resultado, então reabrir não chama a IA de novo.
const analises = new Map();
let info = null;
let bairros = null;

export function limparCacheAnalise() {
  analises.clear();
  info = null;
  bairros = null;
}

/** Lista de bairros oficiais (para o dropdown). */
export function useBairros(ativo = true) {
  const [lista, setLista] = useState(bairros);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!ativo || lista) return;
    let cancelado = false;
    getBairros()
      .then((r) => {
        bairros = r.itens;
        if (!cancelado) setLista(r.itens);
      })
      .catch((e) => !cancelado && setErro(e.message));
    return () => {
      cancelado = true;
    };
  }, [ativo, lista]);

  return { bairros: lista ?? [], erro };
}

/** Modelo de IA, critérios e estrelas (a página de Informações explica a partir disto). */
export function useAnaliseInfo() {
  const [dados, setDados] = useState(info);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (dados) return;
    let cancelado = false;
    getAnaliseInfo()
      .then((r) => {
        info = r;
        if (!cancelado) setDados(r);
      })
      .catch((e) => !cancelado && setErro(e.message));
    return () => {
      cancelado = true;
    };
  }, [dados]);

  return { info: dados, erro };
}

/**
 * Análise do bairro escolhido (vazio = nenhuma).
 * usarChave: true usa a chave de IA do próprio usuário (guardada neste navegador); false, texto automático.
 * O resultado fica em cache por bairro e modo, então reabrir não repete a chamada (nem gasta a cota dele).
 */
export function useAnalise(bairroId, usarChave = false) {
  const modo = usarChave && lerChave() ? 'ia' : 'auto';
  const chaveCache = bairroId ? `${bairroId}:${modo}` : '';
  const [analise, setAnalise] = useState(chaveCache ? (analises.get(chaveCache) ?? null) : null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    setErro('');
    if (!chaveCache) {
      setAnalise(null);
      return;
    }
    if (analises.has(chaveCache)) {
      setAnalise(analises.get(chaveCache));
      return;
    }
    let cancelado = false;
    setAnalise(null);
    setCarregando(true);
    getAnaliseJardins(bairroId, modo === 'ia' ? lerChave() : '')
      .then((r) => {
        if (!r.ia?.erro) analises.set(chaveCache, r); // se a IA falhou, não guarda: tentar de novo refaz a chamada
        if (!cancelado) setAnalise(r);
      })
      .catch((e) => !cancelado && setErro(e.message))
      .finally(() => !cancelado && setCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [chaveCache]); // eslint-disable-line react-hooks/exhaustive-deps

  return { analise, carregando, erro };
}

/** Análise do círculo de 500 m em volta de um local (a mesma do mapa), para reabrir um ponto na página Informações. lat/lng vazios = nenhuma. */
export function useAnaliseLocal(lat, lng, usarChave = false) {
  const modo = usarChave && lerChave() ? 'ia' : 'auto';
  const ok = Number.isFinite(lat) && Number.isFinite(lng);
  const chaveCache = ok ? `end:${lat},${lng}:${modo}` : '';
  const [analise, setAnalise] = useState(chaveCache ? (analises.get(chaveCache) ?? null) : null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    setErro('');
    if (!chaveCache) {
      setAnalise(null);
      return;
    }
    if (analises.has(chaveCache)) {
      setAnalise(analises.get(chaveCache));
      return;
    }
    let cancelado = false;
    setAnalise(null);
    setCarregando(true);
    getAnaliseEndereco(lat, lng, modo === 'ia' ? lerChave() : '')
      .then((r) => {
        if (!r.ia?.erro) analises.set(chaveCache, r);
        if (!cancelado) setAnalise(r);
      })
      .catch((e) => !cancelado && setErro(e.message))
      .finally(() => !cancelado && setCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [chaveCache]); // eslint-disable-line react-hooks/exhaustive-deps

  return { analise, carregando, erro };
}

const MAX_TENTATIVAS = 5;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Botão "Analisar com IA": uma chamada por tentativa, e cada nova tentativa vira um aviso na tela.
 * Devolve { resultado, executando, tentativa, avisos, analisar }.
 */
export function useAnaliseIA(chaveCache, chamar) {
  const chamarRef = useRef(chamar);
  chamarRef.current = chamar; // sempre a versão mais recente (bairro ou endereço atual)
  const [resultado, setResultado] = useState(null);
  const [executando, setExecutando] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [avisos, setAvisos] = useState([]);
  const vez = useRef(0); // invalida execuções antigas quando o bairro muda

  useEffect(() => {
    vez.current += 1;
    setExecutando(false);
    setAvisos([]);
    setResultado(chaveCache ? (analises.get(chaveCache) ?? null) : null);
  }, [chaveCache]);

  const analisar = useCallback(async () => {
    const chave = lerChave();
    if (!chaveCache || !chave) return;
    const minha = ++vez.current;
    const viva = () => vez.current === minha;
    setExecutando(true);
    setAvisos([]);
    let ultima = null;
    for (let n = 0; n < MAX_TENTATIVAS; n++) {
      setTentativa(n + 1);
      try {
        const r = await chamarRef.current(chave, n);
        if (!viva()) return;
        ultima = r;
        if (!r.ia?.erro) {
          analises.set(chaveCache, r);
          setResultado(r);
          setExecutando(false);
          return;
        }
        if (!r.ia.transitorio) break; // chave recusada, limite atingido etc.: repetir não adianta
        if (n < MAX_TENTATIVAS - 1) {
          setAvisos((a) => [...a, { tipo: 'aviso', texto: `Tentativa ${n + 1} de ${MAX_TENTATIVAS} falhou (${r.ia.motivoCurto}). Tentando de novo (${n + 2}/${MAX_TENTATIVAS})...` }]);
          await esperar(1500 * (n + 1));
          if (!viva()) return;
        }
      } catch (e) {
        if (!viva()) return;
        setAvisos((a) => [...a, { tipo: 'erro', texto: e.message }]);
        break;
      }
    }
    if (!viva()) return;
    if (ultima) setResultado(ultima); // mostra o motivo final; o texto fica automático
    setExecutando(false);
  }, [chaveCache]);

  return { resultado, executando, tentativa, avisos, analisar };
}
