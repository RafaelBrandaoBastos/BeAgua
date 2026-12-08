/*
 * Geocodificação do CEP digitado pelo usuário (CEP -> latitude/longitude aproximada).
 *  1. ViaCEP (gratuito, sem chave) diz a rua e o bairro do CEP;
 *  2. Nominatim (OpenStreetMap, gratuito, sem chave) acha a posição dessa rua dentro de Belo Horizonte.
 * O CEP é enviado a esses serviços externos só no momento da busca e não é guardado aqui.
 * A posição é aproximada (a rua ou o bairro): o usuário arrasta o pin até o local exato.
 */
const URL_NOMINATIM = process.env.GEOCODER_URL || 'https://nominatim.openstreetmap.org/search';
const URL_VIACEP = process.env.VIACEP_URL || 'https://viacep.com.br/ws';
const CAIXA_BH = '-44.07,-19.77,-43.85,-20.06'; // oeste, norte, leste, sul

const erro = (mensagem, status) => Object.assign(new Error(mensagem), { status });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function pedir(url, nomeServico) {
  let res;
  try {
    res = await fetch(url, { headers: { 'user-agent': 'BeAgua-app', 'accept-language': 'pt-BR' }, signal: AbortSignal.timeout(15000) });
  } catch (e) {
    throw erro(e.name === 'TimeoutError' ? `${nomeServico} demorou demais para responder.` : `Não foi possível consultar ${nomeServico}.`, 502);
  }
  if (!res.ok) throw erro(`${nomeServico} respondeu HTTP ${res.status}. Tente de novo em instantes.`, 502);
  return res.json();
}

async function buscar(q) {
  const url = `${URL_NOMINATIM}?${new URLSearchParams({
    q,
    format: 'jsonv2',
    limit: '1',
    countrycodes: 'br',
    viewbox: CAIXA_BH,
    bounded: '1',
  })}`;
  const r = (await pedir(url, 'o serviço de mapas'))[0];
  return r && { lat: Number(r.lat), lng: Number(r.lon), nome: String(r.display_name ?? q) };
}

export async function geocodificar(cepTexto) {
  const cep = String(cepTexto ?? '').replace(/\D/g, '');
  if (cep.length !== 8) throw erro('Digite um CEP com 8 números (por exemplo, 30130-000).', 400);

  const d = await pedir(`${URL_VIACEP}/${cep}/json/`, 'o serviço de CEPs');
  if (d.erro) throw erro('Não encontrei esse CEP. Confira os números.', 404);
  if (String(d.localidade).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() !== 'belo horizonte') {
    throw erro(`Esse CEP é de ${d.localidade ?? 'outra cidade'}; a análise só vale para Belo Horizonte.`, 404);
  }

  const rua = String(d.logradouro ?? '').trim();
  const bairro = String(d.bairro ?? '').trim();
  // da busca mais precisa à mais ampla; a primeira que achar vale
  const buscas = [rua && bairro && `${rua}, ${bairro}, Belo Horizonte`, rua && `${rua}, Belo Horizonte`, bairro && `${bairro}, Belo Horizonte`].filter(Boolean);
  for (let i = 0; i < buscas.length; i++) {
    if (i) await esperar(1100); // o serviço de mapas pede no máximo 1 busca por segundo
    const r = await buscar(buscas[i]);
    if (r) return { ...r, cep: `${cep.slice(0, 5)}-${cep.slice(5)}`, rua: rua || null, bairro: bairro || null };
  }
  throw erro('Não consegui localizar esse CEP no mapa. Tente outro CEP da mesma rua.', 404);
}
