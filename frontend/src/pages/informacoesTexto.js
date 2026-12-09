// Textos do catálogo de informações.
// O dicionário de dados da PBH define só o NOME dos campos; os códigos de material (RTC, RCC...)
// NÃO são explicados lá. Por isso as "leituras" abaixo são inferências, marcadas como tal na página.

export const NAO_INFORMADO = 'Não informado';

// famílias de material -> o que muda na prática (conhecimento geral de engenharia, em termos gerais)
export const FAMILIAS = {
  concretoTubular: {
    titulo: 'Tubo de concreto',
    impactos: [
      'Resiste bem às cargas do tráfego e ao peso do solo, por isso é o padrão em ruas e em diâmetros médios e grandes.',
      'A superfície é mais rugosa que a do PVC: a água escoa com mais atrito, então, para a mesma vazão, precisa de diâmetro e declividade adequados.',
      'Com o tempo, as juntas entre tubos podem ser pontos de infiltração de solo e de raízes, e a água ácida ou a abrasão desgastam a parede.',
    ],
  },
  concretoCelular: {
    titulo: 'Galeria de concreto (seção retangular)',
    impactos: [
      'A seção retangular é medida por altura × largura e permite grandes vazões em locais onde não cabe um tubo de grande diâmetro.',
      'Em geral são as estruturas maiores da rede e as que podem ser inspecionadas por dentro.',
      'Por serem grandes, concentram muita água: um problema nelas afeta uma área maior.',
    ],
  },
  pvc: {
    titulo: 'PVC',
    impactos: [
      'A parede é muito lisa: escoa bem mesmo em diâmetros pequenos e não sofre corrosão.',
      'É leve e rápido de instalar, o que reduz o custo da obra.',
      'Resiste menos a cargas externas e a impactos que o concreto, por isso aparece mais em diâmetros pequenos.',
    ],
  },
  desconhecido: {
    titulo: 'Material sem leitura segura',
    impactos: [
      'O dicionário da PBH não explica este código e os dados do app não bastam para deduzi-lo com segurança.',
      'Para saber o material real, e como ele afeta durabilidade e capacidade, é preciso confirmar com a PBH.',
    ],
  },
  naoInformado: {
    titulo: 'Material não informado',
    impactos: [
      'O cadastro não traz o material desses trechos. Eles aparecem no mapa normalmente, mas não dá para avaliar durabilidade nem rugosidade.',
      'A maioria deles também não informa o diâmetro: o dado da seção está incompleto.',
    ],
  },
};

// leitura provável de cada código + família de impacto
export const MATERIAIS = {
  RTC: {
    leitura: 'Provavelmente "rede tubular de concreto".',
    familia: 'concretoTubular',
    pista: 'quase todos os trechos têm diâmetro (tubo circular), e o concreto é o material mais comum em redes de rua.',
  },
  RCC: {
    leitura: 'Provavelmente "rede celular de concreto" (galeria de seção retangular).',
    familia: 'concretoCelular',
    pista: 'a quase totalidade dos trechos tem altura × largura em vez de diâmetro.',
  },
  RTPVC: {
    leitura: 'Provavelmente "rede tubular de PVC".',
    familia: 'pvc',
    pista: 'o nome contém PVC e todos os trechos têm diâmetro.',
  },
  PVC: {
    leitura: 'Rede de PVC.',
    familia: 'pvc',
    pista: 'o nome indica o material.',
  },
  RTM: { leitura: null, familia: 'desconhecido', pista: null },
  RTMB: { leitura: null, familia: 'desconhecido', pista: null },
  RT: { leitura: null, familia: 'desconhecido', pista: null },
};
