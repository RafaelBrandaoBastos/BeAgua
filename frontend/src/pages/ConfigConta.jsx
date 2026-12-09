import { useState } from 'react';
import SeletorFoto from '../components/SeletorFoto.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { removerChaveConta, removerFoto, salvarChaveConta, salvarFoto, salvarUsuario, testarChaveIA } from '../services/api.js';

// caixa da chave de IA: fica CIFRADA na sua conta, no servidor; o navegador nunca recebe a chave de volta
export function ChaveIA() {
  const { conta, setConta } = useAuth();
  const [texto, setTexto] = useState('');
  const [mostrar, setMostrar] = useState(false);
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [teste, setTeste] = useState(null); // { ok, texto }
  const salva = conta.temChave;

  // testa a chave digitada (ainda não salva) ou, se o campo está vazio, a chave salva na conta
  async function testar() {
    setTeste(null);
    if (!texto.trim() && !salva) return;
    setOcupado(true);
    try {
      const r = await testarChaveIA(texto.trim());
      setTeste(r.ok ? { ok: true, texto: `Chave válida. Modelo usado: ${r.modelo} (${r.provedor}).` } : { ok: false, texto: r.erro || 'A chave não funcionou.' });
    } catch (e) {
      setTeste({ ok: false, texto: e.message });
    } finally {
      setOcupado(false);
    }
  }

  async function salvar(e) {
    e.preventDefault();
    const c = texto.trim();
    setAviso('');
    setErro('');
    if (c.length < 8 || /\s/.test(c)) return setErro('A chave parece inválida: não pode ter espaços e é maior que isso.');
    setOcupado(true);
    try {
      setConta(await salvarChaveConta(c));
      setTexto('');
      setTeste(null);
      setAviso('Chave salva (cifrada) na sua conta.');
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }

  async function remover() {
    setAviso('');
    setErro('');
    setOcupado(true);
    try {
      setConta(await removerChaveConta());
      setTeste(null);
      setAviso('Chave removida da sua conta.');
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="box">
      <h2>Chave de IA</h2>
      <p className="sub">
        O relatório com IA do mapa usa a sua própria chave, então a cota (e o custo, se houver) é sua. A análise do mapa não usa
        IA, e sem chave só o relatório não é gerado. Dá para criar uma chave gratuita do Google Gemini em{' '}
        <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
          aistudio.google.com/apikey
        </a>
        , sem ativar cobrança.
      </p>
      <form className="chave-form" onSubmit={salvar}>
        <input
          className="dd-busca"
          type={mostrar ? 'text' : 'password'}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={salva ? `Chave salva (termina em ${conta.chaveFinal}). Cole outra para trocar` : 'Cole sua chave de IA aqui'}
          aria-label="Chave de IA"
          autoComplete="off"
          spellCheck={false}
        />
        <label className="chave-mostrar">
          <input type="checkbox" checked={mostrar} onChange={(e) => setMostrar(e.target.checked)} /> Mostrar
        </label>
        <div className="acoes">
          <button className="btn" type="submit" disabled={ocupado || !texto.trim()}>
            Salvar chave
          </button>
          <button className="btn-sec" type="button" onClick={testar} disabled={ocupado || !(texto.trim() || salva)}>
            {ocupado ? 'Aguarde...' : 'Testar chave'}
          </button>
          {salva && (
            <button className="btn-sec" type="button" onClick={remover} disabled={ocupado}>
              Remover chave
            </button>
          )}
        </div>
      </form>
      {teste && (
        <p className={teste.ok ? 'ok' : 'erro'} role={teste.ok ? 'status' : 'alert'}>
          {teste.texto}
        </p>
      )}
      {aviso && <p className="ok">{aviso}</p>}
      {erro && <p className="erro">{erro}</p>}
      <p className="sub">
        A chave é guardada cifrada na sua conta, no servidor, e nunca volta ao navegador: depois de salva, só aparecem os 4
        últimos caracteres. O servidor a usa apenas para repassá-la ao provedor de IA quando você pede uma análise.
      </p>
    </div>
  );
}

// dados da conta: foto, nome de usuário, e-mail e sair
export function ContaUsuario() {
  const { conta, setConta, sair } = useAuth();
  const [usuario, setUsuario] = useState(conta.usuario);
  const [msg, setMsg] = useState(null); // { ok, texto, onde }
  const [ocupado, setOcupado] = useState(false);

  async function rodar(onde, fn, textoOk) {
    setOcupado(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ ok: true, texto: textoOk, onde });
    } catch (e) {
      setMsg({ ok: false, texto: e.message, onde });
    } finally {
      setOcupado(false);
    }
  }

  const aqui = (onde) =>
    msg?.onde === onde ? (
      <p className={`conta-msg ${msg.ok ? 'ok' : 'erro'}`} role={msg.ok ? 'status' : 'alert'}>
        {msg.texto}
      </p>
    ) : null;

  return (
    <div className="box conta-compacta">
      <h2>Conta do usuário</h2>

      <section className="conta-bloco">
        <h3 className="conta-titulo">Foto de perfil</h3>
        <SeletorFoto
          foto={conta.avatarUrl}
          nome={conta.usuario}
          desabilitado={ocupado}
          rotulo={conta.avatarUrl ? 'Trocar foto' : 'Adicionar foto'}
          onEscolher={(f) => rodar('foto', async () => setConta(await salvarFoto(f)), 'Foto atualizada.')}
          onRemover={() => rodar('foto', async () => setConta(await removerFoto()), 'Foto removida.')}
        />
        {aqui('foto')}
      </section>

      <section className="conta-bloco">
        <h3 className="conta-titulo">Nome de usuário</h3>
        <form
          className="conta-linha"
          onSubmit={(e) => {
            e.preventDefault();
            rodar('usuario', async () => setConta(await salvarUsuario(usuario.trim())), 'Nome de usuário salvo.');
          }}
        >
          <input className="dd-busca" value={usuario} onChange={(e) => setUsuario(e.target.value)} maxLength={30} aria-label="Nome de usuário" autoComplete="username" />
          <button className="btn" type="submit" disabled={ocupado || usuario.trim() === conta.usuario}>
            Salvar
          </button>
        </form>
        {aqui('usuario')}
      </section>

      <section className="conta-bloco">
        <h3 className="conta-titulo">E-mail</h3>
        <p className="conta-email">{conta.email}</p>
      </section>

      <section className="conta-bloco conta-rodape">
        <button className="btn-sec conta-sair" type="button" onClick={sair}>
          Sair da conta
        </button>
      </section>
    </div>
  );
}
