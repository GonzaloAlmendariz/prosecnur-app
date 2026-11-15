/**
 * Estudio (oleada 3b, 5.6): "Mapa del recorrido" en cinco cajas horizontales
 * (Base, Marco, Cálculo, Selección, Entrega) y "Recorrido del estudio" con el
 * estado de cada sección tal como lo calcula `universitySectionStates`. Sin
 * embudo de barras (D18): sus etapas cuentan filas, estudiantes, encuestas y
 * cursos-horario, y en una sola escala se leerían como una misma unidad.
 */
import type { ChromeStatusTone } from "../../../../components/ModuleCommandBar";
import { EstadoChip } from "../../../../components/EstadoChip";
import { Panel } from "../../../../components/Panel";
import type { GuideStatus } from "../../sharedCore";

export type CajaRecorrido = {
  id: string;
  rotulo: string;
  /** Cifra del motor ya formateada; null si todavía no hay. */
  valor: string | null;
  detalle: string;
  /** La caja de cierre del recorrido, destacada. */
  fin?: boolean;
};

export function MapaDelRecorrido({ cajas, conCifras }: { cajas: CajaRecorrido[]; conCifras: boolean }) {
  return (
    <Panel
      className="cmv2-recorrido"
      aria-labelledby="cmv2-recorrido-mapa-titulo"
      title={<span id="cmv2-recorrido-mapa-titulo">Mapa del recorrido</span>}
      actions={conCifras ? <EstadoChip tone="success" label="Cifras del motor" /> : undefined}
    >
      <ol
        className="cmv2-recorrido-flujo"
        aria-label="De la base a la entrega"
        data-qa-geometry-group="calc-muestra/estudio-mapa"
        data-qa-geometry-contract="equal"
      >
        {cajas.map((caja) => (
          <li
            key={caja.id}
            className="cmv2-recorrido-caja"
            data-fin={caja.fin || undefined}
            data-pendiente={caja.valor == null || undefined}
            data-qa-geometry-member
          >
            <small>{caja.rotulo}</small>
            <strong>{caja.valor ?? "Pendiente"}</strong>
            <em>{caja.detalle}</em>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

const SECCIONES: Array<{ id: string; rotulo: string; decide: string }> = [
  { id: "definicion", rotulo: "Datos", decide: "Base, llaves y columnas" },
  { id: "marco", rotulo: "Marco", decide: "Quién es elegible y qué cursos-horario entran" },
  { id: "calculo", rotulo: "Cálculo", decide: "Meta, cuotas por facultad y cursos-horario requeridos" },
  { id: "aulas", rotulo: "Selección", decide: "Método, selección aleatoria de titulares y reemplazos" },
  { id: "salidas", rotulo: "Entrega", decide: "Cierre, entregables y pase a Monitoreo" },
];

const ESTADO: Record<GuideStatus, { tone: ChromeStatusTone; label: string }> = {
  ready: { tone: "success", label: "Listo" },
  working: { tone: "warn", label: "En curso" },
  pending: { tone: "neutral", label: "Pendiente" },
};

export function RecorridoEstudioPanel({
  estados,
  onNavigate,
}: {
  estados: Record<string, GuideStatus>;
  onNavigate?: (section: string, tab?: string) => void;
}) {
  return (
    <Panel
      className="cmv2-recorrido"
      aria-labelledby="cmv2-recorrido-tabla-titulo"
      title={<span id="cmv2-recorrido-tabla-titulo">Recorrido del estudio</span>}
    >
      <div className="cmv2-recorrido-tabla" role="table" aria-labelledby="cmv2-recorrido-tabla-titulo">
        <div className="cmv2-recorrido-fila is-cabecera" role="row">
          <span role="columnheader">Sección</span>
          <span role="columnheader">Decisiones</span>
          <span role="columnheader">Estado</span>
        </div>
        {SECCIONES.map((seccion) => {
          const estado = ESTADO[estados[seccion.id] ?? "pending"];
          return (
            <div key={seccion.id} className="cmv2-recorrido-fila" role="row">
              <span role="rowheader">
                {onNavigate ? (
                  <button type="button" className="cmv2-recorrido-ir" onClick={() => onNavigate(seccion.id)}>
                    {seccion.rotulo}
                  </button>
                ) : (
                  <strong>{seccion.rotulo}</strong>
                )}
              </span>
              <span role="cell">{seccion.decide}</span>
              <span role="cell"><EstadoChip tone={estado.tone} label={estado.label} /></span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
