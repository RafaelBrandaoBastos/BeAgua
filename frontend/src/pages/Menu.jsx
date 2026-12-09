import { Link } from 'react-router-dom';
import imgJardim from '../assets/jardim-de-chuva.webp';
import { IconInfo, IconMap, IconSettings } from '../components/Icons.jsx';
import AtualizandoDados from '../components/AtualizandoDados.jsx';
import { useDadosDoServidor } from '../hooks/useDadosDoServidor.js';
import { estaDisponivel, useMapa } from '../hooks/useMapa.js';

export default function Menu() {
  const { pronto, atualizando } = useDadosDoServidor();
  const { itens } = useMapa(pronto);
  const disp = itens.filter(estaDisponivel).length;

  return (
    <div className="pagina">
      {atualizando && <AtualizandoDados tela />}
      <h1>Programa Adote um Jardim de Chuva</h1>
      <p className="sub">Belo Horizonte — acompanhe os locais disponíveis para adoção.</p>

      <div className="stats">
        <div className="stat azul">
          <strong>{itens.length}</strong>
          <span>locais</span>
        </div>
        <div className="stat verde">
          <strong>{disp}</strong>
          <span>disponíveis</span>
        </div>
        <div className="stat vermelho">
          <strong>{itens.length - disp}</strong>
          <span>indisponíveis</span>
        </div>
      </div>

      <section className="sobre">
        <img className="sobre-img" src={imgJardim} alt="Jardim de chuva em uma rua de cidade, com plantas, pedras e um pequeno riacho recebendo a água da chuva" />
        <div className="sobre-txt">
          <h2>O que é um jardim de chuva?</h2>
          <p>
            É um canteiro rebaixado, com plantas e pedras, que recebe a água da chuva das ruas e calçadas. Ele a retém e a
            deixa infiltrar aos poucos, o que reduz alagamentos, filtra a poluição e ainda deixa a cidade mais verde.
          </p>
          <Link to="/informacoes" className="sobre-link">
            Saiba mais em Informações →
          </Link>
        </div>
      </section>
      <div className="cards">
        <Link to="/mapa" className="card">
          <IconMap className="card-ico" />
          <h2>Mapa</h2>
          <p>Veja no mapa os jardins disponíveis e indisponíveis.</p>
        </Link>
        <Link to="/informacoes" className="card">
          <IconInfo className="card-ico" />
          <h2>Informações</h2>
          <p>Resumo da rede de microdrenagem e detalhes dos trechos.</p>
        </Link>
        <Link to="/configuracoes" className="card">
          <IconSettings className="card-ico" />
          <h2>Configurações</h2>
          <p>Atualize os dados e veja os arquivos baixados.</p>
        </Link>
      </div>
    </div>
  );
}
