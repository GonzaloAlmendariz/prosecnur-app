// Marca de restricción condicionada: el escudo de la restricción con la bifurcación de la condición en una insignia
// (prototipo del armador por piezas, ICO.condicionada). Decorativo: el nombre lo pone quien lo usa.
export function IconoCondicionada({ size = 20 }: { size?: number }) {
  return (
    <svg className="xfp-ico-cond" viewBox="0 0 20 20" width={size} height={size} aria-hidden="true" focusable="false">
      <path
        d="M8.5 2.2l5.2 1.9v4.3c0 3.5-2.2 6.3-5.2 7.4-3-1.1-5.2-3.9-5.2-7.4V4.1z"
        fill="var(--pulso-module-editor-soft)"
        stroke="var(--pulso-module-editor)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="14.6" cy="14.6" r="4.6" fill="var(--pulso-surface)" stroke="var(--pulso-tipo-opciones)" strokeWidth="1.3" />
      <path d="M14.6 17v-2.1M14.6 14.9l-1.7-1.9M14.6 14.9l1.7-1.9" fill="none" stroke="var(--pulso-tipo-opciones)" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}
