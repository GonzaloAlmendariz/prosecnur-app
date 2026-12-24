// Telefónica › Entrega › Asignación › Reparto (vista `telefonica.entrega.asignacion` del prototipo): una
// fila por operador con su carga, sus casos en cada cuota y el total, tal como los calcula el backend
// (collection_barrido_reparto.R). La carga se edita en su misma columna (campo numérico de 0.1 a 2.0, se
// guarda al salir del campo o con Enter: un PUT por cambio). Arriba, el aviso de las cuotas sin operadores,
// que se ve antes de "Asignar"; en la cabecera, "Nueva asignación aleatoria" (otra semilla: cambian los casos
// de cada operador, no las cantidades) y "Asignar", que arma la base de barrido con la columna Responsable
// llena. La semilla va al pie, como dato de detalle.
//
// Contrato de Superficie: miembro de `material-campo/telefonica/entrega/asignacion/par` (intrinsic). La tabla
// es del kit y su scroll lateral es el único de la superficie (C4); sin reparto, el vacío va dentro (C3).

import { useState, type ReactNode } from "react";

import { CARGA_MAXIMA, CARGA_MINIMA, CARGA_PASO } from "../../../api/materialTelefonicaReparto";
import { Alert } from "../../../components/Alert";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Printer, RefreshCw, Table2, Users } from "../../../vendor/lucide-react";
import { redondearCarga, type FilaDelReparto } from "./modeloAsignacion";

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
  /** La carga vigente (la pedida mientras viaja el guardado). */
  cargaDe: (operador: string) => number;
  onCarga: (operador: string, carga: number) => void;
  onSortear: () => void;
  onAsignar: () => void;
  /** El resultado de "Asignar" (el contenedor de la descarga). */
  salida?: ReactNode;
  /** Imprime una ficha por operador (sus casos, el guion y el catálogo de estados). */
  onImprimirFichas?: () => void;
  imprimiendo?: boolean;
};

export function RepartoPorCuota({ disponible, cuotas, filas, aviso, semilla, guardando, bloqueoDeAsignar, asignando, cargaDe, onCarga, onSortear, onAsignar, salida, onImprimirFichas, imprimiendo = false }: Props) {
  const columnas: PulsoTableColumna<FilaDelReparto>[] = [
    { id: "operador", encabezado: "Operador", ancho: 168, celda: (f) => f.operador, valor: (f) => f.operador },
    {
      id: "carga",
      encabezado: "Carga",
      ancho: 88,
      tipo: "cifra",
      celda: (f) => <CampoDeCarga operador={f.operador} carga={cargaDe(f.operador)} onCarga={onCarga} />,
      valor: (f) => cargaDe(f.operador),
    },
    // Con una sola cuota su columna repetiría la de Casos: cada cifra una vez.
    ...(cuotas.length > 1 ? cuotas : []).map((q, i): PulsoTableColumna<FilaDelReparto> => ({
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
          <PulsoButton
            variant="secondary"
            size="sm"
            disabled={!disponible}
            ayuda="Cambian los casos de cada operador, no las cantidades"
            onClick={onSortear}
          >
            <RefreshCw size={14} aria-hidden /> Nueva asignación aleatoria
          </PulsoButton>
          {onImprimirFichas ? (
            <PulsoButton
              variant="secondary"
              size="sm"
              disabled={!disponible || imprimiendo || !filas.some((f) => f.total > 0)}
              ayuda="Una hoja A4 por operador: sus casos por cuota, el guion de llamada y los estados"
              onClick={onImprimirFichas}
            >
              <Printer size={14} aria-hidden /> Imprimir fichas
            </PulsoButton>
          ) : null}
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
      <p className="rec-terr-nota">La carga es la proporción de casos dentro de cada cuota: con 2.0 un operador recibe el doble que uno con 1.0. Los casos concretos salen de una selección aleatoria dentro de la cuota.</p>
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
      {disponible ? <p className="rec-tel-asg-semilla">{`Semilla ${semilla}`}</p> : null}
      {salida}
    </Panel>
  );
}

function CampoDeCarga({ operador, carga, onCarga }: { operador: string; carga: number; onCarga: Props["onCarga"] }) {
  // Lo que se escribe sin confirmar todavía; al confirmar se guarda redondeado y la carga vigente vuelve a mandar.
  const [borrador, setBorrador] = useState<string | null>(null);
  const confirmar = () => {
    if (borrador === null) return;
    setBorrador(null);
    const valor = redondearCarga(Number(borrador.replace(",", ".")));
    if (borrador.trim() !== "" && valor !== carga) onCarga(operador, valor);
  };
  return (
    <input
      className="pulso-input pulso-input--sm rec-tel-asg-carga-campo"
      type="number"
      inputMode="decimal"
      min={CARGA_MINIMA}
      max={CARGA_MAXIMA}
      step={CARGA_PASO}
      value={borrador ?? carga.toFixed(1)}
      aria-label={`Carga de ${operador}`}
      onChange={(e) => setBorrador(e.target.value)}
      onBlur={confirmar}
      onKeyDown={(e) => {
        if (e.key === "Enter") { e.preventDefault(); confirmar(); }
        if (e.key === "Escape") setBorrador(null);
      }}
    />
  );
}
