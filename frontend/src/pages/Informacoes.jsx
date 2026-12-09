import { useEffect, useMemo } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { IconMap } from '../components/Icons.jsx';
import { espessura, fmt } from '../components/redeEstilo.js';
import { estaDisponivel, useMapa } from '../hooks/useMapa.js';
import { useAnalise, useAnaliseInfo, useAnaliseLocal } from '../hooks/useAnalise.js';
import { useCursos } from '../hooks/useCursos.js';
import { useRede } from '../hooks/useRede.js';
import { rotuloClassificacao, rotuloNome, rotuloTipo, temApp } from '../components/cursosEstilo.js';
import imgBocaDeLobo from '../assets/microdrenagem-boca-de-lobo.webp';
import imgGaleria from '../assets/microdrenagem-galeria.webp';
import RegulamentoJardins from '../components/RegulamentoJardins.jsx';
import { FAMILIAS, MATERIAIS, NAO_INFORMADO } from './informacoesTexto.js';

const FONTE_REDE = 'https://dados.pbh.gov.br/dataset/rede-microdrenagem';
const FONTE_JARDINS = 'https://dados.pbh.gov.br/dataset/programa-adote-um-jardim-de-chuva';

const FONTE_CURSOS = 'https://dados.pbh.gov.br/dataset/curso-dagua2';
const FONTE_BAIRROS = 'https://dados.pbh.gov.br/dataset/bairro-popular';

// uma estrela: roxa se o critério foi atendido, cinza se não
const Estrela = ({ ok }) => (
  <span className={`estrela ${ok ? 'on' : 'off'}`} role="img" aria-label={ok ? 'critério atendido' : 'critério não atendido'}>
    ★
  </span>
);

const SECOES = [
  ['jardins', 'Jardins de chuva'],
  ['regulamento', 'Regulamento'],
  ['rede', 'Rede de microdrenagem'],
  ['cursos', "Cursos d'água"],
  ['analise', 'Análise com IA'],
  ['materiais', 'Materiais'],
  ['secao', 'Seção e diâmetro'],
  ['comprimento', 'Comprimento'],
  ['leitura-mapa', 'Como ler o mapa'],
  ['fontes', 'Fontes'],
];

const CAP_REF = 400; // diâmetro de referência da tabela de capacidade relativa

// comprimento aproximado (m) de uma linha [lat, lng]: soma das distâncias entre pontos (haversine)
function comprimentoLinha(linha) {
  const R = 6371000;
  const rad = Math.PI / 180;
  let total = 0;
  for (let k = 1; k < linha.length; k++) {
    const [la1, lo1] = linha[k - 1];
    const [la2, lo2] = linha[k];
    const a =
      Math.sin(((la2 - la1) * rad) / 2) ** 2 +
      Math.cos(la1 * rad) * Math.cos(la2 * rad) * Math.sin(((lo2 - lo1) * rad) / 2) ** 2;
    total += 2 * R * Math.asin(Math.sqrt(a));
  }
  return total;
}

