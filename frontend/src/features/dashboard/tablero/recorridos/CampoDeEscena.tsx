/**
 * Titular o texto de apoyo de la escena: mientras se escribe, el escenario lo dibuja (el borrador del store de
 * Recorridos) y la escena se guarda al salir del campo, en un solo paso de deshacer. Escape vuelve al texto
 * guardado. Lo mismo vale al escribir en el propio escenario (`EdicionEnSitio`): los dos escriben el mismo borrador.
 */

import { PulsoField } from "../../../../components/PulsoField";
import { PulsoTextarea } from "../../../../components/PulsoTextarea";
import { useRecorridosStore, type Borrador } from "../estado/useRecorridosStore";

export type CampoDeEscenaProps = {
  paso: string;
  campo: Borrador["campo"];
  rotulo: string;
  valor: string;
  filas?: number;
  largoMaximo: number;
  partida?: string;
  alGuardar: (texto: string) => void;
};

export function CampoDeEscena({ paso, campo, rotulo, valor, filas = 2, largoMaximo, partida, alGuardar }: CampoDeEscenaProps) {
  const borrador = useRecorridosStore((s) => (s.borrador && s.borrador.paso === paso && s.borrador.campo === campo ? s.borrador.texto : null));
  const texto = borrador ?? valor;
  const escribir = (t: string | null) => useRecorridosStore.getState().escribirBorrador(t === null ? null : { paso, campo, texto: t });
  return (
    <PulsoField label={rotulo}>
      <PulsoTextarea
        size="sm"
        lineas={filas}
        lineasMaximas={6}
        value={texto}
        maxLength={largoMaximo}
        placeholder={partida}
        data-campo={campo}
        onChange={(e) => escribir(e.target.value)}
        onBlur={() => {
          if (borrador !== null && borrador !== valor) alGuardar(borrador);
          escribir(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") escribir(null);
        }}
      />
    </PulsoField>
  );
}
