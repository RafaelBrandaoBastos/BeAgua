/** Mapa/tela descolorida com a bolinha girando e "Atualizando dados" no centro (enquanto o servidor baixa os arquivos da PBH). */
export default function AtualizandoDados({ tela = false }) {
  return (
    <div className={`mapa-atualizando${tela ? ' tela' : ''}`} role="status" aria-live="polite">
      <div className="mapa-atualizando-caixa">
        <span className="spinner-grande" aria-hidden="true" />
        <span>Atualizando dados</span>
      </div>
    </div>
  );
}
