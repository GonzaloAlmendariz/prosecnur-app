import type { EfectoDelUniverso as Efecto } from "../../../api/cargaTrabajo";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { filasDelEfecto, rehacerTrasElUniverso, type FilaDeEfecto } from "./trabajoConservado";
import "./efectoDelUniverso.css";

const COLUMNAS: readonly PulsoTableColumna<FilaDeEfecto>[] = [
  { id: "que", encabezado: "Validación", ancho: 210, celda: (f) => f.rotulo },
  { id: "conserva", encabezado: "Se conservan", ancho: 120, tipo: "cifra", celda: (f) => f.conserva },
  { id: "retira", encabezado: "Se retiran", ancho: 110, tipo: "cifra", celda: (f) => f.cambia },
];

/** Consecuencia del universo en Validación, a la vista antes de aplicarlo. */
export function EfectoDelUniverso({ efecto }: { efecto: Efecto }) {
  const filas = filasDelEfecto(efecto);
  return (
    <div className="pulso-universo-efecto">
      {filas.length ? (
        <PulsoTable columnas={COLUMNAS} filas={filas} idDeFila={(f) => f.id} ariaLabel="Efecto en Validación" densidad="compacta" />
      ) : null}
      {efecto.decisiones_retiradas > 0 ? (
        <p>Se retiran las decisiones cuyos casos quedan fuera del universo. Vuelven si el universo los incluye.</p>
      ) : null}
      <p>{rehacerTrasElUniverso(efecto)}</p>
    </div>
  );
}
