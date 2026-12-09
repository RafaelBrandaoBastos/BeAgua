import imgJardim from '../assets/jardim-de-chuva.webp';

const DECRETO = 'https://fazenda.pbh.gov.br/internet/legislacao/formkey.asp?key=1296';
const PROGRAMA = 'https://prefeitura.pbh.gov.br/politica-urbana/informes-tecnicos/smpu-lanca-o-programa-adote-um-jardim-de-chuva';

// Resumo do Decreto nº 18.706/2024 (Programa Adote um Jardim de Chuva, Belo Horizonte). Texto de referência: o decreto e os comunicados da PBH.
export default function RegulamentoJardins() {
  return (
    <section id="regulamento" className="box info-secao">
      <h2>Regulamento do programa Adote um Jardim de Chuva</h2>
      <p className="sub">
        Resumo do{' '}
        <a href={DECRETO} target="_blank" rel="noreferrer">
          Decreto nº 18.706/2024
        </a>{' '}
        da Prefeitura de Belo Horizonte. O que vale é o texto oficial; confira lá os detalhes e eventuais mudanças.
      </p>

      <img className="regul-img" src={imgJardim} alt="Jardim de chuva em uma rua de cidade, com plantas, pedras e um pequeno riacho recebendo a água da chuva" />

      <h3>Quem pode adotar</h3>
      <ul className="regul-lista">
        <li>O responsável pelo imóvel identificado na guia do IPTU, por meio de um termo de adesão.</li>
        <li>Cada imóvel adota um jardim, e cada jardim é adotado por um único imóvel.</li>
        <li>O imóvel precisa ficar no mesmo trecho do logradouro público em que está o jardim.</li>
        <li>Havendo mais de um interessado, vale o imóvel mais próximo do jardim; se a distância for igual, há sorteio.</li>
      </ul>

      <h3>O que o adotante assume (com recursos próprios)</h3>
      <p className="regul-sub">Manutenção, no mínimo:</p>
      <ul className="regul-lista">
        <li>limpeza, com varrição regular e retirada de objetos que obstruam a entrada e a saída da água;</li>
        <li>rega, na frequência definida no manual técnico;</li>
        <li>poda, mantendo as plantas dentro do jardim e com até 1,2 m de altura;</li>
        <li>controle de pragas e de ervas daninhas;</li>
        <li>reposição de mudas doentes ou fracas;</li>
        <li>adubação e recomposição do substrato.</li>
      </ul>
      <p className="regul-sub">Monitoramento, no mínimo:</p>
      <ul className="regul-lista">
        <li>identificar processos de erosão e agir para eliminá-los;</li>
        <li>avisar a prefeitura sobre danos e outras ocorrências que prejudiquem o funcionamento do jardim.</li>
      </ul>

      <h3>Benefício</h3>
      <ul className="regul-lista">
        <li>Desconto de até 10% do IPTU anual, limitado a R$ 2.000,00 por imóvel.</li>
        <li>Aplicado no ano seguinte ao das ações, por até 5 anos. Se a manutenção não cobrir o ano todo, o desconto é proporcional aos meses cumpridos.</li>
      </ul>

      <h3>Fiscalização e fim do termo</h3>
      <ul className="regul-lista">
        <li>A Coordenadoria de Atendimento Regional faz vistorias. Se houver descumprimento, o adotante é notificado e tem 30 dias para corrigir, sob pena de cancelamento.</li>
        <li>Se o imóvel mudar de responsável no IPTU, o novo responsável tem 30 dias para dizer se quer manter a adoção.</li>
        <li>Adotar não dá direito de uso privativo do jardim: ele continua sendo um espaço público.</li>
      </ul>

      <h3>Como solicitar</h3>
      <ol className="regul-lista">
        <li>
          Acesse o serviço “Adote um Jardim de Chuva” no Portal de Serviços da PBH e clique em “Solicitar”. A lista dos jardins disponíveis e o manual técnico ficam no mesmo serviço.
        </li>
        <li>Entre com o login único gov.br, preencha as informações e anexe os documentos pedidos no serviço.</li>
        <li>Guarde o número do protocolo enviado por e-mail e acompanhe em “Acompanhe sua Solicitação”.</li>
      </ol>

      <p className="sub">
        Fontes:{' '}
        <a href={DECRETO} target="_blank" rel="noreferrer">
          texto do decreto
        </a>{' '}
        e{' '}
        <a href={PROGRAMA} target="_blank" rel="noreferrer">
          comunicado da Prefeitura
        </a>
        . Informações de 2024; atos posteriores podem ter alterado as regras.
      </p>
    </section>
  );
}
