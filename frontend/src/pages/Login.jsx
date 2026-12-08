import { useState } from 'react';
import Captcha from '../components/Captcha.jsx';
import { IconDrop } from '../components/Icons.jsx';
import SeletorFoto from '../components/SeletorFoto.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { criarConta, esqueciSenha, redefinirSenha } from '../services/api.js';

const RE_USUARIO = /^[A-Za-z0-9_.]{3,30}$/;
const senhaFraca = (s) => s.length < 8 || s.length > 72 || !/[A-Za-z]/.test(s) || !/\d/.test(s);
const MSG_SENHA = 'A senha deve ter de 8 a 72 caracteres, com pelo menos uma letra e um número.';

function Campo({ rotulo, ...props }) {
  return (
    <label className="campo">
      <span>{rotulo}</span>
      <input className="dd-busca" {...props} />
    </label>
  );
}

function FormEntrar({ aoEsquecer, aviso }) {
  const { entrar } = useAuth();
  const [id, setId] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await entrar(id.trim(), senha);
    } catch (err) {
      setErro(err.message);
      setEnviando(false);
    }
  }

  return (
    <form className="login-form" onSubmit={enviar}>
      {aviso && <p className="ok" role="status">{aviso}</p>}
      <Campo rotulo="E-mail ou nome de usuário" value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" autoFocus required maxLength={254} />
      <Campo rotulo="Senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required maxLength={200} />
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="btn" type="submit" disabled={enviando || !id.trim() || !senha}>
        {enviando ? 'Entrando...' : 'Entrar'}
      </button>
      <button type="button" className="link-btn" onClick={aoEsquecer}>
        Esqueci minha senha
      </button>
    </form>
  );
}

function FormCriar({ aoCriar }) {
  const [usuario, setUsuario] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [foto, setFoto] = useState(null);
  const [captcha, setCaptcha] = useState('');
  const [novoCaptcha, setNovoCaptcha] = useState(0);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    if (!RE_USUARIO.test(usuario)) return setErro('O nome de usuário deve ter de 3 a 30 caracteres: letras, números, ponto ou sublinhado.');
    if (senhaFraca(senha)) return setErro(MSG_SENHA);
    if (!captcha) return setErro('Resolva o captcha para continuar.');
    setEnviando(true);
    try {
      await criarConta({ usuario, email: email.trim(), senha, foto, captcha });
      aoCriar();
    } catch (err) {
      setErro(err.message);
      setCaptcha('');
      setNovoCaptcha((n) => n + 1); // o captcha só vale uma vez
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="login-form" onSubmit={enviar}>
      <Campo rotulo="Nome de usuário" value={usuario} onChange={(e) => setUsuario(e.target.value.trim())} autoComplete="username" autoFocus required maxLength={30} />
      <Campo rotulo="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required maxLength={254} />
      <Campo rotulo="Senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="new-password" required maxLength={72} />
      <p className="sub">Mínimo de 8 caracteres, com letra e número.</p>
      <div className="campo">
        <span>Foto (opcional)</span>
        <SeletorFoto foto={foto} nome={usuario} onEscolher={setFoto} onRemover={() => setFoto(null)} desabilitado={enviando} />
      </div>
      <Captcha onToken={setCaptcha} reiniciar={novoCaptcha} />
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="btn" type="submit" disabled={enviando || !captcha}>
        {enviando ? 'Criando...' : 'Criar conta'}
      </button>
    </form>
  );
}

function FormEsqueci({ aoVoltar, aoConcluir }) {
  const [etapa, setEtapa] = useState(1);
  const [id, setId] = useState('');
  const [codigo, setCodigo] = useState('');
  const [nova, setNova] = useState('');
  const [info, setInfo] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function pedir(e) {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await esqueciSenha(id.trim());
      setInfo('Se essa conta existir, enviamos um código de 6 dígitos para o e-mail dela. Ele vale por pouco tempo.');
      setEtapa(2);
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  async function trocar(e) {
    e.preventDefault();
    setErro('');
    if (senhaFraca(nova)) return setErro(MSG_SENHA);
    setEnviando(true);
    try {
      await redefinirSenha({ identificador: id.trim(), codigo: codigo.trim(), novaSenha: nova });
      aoConcluir();
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return etapa === 1 ? (
    <form className="login-form" onSubmit={pedir}>
      <p className="sub">Informe seu e-mail ou nome de usuário. Enviaremos um código para o e-mail da conta.</p>
      <Campo rotulo="E-mail ou nome de usuário" value={id} onChange={(e) => setId(e.target.value)} autoFocus required maxLength={254} />
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="btn" type="submit" disabled={enviando || !id.trim()}>
        {enviando ? 'Enviando...' : 'Enviar código'}
      </button>
      <button type="button" className="link-btn" onClick={aoVoltar}>
        Voltar ao login
      </button>
    </form>
  ) : (
    <form className="login-form" onSubmit={trocar}>
      <p className="ok" role="status">{info}</p>
      <Campo rotulo="Código recebido" value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={10} />
      <Campo rotulo="Nova senha" type="password" value={nova} onChange={(e) => setNova(e.target.value)} autoComplete="new-password" required maxLength={72} />
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="btn" type="submit" disabled={enviando || codigo.length < 6 || !nova}>
        {enviando ? 'Salvando...' : 'Trocar senha'}
      </button>
      <button type="button" className="link-btn" onClick={() => setEtapa(1)}>
        Pedir outro código
      </button>
    </form>
  );
}

export default function Login() {
  const [modo, setModo] = useState('entrar'); // entrar | criar | esqueci
  const [aviso, setAviso] = useState('');
  const ir = (m) => {
    setAviso('');
    setModo(m);
  };

  return (
    <div className="login">
      <div className="login-marca">
        <IconDrop className="login-gota" />
        <span className="login-nome">BeAgua</span>
      </div>

      <div className="login-caixa">
        {modo !== 'esqueci' && (
          <div className="login-abas" role="tablist">
            <button type="button" role="tab" aria-selected={modo === 'entrar'} className={`login-aba ${modo === 'entrar' ? 'ativa' : ''}`} onClick={() => ir('entrar')}>
              Login
            </button>
            <button type="button" role="tab" aria-selected={modo === 'criar'} className={`login-aba ${modo === 'criar' ? 'ativa' : ''}`} onClick={() => ir('criar')}>
              Criar conta
            </button>
          </div>
        )}
        {modo === 'esqueci' && <h2 className="login-titulo">Recuperar senha</h2>}

        {modo === 'entrar' && <FormEntrar aviso={aviso} aoEsquecer={() => ir('esqueci')} />}
        {modo === 'criar' && (
          <FormCriar
            aoCriar={() => {
              setAviso('Conta criada! Entre com seu e-mail ou nome de usuário.');
              setModo('entrar');
            }}
          />
        )}
        {modo === 'esqueci' && (
          <FormEsqueci
            aoVoltar={() => ir('entrar')}
            aoConcluir={() => {
              setAviso('Senha trocada! Entre com a nova senha.');
              setModo('entrar');
            }}
          />
        )}
      </div>
    </div>
  );
}
