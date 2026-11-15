/**
 * Pestaña "Estudio" de Datos (oleada 3b, 5.6). Arriba, en dos tercios y un
 * tercio, el insumo con que empieza el estudio (panel permanente) y su
 * identidad: título y cliente leídos de la Ficha del estudio (ADR 0124), etapa
 * Propuesta o Campo, alcance, fuente y base esperadas. Debajo, el mapa del
 * recorrido en cinco cajas con cifras del motor y la tabla "Recorrido del
 * estudio" con el estado de cada sección. Sin MuestraFlowDiagram ni embudo de
 * barras (D18). Al pie, el ejemplo trabajado y el respaldo metodológico (D22).
 */
import { useNavigate } from "react-router-dom";
import { BookOpenText, ChevronDown } from "lucide-react";
import type {
  CalcMuestraAulasState,
  CalcMuestraComponente,
  CalcMuestraEstudio,
  CalcMuestraWorkspace,
} from "../../../../api/client";
import { RespaldoMetodologico } from "../../didactica/PasoDidactico";
import { EJEMPLO_TRABAJADO } from "../../didactica/referencia/corpus";
import { fmtInt, safeNumber } from "../../sharedCore";
import { universityFrameSourceBindings } from "../shared/categorias";
import { classroomM1RowsForState, frameAuditNumber } from "../shared/frame";
import type { MuestraFlowNodeKey } from "../ui";
import { universitySectionStates } from "../universidadTabs";
import { useMotorStore } from "../../store";
import { estadosDelRecorrido, marcoDesactualizadoDelWorkspace } from "./recorridoEstado";
import "../../didactica/didactica.css";
import "./definicion.css";
import "./recorridoEstudio.css";
import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { useRutaFichaDelEstudio } from "../../../estudio/useRutaFichaDelEstudio";
import { usePlannerIdentidad } from "../../usePlannerIdentidad";
import { InsumoInicialPanel } from "./InsumoInicialPanel";
import { MapaDelRecorrido, RecorridoEstudioPanel, type CajaRecorrido } from "./RecorridoEstudioPanel";

const ETAPAS = [
  { id: "propuesta" as const, label: "Propuesta" },
  { id: "campo" as const, label: "Campo" },
];

export type MuestraRecorridoInputs = {
  tituloDefinido: boolean;
  /** true si algún source_binding del marco declara un archivo cargado. */
  hasFileBinding: boolean;
  /** `input_rows` del marco construido (aulasState.frame), 0 si no hay marco. */
  inputRows: number;
  variablesListas: boolean;
  poblacion: number;
  muestra: number;
  aulasM1: number;
};

export type MuestraRecorridoDerivado = {
  /** Etapa "bases" lista: hay archivo declarado O ya existe un marco construido
   * con filas (proyectos sembrados por API, o marco llegado por otra vía sin
   * binding de archivo). Sin ninguna de esas señales — y sin etapa posterior
   * completada que la arrastre — sigue pendiente. */
  hayBases: boolean;
  estados: Record<MuestraFlowNodeKey, "ready" | "pending">;
  highlight: MuestraFlowNodeKey;
};

/** Orden secuencial del recorrido; sustenta el backfill de monotonicidad. */
const RECORRIDO_ORDEN: MuestraFlowNodeKey[] = ["definir", "bases", "variables", "marco", "calcular", "aulas"];

/**
 * Deriva estados + el pin "Lo siguiente" del MuestraFlowDiagram a partir de señales del
 * estudio. El recorrido es secuencial, así que la derivación es monótona: si
 * una etapa posterior está completa, todas las anteriores se leen como
 * completas aunque su señal directa falte (p. ej. marco construido sin binding
 * de archivo ⇒ bases y variables hechas; resultado de cálculo ⇒ todo lo
 * anterior hecho). El backfill recorre de atrás hacia adelante y cubre de una
 * vez cualquier señal ausente, presente o futura.
 */
