import { useEffect, useRef } from 'react';

// Cloudflare Turnstile. A chave do site é pública (VITE_TURNSTILE_SITE_KEY); o segredo fica só no backend.
// Em desenvolvimento, sem a variável, usa a chave de teste da Cloudflare (que sempre passa) — o backend precisa do segredo de teste equivalente.
const CHAVE_SITE = import.meta.env.VITE_TURNSTILE_SITE_KEY || '1x00000000000000000000AA';
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let carregando = null;
function carregarScript() {
  if (window.turnstile) return Promise.resolve();
  carregando ??= new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.async = true;
    s.onload = ok;
    s.onerror = () => {
      carregando = null;
      falha(new Error('captcha'));
    };
    document.head.appendChild(s);
  });
  return carregando;
}

/** onToken(token) quando resolvido; onToken('') quando expira ou falha. `reiniciar` (número) muda para pedir um captcha novo. */
export default function Captcha({ onToken, reiniciar = 0 }) {
  const caixa = useRef(null);
  const widget = useRef(null);
  const cb = useRef(onToken);
  cb.current = onToken;

  useEffect(() => {
    let vivo = true;
    carregarScript()
      .then(() => {
        if (!vivo || !caixa.current) return;
        widget.current = window.turnstile.render(caixa.current, {
          sitekey: CHAVE_SITE,
          language: 'pt-br',
          callback: (t) => cb.current(t),
          'expired-callback': () => cb.current(''),
          'error-callback': () => cb.current(''),
        });
      })
      .catch(() => cb.current(''));
    return () => {
      vivo = false;
      if (widget.current != null && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, []);

  useEffect(() => {
    if (reiniciar && widget.current != null && window.turnstile) {
      cb.current('');
      window.turnstile.reset(widget.current);
    }
  }, [reiniciar]);

  return <div ref={caixa} className="captcha" />;
}
