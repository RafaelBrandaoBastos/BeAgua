import { useId, useState } from 'react';

/** Caixa do mapa com cabeçalho que recolhe ou expande o conteúdo (o conteúdo continua montado, só fica oculto). */
export default function PainelRecolhivel({ className, titulo, aberto: abertoInicial = true, children }) {
  const [aberto, setAberto] = useState(abertoInicial);
  const id = useId();
  return (
    <div className={`${className} recolhivel${aberto ? '' : ' recolhido'}`}>
      <button type="button" className="painel-cabeca" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto((a) => !a)}>
        <span>{titulo}</span>
        <svg className="painel-seta" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div id={id} className="painel-corpo" hidden={!aberto}>
        {children}
      </div>
    </div>
  );
}
