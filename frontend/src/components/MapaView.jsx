import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { COR_CONTORNO, COR_REDE, COR_SELECAO, esc, espessura, popupRede } from './redeEstilo.js';
import { COR_CURSO, ESPESSURA_CURSO, popupCurso } from './cursosEstilo.js';
import { COR_IA, popupSugestao } from './analiseEstilo.js';
import { estaDisponivel } from '../hooks/useMapa.js';

// ícone "i" dentro de um círculo (mesmo desenho do header)
const ICONE_INFO =
  '<svg viewBox="0 0 24 24" width="1.2em" height="1.2em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 11v6"/><path d="M12 7.2h.01" stroke-width="3"/></svg>';

const COR = { disponivel: '#6BCB77', indisponivel: '#FF6B6B' };

// folha com linhas de texto: ícone do botão do relatório
const ICONE_RELATORIO =
  '<svg viewBox="0 0 24 24" width="1.2em" height="1.2em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M9 17h4"/></svg>';

function centro(poligono) {
  const n = poligono.length;
  return [poligono.reduce((s, p) => s + p[0], 0) / n, poligono.reduce((s, p) => s + p[1], 0) / n];
}

// gota d'água dentro do pin (padrão dos jardins)
const GLIFO_GOTA = '<path d="M20 8c-4 5-7 8.5-7 12a7 7 0 0 0 14 0c0-3.5-3-7-7-12z" fill="#fff"/>';
// ícone universal de arrastar (setas nas 4 direções), no mesmo lugar da gota
const GLIFO_MOVER =
  '<g transform="translate(9.6 6.6) scale(.85)" fill="#1d2b45"><path d="M10 9h4V6h3l-5-5-5 5h3v3zm-1 1H6V7l-5 5 5 5v-3h3v-4zm14 2l-5-5v3h-3v4h3v3l5-5zm-9 3h-4v3H7l5 5 5-5h-3v-3z"/></g>';

function icone(cor, selecionado, glifo = GLIFO_GOTA) {
  const w = selecionado ? 64 : 48;
  const h = Math.round(w * 1.2);
  return L.divIcon({
    className: `pin${selecionado ? ' pin-sel' : ''}`,
    iconSize: [w, h],
    iconAnchor: [w / 2, h],
    popupAnchor: [0, -h],
    html: `<svg viewBox="0 0 40 48" width="${w}" height="${h}" aria-hidden="true">
      <path d="M20 46C20 46 3 29 3 17a17 17 0 0 1 34 0c0 12-17 29-17 29z" fill="${cor}" stroke="#fff" stroke-width="3"/>
      ${glifo}</svg>`,
  });
}

