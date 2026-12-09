import { useEffect, useMemo, useRef, useState } from 'react';

const semAcento = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Dropdown com campo de busca (para listas longas, como os bairros). Mesmo visual do Dropdown;
 * a cor de destaque muda pela classe em `className` (ex.: "dd-roxo").
 * options: [{ value, titulo, detalhe? }]
 */
export default function DropdownBusca({
  options,
  value,
  onChange,
  placeholder,
  ariaLabel,
  buscaPlaceholder,
  className = '',
  disabled,
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState('');
  const [ativo, setAtivo] = useState(0);
  const raiz = useRef(null);
  const lista = useRef(null);
  const campo = useRef(null);

  const atual = options.find((o) => o.value === value);
  const filtradas = useMemo(() => {
    const q = semAcento(busca.trim());
    return q ? options.filter((o) => semAcento(`${o.titulo} ${o.detalhe ?? ''}`).includes(q)) : options;
  }, [options, busca]);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e) => !raiz.current?.contains(e.target) && setAberto(false);
    document.addEventListener('pointerdown', fora);
    campo.current?.focus();
    return () => document.removeEventListener('pointerdown', fora);
  }, [aberto]);

  useEffect(() => setAtivo(0), [busca]);
  useEffect(() => {
    if (aberto) lista.current?.children[ativo]?.scrollIntoView({ block: 'nearest' });
  }, [aberto, ativo]);

  function escolher(v) {
    onChange(v);
    setAberto(false);
    setBusca('');
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') return setAberto(false);
    if (!aberto || !['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'ArrowDown') setAtivo((i) => Math.min(filtradas.length - 1, i + 1));
    else if (e.key === 'ArrowUp') setAtivo((i) => Math.max(0, i - 1));
    else if (filtradas[ativo]) escolher(filtradas[ativo].value);
  }

  return (
    <div className={`dd ${className}`} ref={raiz} onKeyDown={onKeyDown}>
      <button
        type="button"
        className="dd-btn"
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => setAberto((a) => !a)}
      >
        <span className="dd-txt">{atual ? atual.titulo : placeholder}</span>
        <svg className="dd-seta" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {aberto && (
        <>
          <input
            ref={campo}
            className="dd-busca"
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder={buscaPlaceholder ?? 'Buscar...'}
            aria-label="Buscar"
          />
          <ul className="dd-lista" role="listbox" ref={lista}>
            {filtradas.length === 0 && <li className="dd-vazio">Nada encontrado</li>}
            {filtradas.map((o, i) => (
              <li
                key={o.value}
                role="option"
                aria-selected={o.value === value}
                className={`dd-item${i === ativo ? ' ativo' : ''}${o.value === value ? ' sel' : ''}`}
                onClick={() => escolher(o.value)}
                onPointerEnter={() => setAtivo(i)}
              >
                <span className="dd-corpo">
                  <span className="dd-titulo">{o.titulo}</span>
                  {o.detalhe && <span className="dd-detalhe">{o.detalhe}</span>}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
