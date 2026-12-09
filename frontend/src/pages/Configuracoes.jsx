import { useEffect, useState } from 'react';
import { IconRefresh } from '../components/Icons.jsx';
import { limparCacheAnalise } from '../hooks/useAnalise.js';
import { limparCacheCursos } from '../hooks/useCursos.js';
import { limparCacheJardins } from '../hooks/useMapa.js';
import { limparCacheRede } from '../hooks/useRede.js';
import { getDados, atualizarDados } from '../services/api.js';
import { ChaveIA, ContaUsuario } from './ConfigConta.jsx';

const fmtTamanho = (b) =>
  b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

export default function Configuracoes() {
  const [arquivos, setArquivos] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');

  useEffect(() => {
    getDados().then(setArquivos).catch((e) => setErro(e.message));
  }, []);

  async function handleAtualizar() {
    setCarregando(true);
    setErro('');
    setMensagem('');
    try {
      const r = await atualizarDados();
      limparCacheJardins();
      limparCacheRede();
      limparCacheCursos();
      limparCacheAnalise();
      setMensagem(
        `${r.novos} novo(s), ${r.atualizados} atualizado(s), ${r.inalterados} inalterado(s)` +
          (r.removidos ? `, ${r.removidos} antigo(s) removido(s)` : '') +
          (r.erros ? `, ${r.erros} com erro` : '') +
          '.',
      );
      setArquivos(await getDados());
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="pagina">
      <h1>Configurações</h1>
      <ContaUsuario />

      <ChaveIA />

      <div className="box">
        <h2>Dados</h2>
        <button className="btn" onClick={handleAtualizar} disabled={carregando}>
          <IconRefresh className={carregando ? 'girando' : ''} />
          {carregando ? 'Atualizando...' : 'Atualizar dados'}
        </button>
        {mensagem && <p className="ok">{mensagem}</p>}
        {erro && <p className="erro">{erro}</p>}

        <h3>Dados baixados ({arquivos.length})</h3>
        {arquivos.length === 0 ? (
          <p className="sub">Nenhum arquivo baixado ainda.</p>
        ) : (
          <ul className="lista">
            {arquivos.map((a) => (
              <li key={`${a.dataset}/${a.nome}`}>
                <span className="nome">
                  <span className="tag">{a.dataset}</span>
                  {a.nome}
                </span>
                <span className="meta">
                  {fmtTamanho(a.tamanho)} · {new Date(a.modificadoEm).toLocaleString('pt-BR')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
