// Texto con formato en la ficha: la negrita se ve en negrita y nadie escribe marcas ni HTML. Es el editor de
// inspector/MarkdownField (barra con negrita, cursiva, enlace y color; guarda markdown, que Kobo y Enketo entienden).

import { useId } from "react";
import { MarkdownField } from "../../inspector/MarkdownField";

export function CampoTextoFormato({
  etiqueta,
  valor,
  onCambio,
  placeholder,
  compacto,
}: {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  placeholder?: string;
  /** Barra reducida, para textos de ayuda. */
  compacto?: boolean;
}) {
  const id = useId();
  const idEtiqueta = `${id}-etiqueta`;
  return (
    <div className="xfh-campo">
      <label id={idEtiqueta} htmlFor={id}>{etiqueta}</label>
      <MarkdownField id={id} ariaLabelledBy={idEtiqueta} value={valor} onChange={onCambio} placeholder={placeholder} compact={compacto} />
    </div>
  );
}