const contar = (itens, chave) => {
  const m = new Map();
  for (const i of itens) m.set(chave(i), (m.get(chave(i)) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};

// leitura de cada tipo de canal (inferência a partir do nome; o dicionário da PBH não explica os valores)
const TIPOS_CANAL_TEXTO = {
  'LEITO NATURAL': 'Curso que segue o leito original, sem revestimento. Mantém margens e vegetação naturais e infiltra mais água.',
  'LEITO ALTERADO': 'Leito que sofreu intervenção (retificação, aterro, desvio), mas sem revestimento completo.',
  'LEITO SEMINATURAL': 'Mistura de trechos naturais com intervenções parciais.',
  'CANAL REVESTIDO ABERTO': 'Canal com fundo e/ou paredes revestidos (em geral de concreto), a céu aberto. Escoa mais rápido e não infiltra.',
  'CANAL REVESTIDO FECHADO': 'Canal revestido e coberto: o curso corre enterrado, muitas vezes sob ruas e avenidas.',
  OUTRO: 'Situação que não se encaixa nas demais categorias.',
  'NAO CADASTRADO': 'A PBH não cadastrou o tipo de canal desse trecho.',
  NAO_INFORMADO: 'Sem informação nesse campo.',
};

const nomeMaterial =(m) => m ?? NAO_INFORMADO;
const capacidadeRelativa = (d) => (d / CAP_REF) ** (8 / 3); // Manning: vazão ∝ D^(8/3), tubo circular cheio

function Secao({ id, titulo, children }) {
  return (
    <section id={id} className="box info-secao">
      <h2>{titulo}</h2>
      {children}
    </section>
  );
}

function Dl({ itens }) {
  return (
    <dl className="dl">
      {itens
        .filter(([, v]) => v != null && v !== '')
        .map(([k, v]) => (
          <div key={k} className="dl-par">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
    </dl>
  );
}

export default function Informacoes() {
  const [params] = useSearchParams();
  const { hash, search } = useLocation();
  const idRede = params.get('rede');
  const idJardim = params.get('jardim');
  const idCurso = params.get('curso');
  const idBairro = params.get('bairro');
  const idSugestao = params.get('sugestao');

  const { info: infoIA } = useAnaliseInfo();
  // ponto sugerido: de uma análise de bairro (?bairro=) ou do círculo de 500 m em volta de um local (?lat=&lng=)
  const lat = params.get('lat') == null ? NaN : Number(params.get('lat'));
  const lng = params.get('lng') == null ? NaN : Number(params.get('lng'));
  const doLocal = Number.isFinite(lat) && Number.isFinite(lng);
  const usarIA = params.get('ia') === '1';
  const aBairro = useAnalise(idSugestao && !doLocal ? idBairro : '', usarIA);
  const aLocal = useAnaliseLocal(idSugestao && doLocal ? lat : NaN, lng, usarIA);
  const { analise, carregando: carregandoAnalise, erro: erroAnalise } = doLocal ? aLocal : aBairro;
  const sugestao = useMemo(
    () => (idSugestao && analise ? analise.pontos.find((p) => String(p.id) === idSugestao) : null),
    [analise, idSugestao],
  );

  const { itens: jardins, carregando: carregandoJardins } = useMapa();
  const { rede, carregando: carregandoRede, erro: erroRede } = useRede(true);

  const { cursos, carregando: carregandoCursos, erro: erroCursos } = useCursos(true);
  const curso = useMemo(() => (idCurso && cursos ? cursos.itens.find((c) => c.id === idCurso) : null), [cursos, idCurso]);

  // números ao vivo dos cursos d'água
  const statsCursos = useMemo(() => {
    if (!cursos) return null;
    const itens = cursos.itens;
    return {
      extensao: itens.reduce((s, c) => s + comprimentoLinha(c.linha), 0),
      semNome: itens.filter((c) => !c.nome).length,
      tipos: contar(itens, (c) => c.tipoCanal),
      classes: contar(itens, (c) => c.classificacao),
      apps: contar(itens.filter(temApp), (c) => c.app).sort((a, b) => (a[0] ?? -1) - (b[0] ?? -1)),
      florestal: contar(itens, (c) => c.codigoFlorestal),
    };
  }, [cursos]);

  const jardim = useMemo(() => (idJardim ? jardins.find((j) => j.id === idJardim) : null), [jardins, idJardim]);
  const trecho = useMemo(() => (idRede && rede ? rede.itens.find((i) => i.id === idRede) : null), [rede, idRede]);

  // números ao vivo da rede
  const stats = useMemo(() => {
    if (!rede) return null;
    const porMaterial = new Map();
    const porDiametro = new Map();
    let extensao = 0;
    let galerias = 0;
    let semSecao = 0;
    const comps = [];
    for (const i of rede.itens) {
      const comp = i.comprimento ?? 0;
      extensao += comp;
      comps.push(comp);
      const m = nomeMaterial(i.material);
      let g = porMaterial.get(m);
      if (!g) {
        g = { n: 0, comp: 0, galeria: 0, diam: new Map() };
        porMaterial.set(m, g);
      }
      g.n += 1;
      g.comp += comp;
      if (i.altura != null || i.largura != null) {
        g.galeria += 1;
        galerias += 1;
      }
      if (i.diametro != null) {
        g.diam.set(i.diametro, (g.diam.get(i.diametro) ?? 0) + 1);
        porDiametro.set(i.diametro, (porDiametro.get(i.diametro) ?? 0) + 1);
      } else if (i.altura == null && i.largura == null) {
        semSecao += 1;
      }
    }
    comps.sort((a, b) => a - b);
    return {
      extensao,
      galerias,
      semSecao,
      mediana: comps[comps.length >> 1] ?? 0,
      maior: comps.at(-1) ?? 0,
      materiais: [...porMaterial.entries()].sort((a, b) => b[1].n - a[1].n),
      diametros: [...porDiametro.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).sort((a, b) => a[0] - b[0]),
    };
  }, [rede]);

  // rola até a seção pedida (#rede, #jardins...) — de novo quando o conteúdo de origem termina de carregar
  const origemPronta = Boolean(trecho || jardim || curso || sugestao);
  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash, origemPronta]);

  const materialDoTrecho = trecho ? nomeMaterial(trecho.material) : null;
  const dispDoJardim = jardim ? (estaDisponivel(jardim) ? 'Disponível' : 'Adotada') : null;
  const qtdDisp = jardins.filter(estaDisponivel).length;

  return (
    <div className="pagina info">
      <h1>Informações</h1>
      <p className="sub">
        Catálogo de tudo o que o aplicativo mostra: o que cada informação significa e no que ela importa.
      </p>

      <nav className="toc" aria-label="Seções">
        {SECOES.map(([id, nome]) => (
          <Link key={id} to={{ pathname: '/informacoes', search, hash: `#${id}` }} className="toc-chip">
            {nome}
          </Link>
        ))}
      </nav>

      {/* de onde o usuário veio */}
      {idRede && (
        <div className="box destaque origem">
          <h2>Você abriu o trecho #{idRede} da rede</h2>
          {carregandoRede && <p className="sub">Carregando o trecho...</p>}
          {erroRede && <p className="erro">{erroRede}</p>}
          {trecho && (
            <>
              <Dl
                itens={[
                  ['Material', nomeMaterial(trecho.material)],
                  ['Diâmetro', trecho.diametro != null ? `${fmt(trecho.diametro)} mm` : null],
                  [
                    'Seção',
                    trecho.altura != null || trecho.largura != null
                      ? `${trecho.altura != null ? fmt(trecho.altura) : '?'} × ${trecho.largura != null ? fmt(trecho.largura) : '?'} mm`
                      : null,
                  ],
                  ['Comprimento', trecho.comprimento != null ? `${fmt(trecho.comprimento)} m` : null],
                ]}
              />
              <p className="sub">Abaixo, o que cada uma dessas informações significa. As partes do seu trecho estão marcadas.</p>
            </>
          )}
          {rede && !trecho && <p className="sub">Esse trecho não está na base atual (os dados podem ter sido atualizados).</p>}
          <div className="acoes">
            <Link to="/mapa" className="btn-sec">
              <IconMap /> Voltar ao mapa
            </Link>
          </div>
        </div>
      )}

      {idSugestao && (
        <div className="box destaque origem">
          <h2>Você abriu o possível jardim #{idSugestao}</h2>
          {carregandoAnalise && <p className="sub">Carregando a análise...</p>}
          {erroAnalise && <p className="erro">{erroAnalise}</p>}
          {sugestao && (
            <>
              <p>
                <b>Nota {sugestao.nota}/100</b> · {sugestao.estrelas} de {sugestao.maxEstrelas} critérios atendidos ·{' '}
                {analise.bairro.nome}
              </p>
              <p>{sugestao.justificativa}</p>
              <div className="crits">
                {sugestao.motivos.map((m) => (
                  <div key={m.criterio} className="crit">
                    <Estrela ok={m.atendido} />
                    <div>
                      <b>{m.nome}</b> <small>{m.atendido ? 'atendido' : 'não atendido'}</small>
                      <br />
                      <span className="crit-txt">{m.texto}</span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="sub">
                Posição: {sugestao.lat.toFixed(5)}, {sugestao.lng.toFixed(5)} (sobre a rede de drenagem; a calçada
                exata precisa ser confirmada em vistoria).{' '}
                {analise.ia.usada ? `Texto escrito pela IA (${analise.ia.modelo}).` : 'Texto automático, sem IA.'}
              </p>
            </>
          )}
          {analise && !sugestao && <p className="sub">Esse ponto não está na análise atual (os dados podem ter sido atualizados).</p>}
          <div className="acoes">
            <Link to="/mapa" className="btn-sec">
              <IconMap /> Voltar ao mapa
            </Link>
          </div>
        </div>
      )}

      {idCurso && (
        <div className="box destaque origem">
          <h2>Você abriu o curso d'água #{idCurso}</h2>
          {carregandoCursos && <p className="sub">Carregando o curso...</p>}
          {erroCursos && <p className="erro">{erroCursos}</p>}
          {curso && (
            <>
              <Dl
                itens={[
                  ['Nome', rotuloNome(curso)],
                  ['Classificação', rotuloClassificacao(curso.classificacao)],
                  ['Tipo de canal', rotuloTipo(curso.tipoCanal)],
                  ['APP', temApp(curso) ? `${fmt(curso.app)} m` : null],
                  ['Código Florestal', curso.codigoFlorestal],
                  ['Extensão do trecho', `${fmt(comprimentoLinha(curso.linha))} m`],
                ]}
              />
              <p className="sub">Abaixo, o que cada uma dessas informações significa. Os valores do seu curso estão marcados.</p>
            </>
          )}
          {cursos && !curso && <p className="sub">Esse curso não está na base atual (os dados podem ter sido atualizados).</p>}
          <div className="acoes">
            <Link to="/mapa" className="btn-sec">
              <IconMap /> Voltar ao mapa
            </Link>
          </div>
        </div>
      )}

      {idJardim && (
        <div className="box destaque origem">
          <h2>Você abriu o jardim de chuva #{idJardim}</h2>
          {carregandoJardins && <p className="sub">Carregando o jardim...</p>}
          {jardim && (
            <>
              <Dl
                itens={[
                  ['Endereço', jardim.endereco],
                  ['Bairro', `${jardim.bairro} — regional ${jardim.regional}`],
                  ['Área', `${jardim.area} m²`],
                  ['Situação', dispDoJardim],
                ]}
              />
              <p className="sub">Abaixo, o que cada uma dessas informações significa. A situação do seu jardim está marcada.</p>
            </>
          )}
          {!carregandoJardins && !jardim && (
            <p className="sub">Esse jardim não está na base atual (os dados podem ter sido atualizados).</p>
          )}
          <div className="acoes">
            <Link to="/mapa" className="btn-sec">
              <IconMap /> Voltar ao mapa
            </Link>
          </div>
        </div>
      )}

      {/* ---------------- Jardins de chuva ---------------- */}
      <Secao id="jardins" titulo="Jardins de chuva">
        <p>
          Jardins de chuva são áreas rebaixadas e com vegetação, feitas em calçadas e canteiros. Em vez de a água da chuva
          correr toda para a rede de drenagem, ela é recebida pelo jardim e se infiltra no solo. Em geral isso reduz o
          volume e a velocidade da água que chega à rede e deixa o local mais verde.
        </p>
        <p>
          No Programa Adote um Jardim de Chuva, a Prefeitura de Belo Horizonte cadastra os jardins e informa se cada um
          está adotado ou disponível para adoção. É isso que o mapa mostra com os pins grandes.
        </p>

        <h3>Situação do jardim</h3>
        <p className="sub">
          Campo da PBH: &ldquo;indica se o Jardim de Chuva está adotado ou disponível para adoção&rdquo;.
        </p>
        <div className="info-cards">
          <div className={`info-card${dispDoJardim === 'Disponível' ? ' marcado' : ''}`}>
            <span className="pino" style={{ background: '#6BCB77' }} />
            <h4>Disponível {dispDoJardim === 'Disponível' && <em className="selo">Seu jardim</em>}</h4>
            <p>Ainda não tem quem cuide dele: pode ser adotado. Pin verde no mapa. Hoje são <b>{qtdDisp}</b> jardins.</p>
          </div>
          <div className={`info-card${dispDoJardim === 'Adotada' ? ' marcado' : ''}`}>
            <span className="pino" style={{ background: '#FF6B6B' }} />
            <h4>Adotada {dispDoJardim === 'Adotada' && <em className="selo">Seu jardim</em>}</h4>
            <p>
              Já foi adotado por alguém. No app aparece como &ldquo;indisponível&rdquo;, com pin coral. Hoje são{' '}
              <b>{jardins.length - qtdDisp}</b> jardins.
            </p>
          </div>
        </div>
        <p className="sub">
          O interruptor &ldquo;Mostrar apenas disponíveis&rdquo; do mapa filtra entre esses dois grupos: ligado, mostra só os
          disponíveis; desligado, mostra todos.
        </p>

        <h3>O que aparece no popup do jardim</h3>
        <Dl
          itens={[
            ['Endereço', 'Tipo de logradouro, nome e número do imóvel (por exemplo, Rua Fulano, 123).'],
            ['ID (#)', 'Número que identifica unicamente o jardim na base. Não tem significado além disso.'],
            ['Bairro e regional', 'Onde o jardim fica e qual das regionais administrativas da cidade responde por ele.'],
            ['Área (m²)', 'A área interna do jardim de chuva, em metros quadrados. Quanto maior, mais água ele consegue receber.'],
            ['Situação', 'Disponível ou adotada, como explicado acima.'],
          ]}
        />
        <p className="sub">
          Cada jardim é um polígono na base da PBH (o contorno do jardim). No mapa ele é resumido por um pin no centro desse
          contorno. A base da PBH também tem o campo &ldquo;permite adoção&rdquo;, que o app não usa.
        </p>
      </Secao>

      {/* ---------------- Rede de microdrenagem ---------------- */}
      <RegulamentoJardins />

      <Secao id="rede" titulo="Rede de microdrenagem">
        <p>
          A microdrenagem é o sistema que capta a água da chuva nas ruas e a leva embora. Ela é feita de bocas de lobo (as
          grades nas sarjetas), tubulações e galerias enterradas, e poços de visita (aberturas para inspeção e para
          mudanças de direção). Depois dela vem a macrodrenagem: córregos, canais e bacias de detenção.
        </p>
        <figure className="info-fig">
          <img src={imgBocaDeLobo} alt="Corte da rua mostrando a água da chuva entrando por uma boca de lobo e descendo por uma tubulação enterrada" />
          <figcaption>A água da rua entra pela boca de lobo e segue por uma tubulação enterrada.</figcaption>
        </figure>
        <p>
          A água anda por gravidade, de um trecho para o seguinte. Por isso a capacidade de cada trecho depende do seu
          tamanho (diâmetro ou seção), da declividade e do material, que define o atrito. Quando chove mais do que um trecho
          comporta, a água sobe e pode transbordar pelas bocas de lobo, causando alagamentos pontuais.
        </p>
        <p>
          Jardins de chuva e rede de drenagem trabalham juntos: o jardim segura parte da água perto de onde ela cai, e a
          rede conduz o que sobra.
        </p>

        <h3>O que a base da PBH mostra</h3>
        <p>
          A base representa o <b>caminhamento</b> das redes: cada linha do mapa é um <b>trecho</b>, um pedaço de tubulação ou
          galeria entre dois pontos. Cada trecho tem um ID, um material, a seção (diâmetro, ou altura e largura) e o
          comprimento.
        </p>
        <p className="sub">
          A base <b>não</b> traz bocas de lobo, poços de visita, declividade, profundidade nem a data de instalação. Por isso
          o app mostra o que existe e como é, mas não consegue dizer se um trecho dá conta de uma chuva específica.
        </p>
        {stats && (
          <Dl
            itens={[
              ['Arquivo', rede.arquivo],
              ['Trechos', fmt(rede.itens.length)],
              ['Extensão total', `${fmt(stats.extensao / 1000)} km`],
            ]}
          />
        )}
        {carregandoRede && !stats && <p className="sub">Carregando números da rede...</p>}
        {erroRede && !stats && <p className="erro">{erroRede}</p>}
      </Secao>

      {/* ---------------- Cursos d'água ---------------- */}
      <Secao id="cursos" titulo="Cursos d'água">
        <p>
          Cursos d'água são os rios, ribeirões e córregos da cidade, inclusive os que hoje correm dentro de canais
          fechados sob ruas e avenidas. É para eles que a microdrenagem leva a água da chuva: o que a rede das ruas capta
          acaba, em algum ponto, desaguando num curso d'água.
        </p>
        <figure className="info-fig">
          <img src={imgGaleria} alt="Corte da rua mostrando tubulações de várias bocas de lobo desaguando em uma galeria maior enterrada, que leva a água para longe" />
          <figcaption>A rede das ruas se junta em galerias maiores e desagua nos cursos d’água.</figcaption>
        </figure>
        <p>
          Na base da PBH, cada linha azul do mapa é um <b>trecho</b> do traçado de um curso d'água. Um mesmo córrego pode
          ser formado por vários trechos, cada um com as suas características (por exemplo, um pedaço em leito natural e
          outro canalizado).
        </p>
        {statsCursos && (
          <Dl
            itens={[
              ['Arquivo', cursos.arquivo],
              ['Trechos', fmt(cursos.itens.length)],
              ['Extensão total (aprox.)', `${fmt(statsCursos.extensao / 1000)} km`],
              ['Trechos sem nome', fmt(statsCursos.semNome)],
            ]}
          />
        )}
        {carregandoCursos && !statsCursos && <p className="sub">Carregando números dos cursos...</p>}
        {erroCursos && !statsCursos && <p className="erro">{erroCursos}</p>}

        <h3>O que aparece no popup do curso</h3>
        <Dl
          itens={[
            ['Nome', 'Nome do curso d\'água que o trecho compõe (campo NOME). Parte dos trechos não tem nome na base e aparece como "Sem nome".'],
            ['ID (#)', 'Número sequencial que identifica o trecho na base (ID_CURDG). Não tem significado além disso.'],
            ['Classificação', 'Classificação hidrológica: rio, ribeirão, córrego ou outro (CLASSIF_HIDROLOGICA). Explicada abaixo.'],
            ['Tipo de canal', 'Como o curso é no terreno: natural, alterado, revestido aberto ou fechado (TIPO_CANAL). Explicado abaixo.'],
            ['APP', 'Largura, em metros, da faixa de Área de Preservação Permanente em torno do trecho (campo APP).'],
          ]}
        />
        <p className="sub">
          O campo CODIGO_FLORESTAL e a geometria (a linha desenhada no mapa) também fazem parte da base. O dicionário da
          PBH lista ainda um campo de temporalidade (se o curso corre o ano todo ou só na chuva), mas ele não vem no
          arquivo baixado.
        </p>

        <h3>Classificação hidrológica</h3>
        <p className="sub">
          Campo da PBH: classificação hidrológica do curso d'água, com os valores possíveis rio, ribeirão, córrego e
          outro. Em geral, a diferença entre eles é o tamanho: o córrego é o menor e o rio, o maior.
        </p>
        {statsCursos && (
          <table className="tabela">
            <thead>
              <tr>
                <th>Classificação</th>
                <th className="num">Trechos</th>
              </tr>
            </thead>
            <tbody>
              {statsCursos.classes.map(([c, n]) => {
                const marcado = curso && (curso.classificacao ?? null) === c;
                return (
                  <tr key={c ?? 'nd'} className={marcado ? 'linha-marcada' : ''}>
                    <td>
                      {rotuloClassificacao(c)} {marcado && <em className="selo">Seu curso</em>}
                    </td>
                    <td className="num">{fmt(n)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <p className="sub">
          O app junta variações de escrita (como &ldquo;Córrego&rdquo; e &ldquo;CORREGO&rdquo;) e trata
          &ldquo;dreno&rdquo; e &ldquo;dr pluvial&rdquo; como drenagem. Códigos numéricos sem significado aparecem como
          &ldquo;Não informada&rdquo;. &ldquo;Drenagem&rdquo; e &ldquo;Efêmero&rdquo; existem na base, mas não estão na
          lista oficial de valores.
        </p>

        <h3>Tipo de canal</h3>
        <p className="aviso-info">
          Atenção: o dicionário da PBH só diz &ldquo;tipo de canal&rdquo; e <b>não explica cada valor</b>. As leituras
          abaixo são interpretações a partir do próprio nome, e não uma definição oficial.
        </p>
        {statsCursos ? (
          <div className="info-cards">
            {statsCursos.tipos.map(([t, n]) => {
              const marcado = curso && (curso.tipoCanal ?? null) === t;
              return (
                <div key={t ?? 'nd'} className={`info-card${marcado ? ' marcado' : ''}`}>
                  <h4>
                    {rotuloTipo(t)} {marcado && <em className="selo">Seu curso</em>}
                  </h4>
                  <p className="cartao-num">{fmt(n)} trechos</p>
                  <p className="sub">{TIPOS_CANAL_TEXTO[t] ?? TIPOS_CANAL_TEXTO.NAO_INFORMADO}</p>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="sub">Carregando os tipos de canal...</p>
        )}

        <h3>APP (Área de Preservação Permanente)</h3>
        <p>
          A APP é uma faixa ao longo do curso d'água em que, pelo Código Florestal (Lei 12.651/2012), a vegetação deve ser
          preservada e, em geral, não se pode construir. Ela protege a margem contra erosão, ajuda a água da chuva a se
          infiltrar e reduz o risco de assoreamento. O campo APP traz a largura dessa faixa, em metros, para aquele
          trecho.
        </p>
        {statsCursos && (
          <table className="tabela">
            <thead>
              <tr>
                <th>Largura da APP</th>
                <th className="num">Trechos</th>
              </tr>
            </thead>
            <tbody>
              {statsCursos.apps.map(([a, n]) => {
                const marcado = curso && temApp(curso) && (curso.app ?? null) === a;
                return (
                  <tr key={a ?? 'nd'} className={marcado ? 'linha-marcada' : ''}>
                    <td>
                      {a == null ? 'Não informada' : `${fmt(a)} m`} {marcado && <em className="selo">Seu curso</em>}
                    </td>
                    <td className="num">{fmt(n)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <p className="sub">
          Quanto maior o valor, mais larga é a faixa a preservar. Um valor de 0 m indica que o trecho não gera faixa de
          proteção.
        </p>

        <h3>Código Florestal</h3>
        <p>
          Campo da PBH: informa se as características do curso (ou do trecho) estão em conformidade com o Código
          Florestal quanto à geração de APP. Na base aparece como &ldquo;Sim&rdquo; ou &ldquo;Não se aplica&rdquo;.
        </p>
        {statsCursos && (
          <Dl
            itens={statsCursos.florestal.map(([v, n]) => [
              v ?? 'Não informado',
              `${fmt(n)} trechos${curso && (curso.codigoFlorestal ?? null) === v ? ' — seu curso' : ''}`,
            ])}
          />
        )}

        <h3>Extensão do trecho</h3>
        <p className="sub">
          A base não traz o comprimento: o app o calcula somando as distâncias entre os pontos da linha, então é uma
          aproximação. Ele aparece só nesta página.
        </p>
      </Secao>

      {/* ---------------- Análise com IA ---------------- */}
      <Secao id="analise" titulo="Análise com IA">
        <p>
          No mapa, ao ligar o interruptor &ldquo;Ligar modo de análise&rdquo;, aparece um dropdown separado (com a seta roxa) para
          escolher um bairro de Belo Horizonte, ou informar um CEP. Os pontos só aparecem ao clicar em &ldquo;Analisar&rdquo;; desligar o
          interruptor os remove. O app sugere até 25 pontos onde um novo jardim de chuva poderia ser colocado. Cada ponto aparece como um pin roxo, igual ao dos
          jardins de chuva existentes, e o contorno do bairro é desenhado em roxo tracejado.
        </p>

        <h3>Qual IA é usada</h3>
        {infoIA ? (
          <Dl
            itens={[
              ['Modelo de IA', infoIA.modelo],
              ['Provedor', infoIA.provedor],
              ['Chave de acesso', 'A sua própria, colada em Configurações. O site não tem chave própria: a cota (e o custo, se houver) é de quem usa. Uma chave gratuita do Google Gemini basta'],
              ['No mapa', 'O botão "Analisar" usa só os critérios, sem IA, e as justificativas saem em texto automático. A IA só escreve o relatório, no botão "Gerar relatório com IA" dos popups'],
              ['Se a IA falhar', 'Por limite de uso, chave recusada ou provedor fora do ar, o app avisa num pop-up e o relatório não é gerado'],
              ['O que a IA faz', 'Escreve o texto do relatório de um local, com base nos números calculados'],
              ['O que a IA não faz', 'Não escolhe as posições, não altera as estrelas e não vê nada além dos números enviados'],
            ]}
          />
        ) : (
          <p className="sub">Carregando informações da análise...</p>
        )}
        {analise && (
          <p className="sub">
            Na última análise aberta ({analise.bairro.nome}):{' '}
            {analise.ia.usada ? `texto escrito pelo modelo ${analise.ia.modelo} (${analise.ia.provedor}).` : `sem IA. ${analise.ia.motivo ?? ''}`}
          </p>
        )}
        <p className="sub">
          Só dados públicos da PBH e valores calculados são enviados à IA. Sua chave fica guardada cifrada na sua conta;
          o servidor a lê só para repassá-la ao provedor naquela requisição, sem registrá-la. Reabrir o mesmo bairro na
          mesma sessão não repete a consulta.
        </p>

        <h3>Como os pontos são escolhidos</h3>
        <p>
          Isso é feito por cálculo, não pela IA, para que as posições sejam reais e a conta possa ser conferida. O app
          marca pontos a cada {infoIA?.passoM ?? 40} m ao longo da rede de microdrenagem (a rede segue as ruas), nos fins
          de trecho que ficam sem ligação a outra rede ou a um curso d'água, e numa grade de pontos perto de cursos d'água,
          onde pode não haver rede nenhuma. Dá uma nota de 0 a 100 a cada um e escolhe até 25, nesta ordem de prioridade:
        </p>
        <ol>
          <li>um ponto perto de cada <b>encontro de córregos sem microdrenagem</b>;</li>
          <li>locais com <b>córrego perto e sem microdrenagem</b> por perto;</li>
          <li>locais <b>sem jardim de chuva</b> por perto;</li>
          <li>o que sobrar da cota espalha os pontos, para <b>cobrir o bairro</b> por inteiro.</li>
        </ol>
        <p>
          Entre dois pontos fica pelo menos {infoIA?.espacoMinM ?? 150} m (75 m na etapa dos encontros). A ideia é valorizar onde a
          rede falta, principalmente perto de cursos d'água, e não onde ela já existe. Cada pin diz por qual etapa foi escolhido.
          Como o cadastro da PBH pode estar incompleto, todo ponto deve ser confirmado em vistoria.
        </p>
        {infoIA && (
          <div className="info-cards">
            {infoIA.criterios.map((c) => (
              <div key={c.id} className="info-card roxo">
                <h4>{c.nome}</h4>
                <p className="cartao-num">até {c.max} pontos</p>
                <p className="sub">{c.texto}</p>
              </div>
            ))}
          </div>
        )}

        <h3>Estrelas e nota</h3>
        <p>
          Cada critério aparece em uma linha, com uma estrela: <span className="estrela on">★</span> roxa quando o critério
          foi <b>atendido</b> e <span className="estrela off">★</span> cinza quando não. Ao lado vai um texto explicando o
          porquê, com os números do ponto.
        </p>
        {infoIA && (
          <Dl
            itens={[
              [
                'Quando um critério é atendido',
                `Quando o ponto soma pelo menos ${Math.round(infoIA.fracaoAtendido * 100)}% dos pontos do critério: ` +
                  infoIA.criterios.map((c) => `${c.nome} (${c.minimoAtendido} de ${c.max})`).join('; ') +
                  '.',
              ],
              ['Nota', 'A soma dos pontos dos quatro critérios, de 0 a 100. É ela que ordena os pontos sugeridos.'],
              ['Número de estrelas', 'Quantos dos quatro critérios foram atendidos, de 0 a 4.'],
            ]}
          />
        )}
        {sugestao && (
          <p className="sub">
            Seu ponto: {sugestao.estrelas} de {sugestao.maxEstrelas} critérios atendidos, nota {sugestao.nota}/100.
          </p>
        )}

        <h3>Limites desta análise</h3>
        <p className="aviso-info">
          Os pontos são <b>sugestões para vistoria</b>, não projetos. A base não traz declividade, largura de calçada, uso do
          solo, outras redes enterradas, propriedade do terreno nem histórico de alagamentos. Um ponto sobre a rede pode cair
          numa calçada estreita, numa entrada de garagem ou num local sem espaço. Só a vistoria de campo e a PBH podem
          confirmar.
        </p>
        <p className="sub">
          Áreas sem curso d'água nem rede de microdrenagem cadastrados por perto não geram sugestões. Os limites e os nomes dos bairros vêm do
          dataset de bairros populares da PBH, os nomes pelos quais a cidade os conhece (como Serra, Savassi e Centro).
        </p>
      </Secao>

      {/* ---------------- Materiais ---------------- */}
      <Secao id="materiais" titulo="Materiais da rede">
        <p>
          O material é o que o trecho é feito. Ele influencia o atrito da água na parede (e, portanto, quanta água passa),
          quanto o trecho aguenta de peso e de desgaste, e o custo de instalar e conservar.
        </p>
        <p className="aviso-info">
          Atenção: o dicionário de dados da PBH só diz &ldquo;tipo de material utilizado na rede&rdquo; e <b>não explica os
          códigos</b> (RTC, RCC...). As &ldquo;leituras&rdquo; abaixo são interpretações feitas a partir do próprio nome e
          dos números dos dados, e não uma definição oficial.
        </p>

        {stats ? (
          <div className="info-cards">
            {stats.materiais.map(([m, g]) => {
              const meta = MATERIAIS[m];
              const familia = FAMILIAS[m === NAO_INFORMADO ? 'naoInformado' : (meta?.familia ?? 'desconhecido')];
              const diam = [...g.diam.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
              const marcado = materialDoTrecho === m;
              const pistaGaleria =
                m === 'RCC' ? `${fmt(g.galeria)} de ${fmt(g.n)} trechos têm altura × largura` : null;
              return (
                <div key={m} className={`info-card${marcado ? ' marcado' : ''}`}>
                  <h4>
                    {m} {marcado && <em className="selo">Seu trecho</em>}
                  </h4>
                  <p className="cartao-num">
                    {fmt(g.n)} trechos · {fmt(g.comp / 1000)} km
                  </p>
                  <p>
                    <b>{familia.titulo}</b>
                  </p>
                  {meta?.leitura ? (
                    <p className="sub">
                      Leitura (inferência): {meta.leitura} Pista: {pistaGaleria ?? meta.pista}
                    </p>
                  ) : (
                    m !== NAO_INFORMADO && <p className="sub">Sem leitura segura para este código.</p>
                  )}
                  <ul className="info-lista">
                    {familia.impactos.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                  {diam.length > 0 && (
                    <p className="sub">Diâmetros mais comuns: {diam.map(([d, n]) => `${fmt(d)} mm (${fmt(n)})`).join(', ')}.</p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="sub">Carregando os materiais da rede...</p>
        )}
      </Secao>

      {/* ---------------- Seção e diâmetro ---------------- */}
      <Secao id="secao" titulo="Seção e diâmetro">
        <p>
          A <b>seção</b> é o &ldquo;tamanho do buraco&rdquo; por onde a água passa. Em tubos redondos ela é dada pelo{' '}
          <b>diâmetro</b>; em galerias retangulares, pela <b>altura</b> e pela <b>largura</b>. Todas as medidas da base estão
          em milímetros.
        </p>

        <h3>No que o diâmetro impacta</h3>
        <ul className="info-lista">
          <li>
            <b>Capacidade de escoamento:</b> é o efeito mais forte. Com a mesma declividade e o mesmo material, a vazão de um
            tubo cresce com o diâmetro elevado a cerca de 8/3. Na prática, dobrar o diâmetro faz o tubo levar mais de seis
            vezes mais água.
          </li>
          <li>
            <b>Entupimento e manutenção:</b> tubos finos entopem com mais facilidade (folhas, lixo, sedimentos). Estruturas
            grandes dão mais folga, mas custam mais para limpar.
          </li>
          <li>
            <b>Custo e obra:</b> diâmetros maiores exigem valas maiores, mais material e mais tempo de obra.
          </li>
        </ul>

        {stats ? (
          <>
            <h3>Diâmetros mais comuns na rede</h3>
            <table className="tabela">
              <thead>
                <tr>
                  <th>Diâmetro</th>
                  <th className="num">Trechos</th>
                  <th className="num">Capacidade relativa*</th>
                </tr>
              </thead>
              <tbody>
                {stats.diametros.map(([d, n]) => (
                  <tr key={d} className={trecho?.diametro === d ? 'linha-marcada' : ''}>
                    <td>
                      {fmt(d)} mm {trecho?.diametro === d && <em className="selo">Seu trecho</em>}
                    </td>
                    <td className="num">{fmt(n)}</td>
                    <td className="num">{fmt(capacidadeRelativa(d))}×</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="sub">
              *Aproximação: compara tubos circulares cheios, com a mesma declividade e o mesmo material, tomando o de{' '}
              {CAP_REF} mm como 1×. A capacidade real de um trecho também depende da declividade e do estado em que ele
              está, informações que a base não traz.
            </p>

            <h3>Altura × largura (galerias)</h3>
            <p>
              {fmt(stats.galerias)} trechos não têm diâmetro e informam altura e largura, ou seja, são galerias de seção
              retangular. A capacidade delas cresce principalmente com a área da seção (altura × largura): uma galeria de
              2.000 × 2.000 mm tem uma seção de cerca de {Math.round(4e6 / (Math.PI * 500 ** 2))} tubos de 1.000 mm.
              {trecho && (trecho.altura != null || trecho.largura != null) && (
                <em className="selo">Seu trecho é uma galeria</em>
              )}
            </p>
            <p className="sub">
              {fmt(stats.semSecao)} trechos não informam nenhuma medida de seção, então a espessura no mapa é intermediária.
            </p>
          </>
        ) : (
          <p className="sub">Carregando os diâmetros da rede...</p>
        )}
      </Secao>

      {/* ---------------- Comprimento ---------------- */}
      <Secao id="comprimento" titulo="Comprimento">
        <p>
          É o tamanho do trecho, em <b>metros</b>, medido ao longo da linha. A soma de todos os trechos dá a extensão da
          rede.
        </p>
        {stats && (
          <Dl
            itens={[
              ['Extensão total', `${fmt(stats.extensao / 1000)} km`],
              ['Trecho típico (mediana)', `${fmt(stats.mediana)} m`],
              ['Maior trecho', `${fmt(stats.maior)} m`],
              ['Seu trecho', trecho?.comprimento != null ? `${fmt(trecho.comprimento)} m` : null],
            ]}
          />
        )}
        <p className="sub">
          O comprimento ajuda a estimar custo de obra e de manutenção e o quanto de rede há numa região. Ele não diz nada
          sobre o estado do trecho, e trechos muito longos aparecem como uma única linha no mapa.
        </p>
      </Secao>

      {/* ---------------- Como ler o mapa ---------------- */}
      <Secao id="leitura-mapa" titulo="Como ler o mapa">
        <Dl
          itens={[
            ['Pin verde', 'Jardim de chuva disponível para adoção.'],
            ['Pin coral', 'Jardim de chuva já adotado (indisponível).'],
            ['Pin roxo', 'Possível jardim de chuva sugerido pela análise de um bairro (até 25 pontos). Na análise por endereço há um único pin roxo, no local que você marcou, com nota e prioridade; locais em cima de um jardim já existente são recusados. O popup mostra a nota e uma estrela por critério (roxa se atendido, cinza se não).'],
            ['Linhas laranja', 'Trechos da rede de microdrenagem. Todas têm a mesma cor, independentemente do material.'],
            ['Linhas azuis', "Trechos de cursos d'água (rios, ribeirões e córregos). Ficam abaixo da rede e dos pins."],
            ['Linha vermelha com contorno escuro', "O trecho (da rede ou de um curso d'água) que você tocou, enquanto o popup está aberto."],
            ['Espessura da linha', 'Acompanha a seção do trecho (diâmetro, ou a maior medida de altura e largura).'],
          ]}
        />
        <h3>Espessura da linha</h3>
        <ul className="amostras">
          {[
            ['Até 400 mm', { diametro: 400 }],
            ['De 401 a 800 mm', { diametro: 800 }],
            ['De 801 a 1.200 mm', { diametro: 1200 }],
            ['Acima de 1.200 mm', { diametro: 1500 }],
            ['Seção não informada', {}],
          ].map(([rotulo, amostra]) => (
            <li key={rotulo}>
              <i style={{ height: espessura(amostra) }} />
              {rotulo}
            </li>
          ))}
        </ul>
        <p className="sub">
          Toque num trecho da rede ou num curso d'água para ver os dados dele; o botão &ldquo;Informações&rdquo; do popup abre este
          catálogo já na seção do que você tocou.
        </p>
      </Secao>

      {/* ---------------- Fontes ---------------- */}
      <Secao id="fontes" titulo="Fontes">
        <ul className="info-lista">
          <li>
            Programa Adote um Jardim de Chuva:{' '}
            <a href={FONTE_JARDINS} target="_blank" rel="noreferrer">
              dados.pbh.gov.br
            </a>
          </li>
          <li>
            Bairro popular:{' '}
            <a href={FONTE_BAIRROS} target="_blank" rel="noreferrer">
              dados.pbh.gov.br
            </a>
          </li>
          <li>
            Curso d'água:{' '}
            <a href={FONTE_CURSOS} target="_blank" rel="noreferrer">
              dados.pbh.gov.br
            </a>
          </li>
          <li>
            Rede Microdrenagem:{' '}
            <a href={FONTE_REDE} target="_blank" rel="noreferrer">
              dados.pbh.gov.br
            </a>{' '}
            (licença CC-BY)
          </li>
        </ul>
        <p className="sub">
          As definições dos campos vêm dos dicionários de dados da PBH. As explicações sobre materiais e diâmetros são
          conhecimento geral de engenharia, em termos gerais, e não substituem uma avaliação técnica de um trecho
          específico.
        </p>
      </Secao>
    </div>
  );
}
