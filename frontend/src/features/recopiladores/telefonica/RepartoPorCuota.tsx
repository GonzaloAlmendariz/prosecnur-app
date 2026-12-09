// Telefónica › Entrega › Asignación › Reparto (vista `telefonica.entrega.asignacion` del prototipo): una
// fila por operador con su carga, sus casos en cada cuota y el total, tal como los calcula el backend
// (collection_barrido_reparto.R). Arriba, el aviso de las cuotas sin operadores, que se ve antes de
// "Asignar"; en la cabecera, la semilla, "Nueva asignación aleatoria" (otra semilla: cambian los casos de cada
// operador, no las cantidades) y "Asignar", que arma la base de barrido con la columna Responsable llena.
//
// Contrato de Superficie: miembro de `material-campo/telefonica/entrega/asignacion/par` (intrinsic). La tabla
// es del kit y su scroll lateral es el único de la superficie (C4); sin reparto, el vacío va dentro (C3).

import type { ReactNode } from "react";

import { Alert } from "../../../components/Alert";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo } from "../../../lib/formatoNumero";
import { RefreshCw, Table2, Users } from "../../../vendor/lucide-react";
import type { FilaDelReparto } from "./modeloAsignacion";

type Props = {
  disponible: boolean;
  cuotas: string[];
  filas: FilaDelReparto[];
  aviso: string | null;
  semilla: number;
  guardando: boolean;
  /** "Asignar" se apaga con su causa; `null` si se puede. */
  bloqueoDeAsignar: string | null;
  asignando: boolean;
  onSortear: () => void;
  onAsignar: () => void;
  /** El resultado de "Asignar" (el contenedor de la descarga). */
  salida?: ReactNode;
};

export function RepartoPorCuota({ disponible, cuotas, filas, aviso, semilla, guardando, bloqueoDeAsignar, asignando, onSortear, onAsignar, salida }: Props) {
  const columnas: PulsoTableColumna<FilaDelReparto>[] = [
    { id: "operador", encabezado: "Operador", ancho: 168, celda: (f) => f.operador, valor: (f) => f.operador },
    { id: "carga", encabezado: "Carga", ancho: 64, tipo: "cifra", celda: (f) => f.carga.toFixed(1), valor: (f) => f.carga },
    ...cuotas.map((q, i): PulsoTableColumna<FilaDelReparto> => ({
      id: `cuota-${i}`,
      encabezado: q,
      ancho: 84,
      tipo: "cifra",
      celda: (f) => <span className={f.casos[i] ? undefined : "rec-tel-asg-cero"}>{formatoConteo(f.casos[i])}</span>,
      valor: (f) => f.casos[i],
    })),
    { id: "casos", encabezado: "Casos", ancho: 76, tipo: "cifra", celda: (f) => <b>{formatoConteo(f.total)}</b>, valor: (f) => f.total },
  ];
  return (
    <Panel
      className="rec-tel-tarjeta rec-tel-asg-reparto-panel"
      data-qa-geometry-member
      title={<><Table2 size={16} aria-hidden /> Reparto</>}
      actions={(
        <span className="rec-tel-asg-acciones">
          <span className="rec-tel-asg-semilla">{`Semilla ${semilla}`}</span>
          <PulsoButton
            variant="secondary"
            size="sm"
            disabled={!disponible}
            ayuda="Cambian los casos de cada operador, no las cantidades"
            onClick={onSortear}
          >
            <RefreshCw size={14} aria-hidden /> Nueva asignación aleatoria
          </PulsoButton>
          <PulsoButton
            variant="primary"
            size="sm"
            disabled={Boolean(bloqueoDeAsignar) || guardando || asignando}
            ayuda={bloqueoDeAsignar ?? "Columna Responsable de la base de barrido llena con este reparto"}
            onClick={onAsignar}
          >
            <Users size={14} aria-hidden /> Asignar
          </PulsoButton>
        </span>
      )}
    >
      <p className="rec-terr-nota">Cuántos casos recibe cada operador sale de su carga; cuáles, de una selección aleatoria dentro de la cuota.</p>
      {aviso ? <Alert kind="warn">{aviso}</Alert> : null}
      {disponible ? (
        <div className="rec-tel-asg-tabla" aria-busy={guardando}>
          <PulsoTable
            columnas={columnas}
            filas={filas}
            idDeFila={(f) => f.operador}
            ariaLabel="Reparto de casos por operador y cuota"
            densidad="compacta"
            vacio="Sin operadores en la campaña."
          />
        </div>
      ) : (
        <EstadoVacio icono={<Table2 size={18} />} titulo="Sin reparto" tamano="compacto" />
      )}
      {salida}
    </Panel>
  );
}