export function deriveMuestraRecorrido({
  tituloDefinido,
  hasFileBinding,
  inputRows,
  variablesListas,
  poblacion,
  muestra,
  aulasM1,
}: MuestraRecorridoInputs): MuestraRecorridoDerivado {
  const done: Record<MuestraFlowNodeKey, boolean> = {
    definir: tituloDefinido,
    bases: hasFileBinding || inputRows > 0,
    variables: variablesListas,
    marco: poblacion > 0,
    calcular: muestra > 0,
    aulas: aulasM1 > 0,
  };

  // Backfill de monotonicidad: todo lo anterior a la última etapa completa
  // queda completo también.
  let arrastre = false;
  for (let i = RECORRIDO_ORDEN.length - 1; i >= 0; i--) {
    const key = RECORRIDO_ORDEN[i]!;
    if (done[key]) arrastre = true;
    else if (arrastre) done[key] = true;
  }

  const estados = Object.fromEntries(
    RECORRIDO_ORDEN.map((key) => [key, done[key] ? "ready" : "pending"]),
  ) as Record<MuestraFlowNodeKey, "ready" | "pending">;

  // Pin "Lo siguiente": primera etapa pendiente después de Definir (esta pestaña YA
  // es Definir); con todo completo, el pin descansa en la última etapa.
  const highlight = RECORRIDO_ORDEN.slice(1).find((key) => !done[key]) ?? "aulas";

  return { hayBases: done.bases, estados, highlight };
}

