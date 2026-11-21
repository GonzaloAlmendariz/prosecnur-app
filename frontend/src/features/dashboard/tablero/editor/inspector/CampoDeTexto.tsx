/**
 * Campo de texto del inspector que escribe al salir o con Enter, no en cada
 * tecla: un título se guarda como un solo paso de deshacer. Escape vuelve al
 * valor guardado.
 */

import { useEffect, useState } from "react";
import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoInput } from "../../../../../components/PulsoInput";

export type CampoDeTextoProps = {
  rotulo: string;
  valor: string;
  /** Texto de muestra cuando el campo queda vacío (lo que se usa de partida). */
  partida?: string;
  ayuda?: string;
  alCambiar: (valor: string) => void;
};

export function CampoDeTexto({ rotulo, valor, partida, ayuda, alCambiar }: CampoDeTextoProps) {
  const [texto, setTexto] = useState(valor);
  useEffect(() => setTexto(valor), [valor]);
  const confirmar = () => {
    if (texto !== valor) alCambiar(texto);
  };
  return (
    <PulsoField label={rotulo} hint={ayuda}>
      <PulsoInput
        size="sm"
        value={texto}
        placeholder={partida}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key === "Enter") confirmar();
          if (e.key === "Escape") setTexto(valor);
        }}
      />
    </PulsoField>
  );
}
