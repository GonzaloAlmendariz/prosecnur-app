/**
 * Texto de varias líneas del panel de la lámina (titular, texto de apoyo, nota del
 * expositor): escribe al salir del campo, no en cada tecla, así cada texto es un solo
 * paso de deshacer. Escape vuelve al valor guardado.
 */

import { useEffect, useState } from "react";

import { PulsoField } from "../../../../components/PulsoField";
import { PulsoTextarea } from "../../../../components/PulsoTextarea";

export type CampoLargoProps = {
  rotulo: string;
  valor: string;
  filas?: number;
  filasMaximas?: number;
  largoMaximo?: number;
  partida?: string;
  ayuda?: string;
  alCambiar: (valor: string) => void;
};

export function CampoLargo({ rotulo, valor, filas = 2, filasMaximas = 6, largoMaximo, partida, ayuda, alCambiar }: CampoLargoProps) {
  const [texto, setTexto] = useState(valor);
  useEffect(() => setTexto(valor), [valor]);
  return (
    <PulsoField label={rotulo} hint={ayuda}>
      <PulsoTextarea
        size="sm"
        lineas={filas}
        lineasMaximas={filasMaximas}
        value={texto}
        maxLength={largoMaximo}
        placeholder={partida}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => {
          if (texto !== valor) alCambiar(texto);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setTexto(valor);
        }}
      />
    </PulsoField>
  );
}