export function DefEstudioTab({
  estudio,
  workspace,
  totalComp,
  aulasState,
  onContexto,
  onWorkspace,
  onNavigate,
}: {
  estudio: CalcMuestraEstudio;
  workspace: CalcMuestraWorkspace;
  totalComp: CalcMuestraComponente;
  aulasState: CalcMuestraAulasState | null;
  onTitulo: (titulo: string) => void;
  onContexto: (campo: "cliente" | "tipo_cliente" | "descripcion_libre", valor: string) => void;
  onWorkspace: (workspace: CalcMuestraWorkspace) => void;
  /** Contrato de navegación del desk: (seccion, pestana). */
  onNavigate?: (section: string, tab?: string) => void;
}) {
  const identidad = usePlannerIdentidad();
  const navigate = useNavigate();
  const rutaFicha = useRutaFichaDelEstudio();
  const frame = aulasState?.frame ?? null;
  const filasLeidas = frameAuditNumber(frame, "input_rows");
  const poblacion = frameAuditNumber(frame, "population_n") || safeNumber(totalComp.marco.marco_validado, 0);
  const muestra = safeNumber(totalComp.resultado?.n_objetivo, 0);
  const titulares = classroomM1RowsForState(aulasState).length;
  const estadosSeccion = universitySectionStates({ estudio, workspace, aulasState });
  // Marco se gradúa con la misma señal con que Selección pide reconstruirlo.
  const opcionalesActivos = useMotorStore((s) => s.decisiones.opcionalesActivos);
  const estadosRecorrido = estadosDelRecorrido(
    estadosSeccion,
    marcoDesactualizadoDelWorkspace(frame, workspace, opcionalesActivos),
  );
  const hayArchivo = universityFrameSourceBindings(workspace.source_bindings)
    .some((binding) => Boolean(binding.file_id));
  const conCifras = filasLeidas > 0 || poblacion > 0 || muestra > 0 || titulares > 0;

  const cajas: CajaRecorrido[] = [
    { id: "base", rotulo: "Base", valor: filasLeidas > 0 ? fmtInt(filasLeidas) : null, detalle: "filas leídas" },
    { id: "marco", rotulo: "Marco", valor: poblacion > 0 ? fmtInt(poblacion) : null, detalle: "estudiantes en la población" },
    { id: "calculo", rotulo: "Cálculo", valor: muestra > 0 ? fmtInt(muestra) : null, detalle: "encuestas objetivo" },
    { id: "seleccion", rotulo: "Selección", valor: titulares > 0 ? fmtInt(titulares) : null, detalle: "cursos-horario titulares" },
    {
      id: "entrega",
      rotulo: "Entrega",
      valor: estadosSeccion.salidas === "ready" ? "Lista" : null,
      detalle: "reporte y pase a Monitoreo",
      fin: true,
    },
  ];

  return (
    <div
      className="cmv2-did-stack cmv2-estudio"
      data-qa-geometry-group="calc-muestra/def-estudio"
      data-qa-geometry-contract="intrinsic"
      data-audit-ready="true"
    >
      {/* QA final, 10: insumo e identidad apilados a ancho completo. En una
          fila de dos tercios y un tercio la identidad medía el doble que el
          insumo y dejaba unos 200 px sin dueño bajo él (C2/C3). */}
      <InsumoInicialPanel workspace={workspace} hayArchivo={hayArchivo} onWorkspace={onWorkspace} />
      <Panel aria-labelledby="cmv2-defi-identidad-titulo" title={<span id="cmv2-defi-identidad-titulo">Identidad del estudio</span>}>
        {/* C1: ficha y alcance son dos bloques independientes (contrato intrinsic). */}
        <div
          className="cmv2-estudio-identidad"
          data-qa-geometry-group="calc-muestra/estudio-identidad"
          data-qa-geometry-contract="intrinsic"
        >
          <div className="cmv2-estudio-identidad-col">
            {/* Nombre y cliente los declara la Ficha del estudio (ADR 0124); aquí se leen, y
                Cálculo adopta su copia de ahí (usePlannerIdentidad). */}
            <dl className="cmv2-estudio-ficha">
              <div>
                <dt>Título</dt>
                <dd><strong>{identidad?.nombre.trim() || estudio.titulo || "Sin título"}</strong></dd>
              </div>
              <div>
                <dt>Cliente</dt>
                <dd>{identidad?.cliente.trim() || estudio.contexto.cliente || "Sin declarar"}</dd>
              </div>
            </dl>
            <div>
              <PulsoButton variant="secondary" size="sm" nav onClick={() => navigate(rutaFicha)}>
                Editar en la Ficha del estudio
              </PulsoButton>
            </div>
            <div className="cmv2-estudio-campo">
              <span id="cmv2-estudio-etapa">Etapa</span>
              <GlidingRadioGroup
                value={workspace.etapa ?? "propuesta"}
                options={ETAPAS}
                getOptionValue={(etapa) => etapa.id}
                onValueChange={(etapa) => onWorkspace({ ...workspace, etapa })}
                aria-labelledby="cmv2-estudio-etapa"
              >
                {(etapa) => etapa.label}
              </GlidingRadioGroup>
            </div>
          </div>
          <div className="cmv2-estudio-identidad-col">
            <label className="cmv2-compact-field">
              <span>Alcance</span>
              <textarea
                value={estudio.contexto.descripcion_libre}
                placeholder="Población que se busca representar, periodo académico y exclusiones acordadas"
                onChange={(e) => onContexto("descripcion_libre", e.currentTarget.value)}
              />
            </label>
            <label className="cmv2-compact-field">
              <span>Fuente esperada</span>
              <input
                value={workspace.fuente_marco}
                placeholder="Registro académico, matrícula o sistema equivalente"
                onChange={(e) => onWorkspace({ ...workspace, fuente_marco: e.currentTarget.value })}
              />
            </label>
            <label className="cmv2-compact-field">
              <span>Base esperada</span>
              <input
                value={workspace.marco_disponible}
                placeholder="Base principal o bases institucionales equivalentes"
                onChange={(e) => onWorkspace({ ...workspace, marco_disponible: e.currentTarget.value })}
              />
            </label>
          </div>
        </div>
      </Panel>
      <MapaDelRecorrido cajas={cajas} conCifras={conCifras} />
      <RecorridoEstudioPanel estados={estadosRecorrido} onNavigate={onNavigate} />
      <EjemploTrabajado />
      <RespaldoMetodologico paso="definicion" />
    </div>
  );
}

/** Ejemplo numérico trabajado, plegable, destilado de los estudios de referencia. */
export function EjemploTrabajado() {
  return (
    <details className="cmv2-did-respaldo">
      <summary>
        <BookOpenText size={14} aria-hidden="true" />
        Ejemplo trabajado: del cálculo a la aplicación en un caso real
        <ChevronDown size={14} className="cmv2-did-respaldo-chevron" aria-hidden="true" />
      </summary>
      <div className="cmv2-did-respaldo-body">
        <p>{EJEMPLO_TRABAJADO.descripcion}</p>
        {EJEMPLO_TRABAJADO.narrativa.map((parrafo, i) => (
          <p key={i}>{parrafo}</p>
        ))}
      </div>
    </details>
  );
}
