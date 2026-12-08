import { useState } from 'react';

/**
 * Pop-ups sobre o mapa para erros e avisos (em vez de texto solto no painel).
 * avisos: [{ tipo: 'erro' | 'aviso', texto }]. Cada um pode ser fechado; se o texto mudar, volta a aparecer.
 */
export default function AvisosMapa({ avisos }) {
  const [fechados, setFechados] = useState(() => new Set());
  const visiveis = avisos.filter((a) => !fechados.has(`${a.tipo}:${a.texto}:${a.id ?? ''}`));
  if (!visiveis.length) return null;

  return (
    <div className="avisos-mapa" role="region" aria-label="Avisos">
      {visiveis.map((a) => {
        const chave = `${a.tipo}:${a.texto}:${a.id ?? ''}`;
        return (
          <div key={chave} className={`aviso-pop ${a.tipo}`} role={a.tipo === 'erro' ? 'alert' : 'status'}>
            <span className="aviso-pop-icone" aria-hidden="true">
              {a.tipo === 'erro' ? '!' : 'i'}
            </span>
            <p>{a.texto}</p>
            <button
              type="button"
              className="aviso-pop-fechar"
              aria-label="Fechar aviso"
              onClick={() => setFechados((f) => new Set(f).add(chave))}
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
