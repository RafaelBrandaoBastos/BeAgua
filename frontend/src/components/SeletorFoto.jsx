import { useRef, useState } from 'react';

/** Reduz a imagem escolhida para um JPEG quadrado de 256 px (data URL), bem abaixo do limite de 500 KB do servidor. */
export function reduzirFoto(arquivo) {
  return new Promise((ok, falha) => {
    if (!/^image\/(png|jpeg|webp|gif|bmp)$/.test(arquivo.type)) return falha(new Error('Escolha uma imagem (PNG, JPEG ou WebP).'));
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      const lado = Math.min(img.width, img.height);
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 256, 256);
      g.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 256, 256);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      falha(new Error('Não foi possível ler essa imagem.'));
    };
    img.src = url;
  });
}

/** Círculo com a foto (ou a inicial do nome) e botão para escolher. `onEscolher(dataUrl)` recebe a foto já reduzida. */
export default function SeletorFoto({ foto, nome = '?', onEscolher, onRemover, desabilitado, rotulo = 'Escolher foto' }) {
  const entrada = useRef(null);
  const [erro, setErro] = useState('');

  async function aoEscolher(e) {
    const arq = e.target.files?.[0];
    e.target.value = '';
    if (!arq) return;
    setErro('');
    try {
      onEscolher(await reduzirFoto(arq));
    } catch (err) {
      setErro(err.message);
    }
  }

  return (
    <div className="seletor-foto">
      <div className="avatar-grande" aria-hidden={!foto}>
        {foto ? <img src={foto} alt="Foto de perfil" /> : <span>{(nome[0] || '?').toUpperCase()}</span>}
      </div>
      <div className="seletor-foto-acoes">
        <input ref={entrada} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={aoEscolher} />
        <button type="button" className="btn-sec" disabled={desabilitado} onClick={() => entrada.current?.click()}>
          {rotulo}
        </button>
        {foto && onRemover && (
          <button type="button" className="btn-sec" disabled={desabilitado} onClick={onRemover}>
            Remover foto
          </button>
        )}
        {erro && <p className="erro">{erro}</p>}
      </div>
    </div>
  );
}
