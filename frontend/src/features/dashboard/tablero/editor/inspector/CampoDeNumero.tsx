/**
 * Campo numérico del inspector que escribe al salir o con Enter, como
 * `CampoDeTexto`. Un texto vacío vale `null`; lo que no es número no se guarda
 * y el campo vuelve al valor guardado.
 */

import { useEffect, useState } from "react";
import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoInput } from "../../../../../components/PulsoInput";

export type CampoDeNumeroProps = {
  rotulo: string;
  valor: number | null;
  /** Unidad junto al rótulo ("%"). */
  unidad?: string;
  ayuda?: string;
  error?: string | null;
  /** Rótulo a la izquierda y campo a la derecha, en una fila: para un número suelto y corto. */
  enLinea?: boolean;
  alCambiar: (valor: number | null) => void;
};

const aTexto = (v: number | null) => (v === null ? "" : String(Math.round(v * 100) / 100));

export function CampoDeNumero({ rotulo, valor, unidad, ayuda, error, enLinea = false, alCambiar }: CampoDeNumeroProps) {
  const [texto, setTexto] = useState(aTexto(valor));
  useEffect(() => setTexto(aTexto(valor)), [valor]);
  const confirmar = () => {
    const limpio = texto.trim().replace(",", ".");
    if (!limpio) return valor === null ? undefined : alCambiar(null);
    const n = Number(limpio);
    if (!Number.isFinite(n)) return setTexto(aTexto(valor));
    if (n !== valor) alCambiar(n);
    return undefined;
  };
  return (
    <PulsoField label={rotulo} labelDetail={unidad} hint={ayuda} error={error ?? undefined} inline={enLinea} className={enLinea ? "tablero-insp-campo-en-linea" : undefined}>
      <PulsoInput
        size="sm"
        numeric
        inputMode="decimal"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key === "Enter") confirmar();
          if (e.key === "Escape") setTexto(aTexto(valor));
        }}
      />
    </PulsoField>
  );
}
