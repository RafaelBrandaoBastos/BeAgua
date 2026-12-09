import { useMemo, useRef, useState } from 'react';
import Dropdown from '../components/Dropdown.jsx';
import MapaView from '../components/MapaView.jsx';
import { estaDisponivel, useMapa } from '../hooks/useMapa.js';
import { faltamDados, useAtualizacaoInicial } from '../hooks/useAtualizacaoInicial.js';
import PainelRecolhivel from '../components/PainelRecolhivel.jsx';
import AvisosMapa from '../components/AvisosMapa.jsx';
import DropdownBusca from '../components/DropdownBusca.jsx';
import { useAnalise, useAnaliseIA, useBairros } from '../hooks/useAnalise.js';
import { useEndereco } from '../hooks/useEndereco.js';
import { getAnaliseEndereco, getAnaliseJardins, getRelatorio } from '../services/api.js';
import { useCursos } from '../hooks/useCursos.js';
import { useRede } from '../hooks/useRede.js';
import { lerChave, useChaveIA } from '../hooks/useChaveIA.js';
import { Link, useNavigate } from 'react-router-dom';

export default function Mapa() {
  const navigate = useNavigate();
  // sem os dados no localStorage, o mapa fica travado (e os dados são atualizados) até tudo chegar
  const [faltando] = useState(faltamDados);
  const atualizando = useAtualizacaoInicial(faltando);
  const { itens, carregando, erro } = useMapa(!atualizando);
  // ligado: só disponíveis; desligado: disponíveis e indisponíveis
  const [apenasDisponiveis, setApenasDisponiveis] = useState(false);
  const [selecionado, setSelecionado] = useState('');
  const [mostrarRede, setMostrarRede] = useState(true);
  const { rede, carregando: carregandoRede, erro: erroRede } = useRede(mostrarRede && !atualizando);
  const [mostrarCursos, setMostrarCursos] = useState(true);
  const { cursos, carregando: carregandoCursos, erro: erroCursos } = useCursos(mostrarCursos && !atualizando);
  const travado = faltando && (atualizando || carregando || (mostrarRede && !rede && !erroRede) || (mostrarCursos && !cursos && !erroCursos));
  const [bairroId, setBairroId] = useState('');
  // modo de análise: ligado/desligado e o tipo ('bairros' ou 'endereco'); só um tipo atua por vez
  const [ligado, setLigado] = useState(false);
  const [tipo, setTipo] = useState('bairros');
  const modo = ligado ? tipo : '';
  const modoIA = modo === 'bairros';
  const modoEnd = modo === 'endereco';
  const [cep, setCep] = useState('');
  const cepCompleto = cep.replace(/\D/g, '').length === 8;
  const mascararCep = (v) => {
    const n = v.replace(/\D/g, '').slice(0, 8);
    return n.length > 5 ? `${n.slice(0, 5)}-${n.slice(5)}` : n;
  };
  const { bairros, erro: erroBairros } = useBairros(modoIA);
  // desligado: justificativas em texto automático; ligado: IA com a chave que o usuário guardou em Configurações
  const chaveIA = useChaveIA();
  // ao escolher o bairro, os pontos saem com texto automático; o botão pede a escrita da IA com a chave do usuário
  const { analise: analiseBase, carregando: carregandoBairro, erro: erroAnalise } = useAnalise(modoIA ? bairroId : '', false);
  const iaBairro = useAnaliseIA(modoIA && bairroId ? `${bairroId}:ia` : '', (chave, n) => getAnaliseJardins(bairroId, chave, n));
  const end = useEndereco();
  const chaveEnd = modoEnd && end.confirmado && end.local ? `end:${end.local.lat},${end.local.lng}:ia` : '';
  const iaEnd = useAnaliseIA(chaveEnd, async (chave, n) => ({ ...(await getAnaliseEndereco(end.local.lat, end.local.lng, chave, n)), endereco: end.local }));
  const ia = modoEnd ? iaEnd : iaBairro;
  const analise = modoEnd ? (end.confirmado ? (iaEnd.resultado ?? end.analise) : null) : modoIA ? (iaBairro.resultado ?? analiseBase) : null;
  const analisando = modoEnd ? end.buscando : carregandoBairro;
  const comChave = Boolean(analise?.ia?.usada);
  const escolherModo = (novo) => {
    setLigado(novo !== '');
    if (novo) setTipo(novo);
    if (novo !== 'bairros') setBairroId(''); // some o contorno e os pontos do bairro
    if (novo !== 'endereco') end.limpar();
  };

  // Relatório em PDF de um jardim disponível: a IA escreve o texto (cada nova tentativa vira um pop-up) e o PDF é baixado
  const [avisosRel, setAvisosRel] = useState([]);
  const vezRel = useRef(0);
  const gerarRelatorioJardim = (jardim, status) => {
    const n0 = jardim.poligono.length;
    const alvo = {
      lat: jardim.poligono.reduce((s, p) => s + p[0], 0) / n0,
      lng: jardim.poligono.reduce((s, p) => s + p[1], 0) / n0,
      jardimId: jardim.id,
    };
    return gerarRelatorioCom({ alvo, pdf: { jardim }, arquivo: `relatorio-jardim-${jardim.id}.pdf` }, status);
  };
  // ponto roxo sugerido pela análise (de bairro ou de endereço)
  const gerarRelatorioPonto = (ponto, status) =>
    gerarRelatorioCom({ alvo: { lat: ponto.lat, lng: ponto.lng }, pdf: { ponto }, arquivo: `relatorio-ponto-sugerido-${ponto.id}.pdf` }, status);

  async function gerarRelatorioCom({ alvo, pdf, arquivo }, status) {
    const novo = (tipo, texto) => ({ tipo, texto, id: ++vezRel.current });
    const avisar = (tipo, texto) => setAvisosRel((a) => [...a, novo(tipo, texto)]);
    setAvisosRel([]);
    const chave = lerChave();
    if (!chave) {
      avisar('aviso', 'Para gerar o relatório com IA, cole sua chave de IA em Configurações.');
      return;
    }
    let resultado = null;
    let ultimo = null;
    for (let n = 0; n < 5 && !resultado; n++) {
      status(n ? `Aguardando modelo (tentativa ${n + 1})` : 'Aguardando modelo');
      try {
        resultado = await getRelatorio(alvo, chave, n);
      } catch (e) {
        ultimo = e;
        if (!e.transitorio || n === 4) break;
        avisar('aviso', `Relatório: a tentativa ${n + 1} de 5 falhou (${e.message}). Tentando de novo (${n + 2}/5)...`);
        await new Promise((r) => setTimeout(r, 1500 * (n + 1)));
      }
    }
    if (!resultado) {
      avisar('erro', `Relatório com IA: ${ultimo?.message ?? 'falha desconhecida'}.`);
      return;
    }
    status('Montando o PDF...');
    try {
      const { baixarRelatorioPdf } = await import('../relatorio/relatorioPdf.js'); // a biblioteca de PDF só carrega quando precisa
      await baixarRelatorioPdf({ ...pdf, texto: resultado.texto, modelo: resultado.modelo });
      avisar('aviso', `Relatório gerado e baixado: ${arquivo}`);
    } catch (e) {
      avisar('erro', `Não foi possível montar o PDF: ${e.message}`);
    }
  }

  const filtrados = useMemo(
    () =>
      itens
        .filter((i) => !apenasDisponiveis || estaDisponivel(i))
        .sort((a, b) => a.endereco.localeCompare(b.endereco)),
    [itens, apenasDisponiveis],
  );

  // se o item selecionado saiu da lista (filtro ligado), descarta a seleção
  const selecionadoValido = filtrados.some((i) => i.id === selecionado) ? selecionado : '';
  const qtdDisp = filtrados.filter(estaDisponivel).length;

  // erros e avisos viram pop-ups no mapa
  const amigavel = (m) => (/failed to fetch|networkerror|load failed/i.test(m) ? 'Não foi possível falar com o servidor. Verifique se o backend está no ar.' : m);
  const avisos = [
    erro && { tipo: 'erro', texto: amigavel(erro) },
    !carregando && !erro && !itens.length && { tipo: 'aviso', texto: 'Sem dados dos jardins de chuva. Vá em Configurações e atualize.' },
    mostrarRede && erroRede && { tipo: 'erro', texto: amigavel(erroRede) },
    mostrarRede && rede && !rede.itens.length && { tipo: 'aviso', texto: 'Sem dados da rede de microdrenagem. Atualize em Configurações.' },
    mostrarCursos && erroCursos && { tipo: 'erro', texto: amigavel(erroCursos) },
    mostrarCursos && cursos && !cursos.itens.length && { tipo: 'aviso', texto: "Sem dados dos cursos d'água. Atualize em Configurações." },
    modoIA && erroBairros && { tipo: 'erro', texto: amigavel(erroBairros) },
    modoIA && erroAnalise && { tipo: 'erro', texto: amigavel(erroAnalise) },
    modoEnd && end.erro.texto && { tipo: 'erro', texto: amigavel(end.erro.texto), id: end.erro.vez },
    ...(modoEnd ? (analise?.observacoes ?? []) : []).map((texto) => ({ tipo: 'aviso', texto })),
    analise?.aviso && { tipo: 'aviso', texto: analise.aviso },
    ...ia.avisos,
    ...avisosRel,
    ia.resultado && !ia.resultado.aviso && ia.resultado.ia.erro && !ia.executando && { tipo: 'erro', texto: ia.resultado.ia.motivo },
  ].filter(Boolean);

  const resumo = carregando
    ? 'Carregando...'
    : apenasDisponiveis
      ? `${filtrados.length} locais disponíveis`
      : `${filtrados.length} locais (${qtdDisp} disponíveis)`;

  // botão da IA, aviso de chave e resumo: iguais nas duas análises
  const blocoIA = (
    <>
      <button
        type="button"
        className="btn-ia"
        onClick={ia.analisar}
        disabled={!chaveIA || ia.executando || analisando || !analise || Boolean(analise.aviso)}
        aria-busy={ia.executando}
      >
        {ia.executando ? (
          <>
            <span className="spinner" aria-hidden="true" />
            Aguardando modelo{ia.tentativa > 1 ? ` (tentativa ${ia.tentativa})` : ''}
          </>
        ) : (
          'Analisar com IA'
        )}
      </button>
      {!chaveIA && (
        <p className="aviso" id="aviso-sem-chave">
          Você ainda não inseriu sua chave de IA. Cole-a em <Link to="/configuracoes">Configurações</Link> para usar a IA; enquanto isso, as
          justificativas saem em texto automático.
        </p>
      )}
      {(modoIA || modoEnd) && analisando && <p className="ia-status">{modoEnd ? 'Calculando os pontos num raio de 1 km...' : 'Calculando os pontos do bairro...'}</p>}
      {analise && !analisando && !analise.aviso && (
        <p className="ia-resumo">
          {analise.resumo ??
            (modoEnd
              ? `${analise.pontos.length} pontos sugeridos para vistoria num raio de 1 km do seu local (bairro ${analise.localBairro}).`
              : `${analise.pontos.length} pontos sugeridos para vistoria em ${analise.bairro.nome}.`)}
        </p>
      )}
    </>
  );

  return (
    <section className="mapa-page">
      <MapaView
        itens={filtrados}
        rede={mostrarRede ? rede?.itens : null}
        cursos={mostrarCursos ? cursos?.itens : null}
        analise={analise}
        onGerarRelatorio={gerarRelatorioJardim}
        onGerarRelatorioPonto={gerarRelatorioPonto}
        pendente={modoEnd && end.local && !end.confirmado ? end.local : null}
        onMoverPendente={end.mover}
        onConfirmarPendente={end.confirmar}
        onApagarPendente={end.limpar}
        confirmandoPendente={end.buscando && Boolean(end.local)}
        onInfoSugestao={(bairro, ponto, circulo) =>
          navigate(
            (circulo
              ? `/informacoes?lat=${circulo.lat}&lng=${circulo.lng}&sugestao=${encodeURIComponent(ponto)}`
              : `/informacoes?bairro=${encodeURIComponent(bairro)}&sugestao=${encodeURIComponent(ponto)}`) + `${comChave ? '&ia=1' : ''}#analise`,
          )
        }
        selecionadoId={selecionadoValido}
        onSelect={setSelecionado}
        onInfoRede={(id) => navigate(`/informacoes?rede=${encodeURIComponent(id)}#rede`)}
        onInfoCurso={(id) => navigate(`/informacoes?curso=${encodeURIComponent(id)}#cursos`)}
        onInfoJardim={(id) => navigate(`/informacoes?jardim=${encodeURIComponent(id)}#jardins`)}
      />

      {travado && (
        <div className="mapa-atualizando" role="status" aria-live="polite">
          <div className="mapa-atualizando-caixa">
            <span className="spinner-grande" aria-hidden="true" />
            <span>Atualizando dados</span>
          </div>
        </div>
      )}

      <div className="paineis">
      <PainelRecolhivel className="painel" titulo="Camadas e locais" aberto={false}>
        <label className="switch">
          <span>Mostrar apenas disponíveis</span>
          <span className="slider">
            <input
              type="checkbox"
              checked={apenasDisponiveis}
              onChange={(e) => setApenasDisponiveis(e.target.checked)}
            />
            <span className="trilho" />
          </span>
        </label>

        <label className="switch">
          <span>Mostrar rede de microdrenagem</span>
          <span className="slider">
            <input type="checkbox" checked={mostrarRede} onChange={(e) => setMostrarRede(e.target.checked)} />
            <span className="trilho" />
          </span>
        </label>
        {mostrarRede && carregandoRede && <p className="aviso">Carregando a rede...</p>}

        <label className="switch">
          <span>Mostrar cursos d'água</span>
          <span className="slider">
            <input type="checkbox" checked={mostrarCursos} onChange={(e) => setMostrarCursos(e.target.checked)} />
            <span className="trilho" />
          </span>
        </label>
        {mostrarCursos && carregandoCursos && <p className="aviso">Carregando os cursos d'água...</p>}

        <Dropdown
          ariaLabel="Lista de locais"
          placeholder={resumo}
          value={selecionadoValido}
          onChange={setSelecionado}
          disabled={!filtrados.length}
          options={filtrados.map((i) => ({
            value: i.id,
            titulo: i.endereco,
            detalhe: `${i.bairro} (#${i.id})${apenasDisponiveis ? '' : ` · ${i.disponibilidade}`}`,
            cor: apenasDisponiveis ? undefined : estaDisponivel(i) ? '#6BCB77' : '#FF6B6B',
          }))}
        />
      </PainelRecolhivel>

      {/* caixa própria do modo de análise, separada do painel principal */}
      <PainelRecolhivel className="painel-ia" titulo="Modo de análise">
        <label className="switch">
          <span>Ligar modo de análise</span>
          <span className="slider roxo">
            <input type="checkbox" checked={ligado} onChange={(e) => escolherModo(e.target.checked ? tipo : '')} />
            <span className="trilho" />
          </span>
        </label>
        {ligado && (
          <>
            <Dropdown
              ariaLabel="Tipo de análise"
              value={tipo}
              onChange={escolherModo}
              options={[
                { value: 'bairros', titulo: 'Análise do meu bairro', detalhe: 'Escolha um bairro e veja os melhores pontos para jardins' },
                { value: 'endereco', titulo: 'Análise do meu endereço', detalhe: 'Informe bairro, rua e número para avaliar o seu local' },
              ]}
            />
            {modoIA && (
              <DropdownBusca
                className="dd-roxo"
                ariaLabel="Escolher bairro para a análise com IA"
                placeholder="Escolha um bairro para analisar"
                buscaPlaceholder="Buscar bairro..."
                value={bairroId}
                onChange={setBairroId}
                disabled={!bairros.length}
                options={bairros.map((b) => ({ value: b.id, titulo: b.nome }))}
              />
            )}
            {modoEnd && (
              <>
                <form
                  className="form-endereco"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (cepCompleto) end.buscar(cep);
                  }}
                >
                  <input
                    className="campo-endereco"
                    type="text"
                    value={cep}
                    onChange={(e) => setCep(mascararCep(e.target.value))}
                    placeholder="CEP (ex.: 30130-000)"
                    aria-label="CEP"
                    inputMode="numeric"
                    maxLength={9}
                    autoComplete="postal-code"
                  />
                  <button type="submit" className="btn-ia" disabled={end.buscando || !cepCompleto}>
                    {end.buscando && !end.local ? (
                      <>
                        <span className="spinner" aria-hidden="true" />
                        Buscando CEP
                      </>
                    ) : (
                      'Selecionar local'
                    )}
                  </button>
                </form>
                <p className="nota-endereco">
                  O CEP é enviado ao ViaCEP e ao OpenStreetMap só para achar a posição; ele não é guardado. A posição inicial é aproximada.
                </p>
                {end.local && !end.confirmado && (
                  <p className="ia-endereco">
                    Local selecionado em {end.local.rua ?? end.local.bairro}
                    {end.local.bairro && end.local.rua ? ` (${end.local.bairro})` : ''}. Arraste o marcador amarelo até o local exato e toque em Confirmar.
                  </p>
                )}
                {end.confirmado && end.local && <p className="ia-endereco">Local confirmado: CEP {end.local.cep}.</p>}
              </>
            )}
            {blocoIA}
          </>
        )}
      </PainelRecolhivel>
      </div>

      {/* erros e avisos como pop-ups sobre o mapa */}
      <AvisosMapa avisos={avisos} />
    </section>
  );
}