/** itens: já filtrados; disponivel: define a cor; selecionadoId/onSelect: seleção controlada */
export default function MapaView({
  itens,
  rede,
  cursos,
  analise,
  selecionadoId,
  onSelect,
  onInfoRede,
  onInfoCurso,
  onInfoJardim,
  onInfoSugestao,
  pendente,
  onMoverPendente,
  onConfirmarPendente,
  onApagarPendente,
  confirmandoPendente,
  pendenteConfirmado,
  onGerarRelatorio,
  onGerarRelatorioPonto,
}) {
  const relatorioRef = useRef(onGerarRelatorio);
  relatorioRef.current = onGerarRelatorio;
  const relatorioPontoRef = useRef(onGerarRelatorioPonto);
  relatorioPontoRef.current = onGerarRelatorioPonto;
  const camadaPendente = useRef(null);
  const acoesPendente = useRef({});
  const elPendente = useRef(null);
  acoesPendente.current = { mover: onMoverPendente, confirmar: onConfirmarPendente, apagar: onApagarPendente };
  const camadaAnalise = useRef(null);
  const onInfoSugestaoRef = useRef(onInfoSugestao);
  onInfoSugestaoRef.current = onInfoSugestao;
  const el = useRef(null);
  const onInfoJardimRef = useRef(onInfoJardim);
  onInfoJardimRef.current = onInfoJardim;
  const selecaoRede = useRef(null);
  const selecaoPopup = useRef(null);
  const onInfoRedeRef = useRef(onInfoRede);
  onInfoRedeRef.current = onInfoRede;
  const camadaRede = useRef(null);
  const rendererRede = useRef(null);
  const onInfoCursoRef = useRef(onInfoCurso);
  onInfoCursoRef.current = onInfoCurso;
  const camadaCursos = useRef(null);
  const rendererCursos = useRef(null);
  const origemSelecao = useRef(null); // 'rede' | 'cursos': quem é dono do popup/seleção aberto
  const mapa = useRef(null);
  const camada = useRef(null);
  const marcadores = useRef(new Map());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Voa até o local. No celular o painel flutuante cobre o topo e o popup abre acima do pin,
  // então o pin é posicionado abaixo do painel, com espaço para o popup entre os dois.
  function centrarNo(latlng) {
    const m = mapa.current;
    const zoom = Math.max(m.getZoom(), 16);
    let centro = latlng;
    if (window.innerWidth < 600) {
      const tam = m.getSize();
      const painel = el.current.parentElement.querySelector('.painel-ia');
      const base = painel ? painel.getBoundingClientRect().bottom - el.current.getBoundingClientRect().top : 0;
      const ALTURA_POPUP = 190;
      const ALTURA_PIN = 58;
      const yDesejado = Math.min(tam.y - 40, base + ALTURA_POPUP + ALTURA_PIN);
      const desloc = yDesejado - tam.y / 2; // quanto o pin deve ficar abaixo do centro
      centro = m.unproject(m.project(latlng, zoom).subtract([0, desloc]), zoom);
    }
    m.flyTo(centro, zoom, { duration: 0.6 });
  }

  useEffect(() => {
    mapa.current = L.map(el.current, { zoomControl: false }).setView([-19.92, -43.94], 12);
    L.control.zoom({ position: 'bottomright' }).addTo(mapa.current);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(mapa.current);
    camada.current = L.featureGroup().addTo(mapa.current);
    // a rede fica abaixo dos pins; canvas aguenta as ~14 mil linhas
    mapa.current.createPane('rede').style.zIndex = 450;
    rendererRede.current = L.canvas({ pane: 'rede', padding: 0.5, tolerance: 6 });
    mapa.current.createPane('mascara').style.zIndex = 460; // clareia o que está fora da área analisada (acima dos tiles, da rede e dos cursos)
    // rede e cursos dividem o mesmo canvas: com dois canvas empilhados, o de cima engole os cliques e o de baixo (cursos) nunca os recebe
    rendererCursos.current = rendererRede.current;
    return () => mapa.current.remove();
  }, []);

  // camada da rede de microdrenagem (opcional)
  useEffect(() => {
    camadaRede.current?.remove();
    camadaRede.current = null;
    if (!rede?.length) return;
    const m = mapa.current;
    const linhas = rede.map((i) =>
      L.polyline(i.linha, {
        renderer: rendererRede.current,
        color: COR_REDE,
        weight: espessura(i),
        opacity: 0.85,
      }).on('click', (e) =>
        abrirPopupLinha(i, e.latlng, {
          origem: 'rede',
          html: popupRede(i),
          renderer: rendererRede.current,
          largura: espessura(i),
          onInfo: () => onInfoRedeRef.current?.(i.id),
        }),
      ),
    );
    camadaRede.current = L.layerGroup(linhas).addTo(m);
    return () => fecharSelecao('rede'); // rede desligada/recarregada: fecha o popup e a seleção
  }, [rede]);

  // camada dos cursos d'água (opcional)
  useEffect(() => {
    camadaCursos.current?.remove();
    camadaCursos.current = null;
    if (!cursos?.length) return;
    const m = mapa.current;
    const linhas = cursos.map((c) =>
      L.polyline(c.linha, {
        renderer: rendererCursos.current,
        color: COR_CURSO,
        weight: ESPESSURA_CURSO,
        opacity: 0.9,
      }).on('click', (e) =>
        abrirPopupLinha(c, e.latlng, {
          origem: 'cursos',
          html: popupCurso(c),
          renderer: rendererCursos.current,
          largura: ESPESSURA_CURSO,
          onInfo: () => onInfoCursoRef.current?.(c.id),
        }),
      ),
    );
    camadaCursos.current = L.layerGroup(linhas).addTo(m);
    linhas.forEach((l) => l.bringToBack()); // os cursos ficam desenhados abaixo da rede
    return () => fecharSelecao('cursos');
  }, [cursos]);

  function fecharSelecao(origem) {
    if (origemSelecao.current !== origem) return;
    selecaoPopup.current?.close();
    limparSelecaoRede();
  }

  // popup do jardim de chuva, com botão que leva ao catálogo (seção "Jardins de chuva")
  function popupJardim(i) {
    const conteudo = document.createElement('div');
    conteudo.innerHTML =
      `<b>${esc(i.endereco)}</b> (#${esc(i.id)})<br>${esc(i.bairro)} — ${esc(i.regional)}` +
      `<br>Área: ${esc(i.area)} m²<br>${esc(i.disponibilidade)}` +
      `<div class="popup-acoes"><button type="button" class="popup-btn" data-a="info">${ICONE_INFO} Informações</button></div>` +
      // jardim indisponível (já adotado): o botão fica cinza e desabilitado
      `<div class="popup-acoes"><button type="button" class="popup-btn azul" data-a="relatorio"${
        estaDisponivel(i) ? '' : ' disabled title="Só é possível gerar o relatório de jardins disponíveis"'
      }>${ICONE_RELATORIO} Gerar relatório com IA</button></div>`;
    conteudo.querySelector('[data-a="info"]').addEventListener('click', () => onInfoJardimRef.current?.(i.id));
    ligarBotaoRelatorio(conteudo.querySelector('[data-a="relatorio"]'), (status) => relatorioRef.current?.(i, status));
    return conteudo;
  }

  // botão "Gerar relatório com IA": gira e mostra o andamento enquanto o relatório é feito
  function ligarBotaoRelatorio(botao, gerar) {
    botao.addEventListener('click', async () => {
      const original = botao.innerHTML;
      const status = (t) => {
        botao.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${esc(t)}</span>`;
      };
      if (botao.dataset.ocupado) return;
      botao.dataset.ocupado = '1'; // ocupado, mas ainda azul (cinza é só para indisponível)
      status('Aguardando modelo');
      try {
        await gerar(status);
      } finally {
        delete botao.dataset.ocupado;
        botao.innerHTML = original;
      }
    });
  }

  // Trecho selecionado: contorno escuro + amarelo por cima, enquanto o popup estiver aberto
  function limparSelecaoRede() {
    selecaoRede.current?.remove();
    selecaoRede.current = null;
  }

  // Popup de um trecho (rede ou curso) com botão "Informações" e destaque em vermelho enquanto aberto
  function abrirPopupLinha(i, latlng, { origem, html, renderer, largura, onInfo }) {
    const m = mapa.current;
    const conteudo = document.createElement('div');
    conteudo.innerHTML = `${html}<div class="popup-acoes"><button type="button" class="popup-btn">${ICONE_INFO} Informações</button></div>`;
    conteudo.querySelector('.popup-btn').addEventListener('click', onInfo);

    const popup = L.popup({ autoPan: false, maxWidth: 260 }).setLatLng(latlng).setContent(conteudo);
    popup.openOn(m); // fecha o popup anterior (e a seleção dele) antes de desenhar a nova
    limparSelecaoRede();
    const opcoes = { renderer, interactive: false, lineCap: 'round' };
    selecaoRede.current = L.layerGroup([
      L.polyline(i.linha, { ...opcoes, color: COR_CONTORNO, weight: largura + 6, opacity: 0.9 }),
      L.polyline(i.linha, { ...opcoes, color: COR_SELECAO, weight: largura + 3, opacity: 1 }),
    ]).addTo(m);
    popup.once('remove', () => {
      // só limpa se a seleção ainda for a deste popup
      if (selecaoPopup.current === popup) limparSelecaoRede();
    });
    selecaoPopup.current = popup;
    origemSelecao.current = origem;
  }

  // recria marcadores quando a lista (ou o modo) muda
  useEffect(() => {
    camada.current.clearLayers();
    marcadores.current.clear();
    itens.forEach((i) => {
      const cor = i.disponibilidade === 'Disponível' ? COR.disponivel : COR.indisponivel;
      const m = L.marker(centro(i.poligono), { icon: icone(cor, false), title: i.endereco })
        .bindPopup(
          () => popupJardim(i),
          // o enquadramento é feito por centrarNo(), que já considera o painel flutuante
          { autoPan: false, maxWidth: 280 },
        )
        .on('click', () => onSelectRef.current?.(i.id))
        .addTo(camada.current);
      marcadores.current.set(i.id, { marker: m, cor });
    });
    if (itens.length) mapa.current.fitBounds(camada.current.getBounds(), { padding: [60, 60] });
  }, [itens]);

  // análise de bairro: contorno roxo + pins roxos com estrelas
  useEffect(() => {
    camadaAnalise.current?.remove();
    camadaAnalise.current = null;
    if (!analise) return;
    const m = mapa.current;
    const grupo = L.featureGroup().addTo(m);
    camadaAnalise.current = grupo;

    const endereco = analise.tipo === 'endereco';
    const aneis = [];
    const contorno = L.featureGroup();
    const estiloContorno = { pane: 'mascara', color: COR_IA, weight: 3, dashArray: '8 6', fillColor: COR_IA, fillOpacity: 0.06, interactive: false };
    if (endereco && analise.circulo) {
      // análise do endereço: círculo de 500 m em volta do local confirmado (em vez do contorno do bairro), sem marcador no centro
      const { lat, lng, raioM } = analise.circulo;
      L.circle([lat, lng], { ...estiloContorno, radius: raioM }).addTo(contorno);
      aneis.push(
        Array.from({ length: 120 }, (_, k) => {
          const a = (k / 120) * 2 * Math.PI;
          return [lat + (raioM / 111320) * Math.sin(a), lng + (raioM / (111320 * Math.cos((lat * Math.PI) / 180))) * Math.cos(a)];
        }),
      );
    } else {
      analise.bairro.poligonos.forEach((pol) => {
        L.polygon(pol, estiloContorno).addTo(contorno);
        aneis.push(...(typeof pol[0]?.[0] === 'number' ? [pol] : pol)); // um anel ou vários (com buracos)
      });
    }
    // máscara: o mundo todo com a área analisada recortada (preenchimento par-ímpar), clareando o resto do mapa
    L.polygon(
      [[[-85, -540], [-85, 540], [85, 540], [85, -540]], ...aneis],
      { pane: 'mascara', stroke: false, fillColor: '#f4f8ff', fillOpacity: 0.78, fillRule: 'evenodd', interactive: false },
    ).addTo(grupo);
    contorno.addTo(grupo);

    analise.pontos.forEach((p) => {
      // mesmo pin dos jardins de chuva existentes, em roxo
      L.marker([p.lat, p.lng], {
        icon: icone(COR_IA, false),
        title: `${p.marcado ? 'Possível jardim no local que você marcou' : 'Possível jardim'}, ${p.estrelas} de ${p.maxEstrelas} critérios atendidos`,
        zIndexOffset: p.marcado ? 700 : 500, // o local marcado fica por cima dos outros
      })
        .bindPopup(
          (marcadorPopup) => {
            const el = document.createElement('div');
            el.innerHTML =
              popupSugestao(p, analise.bairro.nome) +
                            `<div class="popup-acoes"><button type="button" class="popup-btn roxo" data-a="info">${ICONE_INFO} Informações</button></div>` +
              `<div class="popup-acoes"><button type="button" class="popup-btn azul" data-a="relatorio">${ICONE_RELATORIO} Gerar relatório com IA</button></div>`;
            el.querySelector('details')?.addEventListener('toggle', () => marcadorPopup.getPopup()?.update()); // reajusta o tamanho do popup ao abrir/fechar
            el.querySelector('[data-a="info"]')?.addEventListener('click', () => onInfoSugestaoRef.current?.(analise.bairro.id, p.id, endereco ? analise.circulo : null));
            ligarBotaoRelatorio(el.querySelector('[data-a="relatorio"]'), (status) =>
              relatorioPontoRef.current?.({ ...p, bairroNome: analise.bairro?.nome }, status),
            );
            return el;
          },
          { autoPan: true, maxWidth: 300 },
        )
        .addTo(grupo);
    });
    m.fitBounds(contorno.getBounds(), { padding: [60, 60] });
    return () => {
      camadaAnalise.current?.remove();
      camadaAnalise.current = null;
    };
  }, [analise]);

  // pin amarelo do endereço, ainda não confirmado: arrastável, com os botões Confirmar e Apagar acima dele
  useEffect(() => {
    camadaPendente.current?.remove();
    camadaPendente.current = null;
    if (!pendente) return;
    const m = mapa.current;
    const el = document.createElement('div');
    el.className = 'pino-acoes';
    elPendente.current = el;
    el.innerHTML =
      '<span class="pino-dica">Arraste até o local exato</span>' +
      '<span class="pino-botoes"><button type="button" class="popup-btn confirmar" data-a="confirmar">Confirmar</button>' +
      '<button type="button" class="popup-btn apagar" data-a="apagar">Apagar</button></span>';
    el.querySelector('[data-a="confirmar"]').addEventListener('click', () => acoesPendente.current.confirmar?.());
    el.querySelector('[data-a="apagar"]').addEventListener('click', () => acoesPendente.current.apagar?.());
    L.DomEvent.disableClickPropagation(el);

    let vivo = true;
    const marcador = L.marker([pendente.lat, pendente.lng], { icon: icone('#FFC107', false, GLIFO_MOVER), draggable: true, zIndexOffset: 900, title: 'Arraste até o local exato' })
      .bindPopup(el, { autoClose: false, closeOnClick: false, closeButton: false, autoPan: true, offset: [0, 0], className: 'popup-pendente' })
      .on('dragend', (ev) => {
        const { lat, lng } = ev.target.getLatLng();
        acoesPendente.current.mover?.(lat, lng);
      })
      .on('popupclose', () => vivo && setTimeout(() => vivo && marcador.openPopup(), 0)) // os botões ficam sempre à vista
      .addTo(m);
    camadaPendente.current = marcador;
    m.setView([pendente.lat, pendente.lng], Math.max(m.getZoom(), 17));
    marcador.openPopup();
    return () => {
      vivo = false;
      marcador.remove();
      camadaPendente.current = null;
      elPendente.current = null;
    };
  }, [pendente?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Confirmar pedindo o cálculo ao servidor: o botão mostra a bolinha girando e os dois ficam desabilitados
  useEffect(() => {
    const el = elPendente.current;
    if (!el) return;
    const conf = el.querySelector('[data-a="confirmar"]');
    const apag = el.querySelector('[data-a="apagar"]');
    conf.disabled = Boolean(confirmandoPendente);
    apag.disabled = Boolean(confirmandoPendente);
    conf.innerHTML = confirmandoPendente ? '<span class="spinner" aria-hidden="true"></span> Calculando' : 'Confirmar';
    conf.setAttribute('aria-busy', confirmandoPendente ? 'true' : 'false');
    // depois de confirmado, o pin fica parado até o usuário clicar em "Analisar" (só resta Apagar)
    conf.style.display = pendenteConfirmado ? 'none' : '';
    const dica = el.querySelector('.pino-dica');
    if (dica) dica.textContent = pendenteConfirmado ? 'Local confirmado: clique em Analisar' : 'Arraste até o local exato';
    camadaPendente.current?.dragging?.[pendenteConfirmado ? 'disable' : 'enable']();
  }, [confirmandoPendente, pendenteConfirmado, pendente?.id]);

  // destaca e centraliza o item selecionado
  useEffect(() => {
    marcadores.current.forEach(({ marker, cor }, id) => {
      const sel = id === selecionadoId;
      marker.setIcon(icone(cor, sel));
      marker.setZIndexOffset(sel ? 1000 : 0);
    });
    const atual = marcadores.current.get(selecionadoId);
    if (atual) {
      centrarNo(atual.marker.getLatLng());
      atual.marker.openPopup();
    }
  }, [selecionadoId, itens]);

  return <div ref={el} className="mapa" />;
}
