import { useEffect, useRef, useState } from 'react';

/**
 * Dropdown próprio (lista em flex, texto quebra linha) — a lista nativa do <select>
 * não quebra texto e pode passar da largura da tela no celular.
 * options: [{ value, titulo, detalhe?, cor? }]
 */
export default function Dropdown({ options, value, onChange, placeholder, disabled, ariaLabel }) {
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(-1);
  const raiz = useRef(null);
  const lista = useRef(null);

  const atual = options.find((o) => o.value === value);

  // fecha ao clicar fora ou ao perder o foco por teclado
  useEffect(() => {
    if (!aberto) return;
    const fora = (e) => !raiz.current?.contains(e.target) && setAberto(false);
    document.addEventListener('pointerdown', fora);
    return () => document.removeEventListener('pointerdown', fora);
  }, [aberto]);

  // mantém o item ativo visível
  useEffect(() => {
    if (aberto && ativo >= 0) lista.current?.children[ativo]?.scrollIntoView({ block: 'nearest' });
  }, [aberto, ativo]);

  function abrir() {
    setAtivo(Math.max(0, options.findIndex((o) => o.value === value)));
    setAberto(true);
  }

  function escolher(v) {
    onChange(v);
    setAberto(false);
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') return setAberto(false);
    if (!['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) return;
    e.preventDefault();
    if (!aberto) return abrir();
    if (e.key === 'ArrowDown') setAtivo((i) => Math.min(options.length - 1, i + 1));
    else if (e.key === 'ArrowUp') setAtivo((i) => Math.max(0, i - 1));
    else if (options[ativo]) escolher(options[ativo].value);
  }

  return (
    <div className="dd" ref={raiz} onKeyDown={onKeyDown}>
      <button
        type="button"
        className="dd-btn"
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (aberto ? setAberto(false) : abrir())}
      >
        <span className="dd-txt">
          {atual ? (
            <>
              {atual.cor && <i className="dd-dot" style={{ background: atual.cor }} />}
              {atual.titulo}
            </>
          ) : (
            placeholder
          )}
        </span>
        <svg className="dd-seta" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {aberto && (
        <ul className="dd-lista" role="listbox" ref={lista}>
          {options.map((o, i) => (
            <li
              key={o.value}
              role="option"
              aria-selected={o.value === value}
              className={`dd-item${i === ativo ? ' ativo' : ''}${o.value === value ? ' sel' : ''}`}
              onClick={() => escolher(o.value)}
              onPointerEnter={() => setAtivo(i)}
            >
              {o.cor && <i className="dd-dot" style={{ background: o.cor }} />}
              <span className="dd-corpo">
                <span className="dd-titulo">{o.titulo}</span>
                {o.detalhe && <span className="dd-detalhe">{o.detalhe}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
