import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, FileText, Plus, X } from "../../../vendor/lucide-react";
import type { VariableInstrumento } from "../../../api/client";
import { Alert } from "../../../components/Alert";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { InterruptorOpcion } from "../InterruptorOpcion";
import { PulsoButton } from "../../../components/PulsoButton";
import { useAnaliticaStore } from "../store";
import { VariableSelect } from "../VariableSelect";
import {
  coerceUmbral,
  filasDeNotas,
  notasDeCruceHuerfanas,
  notasDeCruceVisibles,
  notasFueraDeOpciones,
  resumenNotasComparativo,
  resumenNotasPie,
  setNotaTexto,
  type OpcionNota,
} from "./notasPieModel";
import "./NotasPieEditor.css";

// NotasPieEditor: sección plegable "Notas al pie", una sola para Analítica.
// - Frecuencias y Cruces editan el bloque `config.notas` del store (contrato
//   con el motor R `reporte_notas_pie.R`): fuente, bases y, en Cruces, notas
//   por variable de cruce y aviso de base reducida.
// - Comparativos edita sus propias notas (`notas_pregunta` / `notas_generales`
//   del body del comparativo), que llegan por props: no tocan `config.notas`.
// - Con `abierta` (solo Frecuencias y Cruces) no hay plegable: se pinta el
//   interior con los rótulos en castellano normal y el título lo pone quien
//   lo contiene.
// Las notas por pregunta siguen un único patrón: vacío propio y "Añadir" con
// selector, nunca un campo por pregunta.

type PropsDelReporte = {
  variante: "frecuencias" | "cruces";
  // Variables que el pane ya ofrece (las candidatas a tener base propia).
  variables: VariableInstrumento[];
  // Solo en Cruces: variables del banner, en su orden.
  crucesVars?: readonly string[];
  // Plegada por defecto; abierta solo para pruebas o enlaces futuros.
  defaultOpen?: boolean;
  // Sin plegable: solo el interior, con rótulos en castellano normal. El
  // título lo pone la sección que lo contiene (Ajustes de Frecuencias).
  abierta?: boolean;
};

type PropsDelComparativo = {
  variante: "comparativo";
  // Preguntas elegidas en el comparativo: las únicas que pueden llevar nota.
  preguntas: readonly OpcionNota[];
  notasPregunta: Record<string, string>;
  notasGenerales: string;
  onNota: (clave: string, texto: string) => void;
  onGenerales: (texto: string) => void;
  defaultOpen?: boolean;
  // Sin plegable: el interior a la vista, con rótulos en castellano normal (el
  // panel lateral de Comparativos ya pone el título).
  abierta?: boolean;
};

export type NotasPieEditorProps = PropsDelReporte | PropsDelComparativo;

export function NotasPieEditor(props: NotasPieEditorProps) {
  return props.variante === "comparativo"
    ? <NotasDelComparativo {...props} />
    : <NotasDelReporte {...props} />;
}

// -- Plegable ----------------------------------------------------------------

function NotasPiePlegable({
  variante,
  resumen,
  defaultOpen,
  children,
}: {
  variante: NotasPieEditorProps["variante"];
  resumen: string;
  defaultOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section
      className="analitica-collapsible analitica-notas-pie"
      aria-label="Notas al pie"
      data-qa-geometry-member="true"
    >
      <button
        type="button"
        className="analitica-collapsible-trigger analitica-notas-pie-trigger"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="analitica-collapsible-chevron" data-open={open ? "true" : "false"} aria-hidden="true">
          <ChevronDown size={13} />
        </span>
        <span className="analitica-notas-pie-titulo">Notas al pie</span>
        <span className="analitica-collapsible-summary">{resumen}</span>
      </button>

      {open && (
        <div
          id={bodyId}
          className="analitica-collapsible-body analitica-notas-pie-body"
          data-qa-geometry-group={`analitica-notas-pie-${variante}`}
          data-qa-geometry-contract="intrinsic"
        >
          {children}
        </div>
      )}
    </section>
  );
}

// -- Sin plegable -------------------------------------------------------------

/** La clase de los rótulos: versalitas en el plegable, castellano normal abierto. */
const ROTULO_PLEGADO = "pulso-section-eyebrow";
const ROTULO_ABIERTO = "analitica-notas-pie-rotulo";

function NotasPieAbierta({ variante, children }: { variante: NotasPieEditorProps["variante"]; children: ReactNode }) {
  return (
    <div
      className="analitica-notas-pie-body analitica-notas-pie--abierta"
      data-qa-geometry-group={`analitica-notas-pie-${variante}`}
      data-qa-geometry-contract="intrinsic"
    >
      {children}
    </div>
  );
}

// -- Frecuencias y Cruces (store) -------------------------------------------

function NotasDelReporte({ variante, variables, crucesVars = [], defaultOpen = false, abierta = false }: PropsDelReporte) {
  const notas = useAnaliticaStore((s) => s.config.notas);
  const setNotas = useAnaliticaStore((s) => s.setNotas);
  const conCruces = variante === "cruces";
  const opciones = useMemo(() => opcionesDeVariables(variables), [variables]);
  const rotulo = abierta ? ROTULO_ABIERTO : ROTULO_PLEGADO;
  const campoFuente = useRef<HTMLInputElement>(null);
  const sinFuente = notas.fuente.trim().length === 0;

  const interior = (
    <>
      {sinFuente && <AvisoSinFuente onIr={() => irAlCampo(campoFuente.current)} />}
      <div className="analitica-notas-pie-fields">
        <label className="analitica-notas-pie-field" data-qa-geometry-member="true">
          <span className={rotulo}>Fuente</span>
          <input
            ref={campoFuente}
            type="text"
            data-campo="fuente"
            value={notas.fuente}
            placeholder="Institución y año del estudio"
            onChange={(e) => setNotas({ fuente: e.target.value })}
          />
          <small>Se imprime con "Fuente:" delante.</small>
        </label>
        <label className="analitica-notas-pie-field" data-qa-geometry-member="true">
          <span className={rotulo}>Base por defecto</span>
          <input
            type="text"
            value={notas.base_defecto}
            placeholder="total de encuestados."
            onChange={(e) => setNotas({ base_defecto: e.target.value })}
          />
          <small>Vacía, la tabla no lleva línea de base.</small>
        </label>
      </div>

      <NotasPorPregunta
        opciones={opciones}
        valores={notas.base_por_pregunta}
        onTexto={(clave, texto) => setNotas({ base_por_pregunta: setNotaTexto(notas.base_por_pregunta, clave, texto) })}
        textos={TEXTOS_BASE_POR_PREGUNTA}
        claseRotulo={rotulo}
      />

      {conCruces && (
        <>
          <NotasPorCruce
            crucesVars={crucesVars}
            variables={variables}
            valores={notas.por_cruce}
            onChange={(por_cruce) => setNotas({ por_cruce })}
            claseRotulo={rotulo}
          />
          <BaseReducida
            activo={notas.base_reducida.activo}
            umbral={notas.base_reducida.umbral}
            onChange={(base_reducida) => setNotas({ base_reducida })}
          />
        </>
      )}
    </>
  );

  return abierta ? (
    <NotasPieAbierta variante={variante}>{interior}</NotasPieAbierta>
  ) : (
    <NotasPiePlegable variante={variante} resumen={resumenNotasPie(notas, conCruces)} defaultOpen={defaultOpen}>
      {interior}
    </NotasPiePlegable>
  );
}

// Sin fuente el motor no escribe la línea "Fuente:" (X7): el aviso lo dice y
// lleva al campo donde se declara.
function AvisoSinFuente({ onIr }: { onIr: () => void }) {
  return (
    <div className="analitica-notas-pie-aviso" data-qa-geometry-member="true">
      <Alert
        kind="warn"
        acciones={<PulsoButton variant="link" size="sm" onClick={onIr}>Escribir la fuente</PulsoButton>}
      >
        Sin fuente declarada: los entregables saldrán sin la línea Fuente.
      </Alert>
    </div>
  );
}

function irAlCampo(campo: HTMLInputElement | null) {
  if (!campo) return;
  campo.scrollIntoView?.({ block: "center", behavior: "smooth" });
  campo.focus({ preventScroll: true });
}

function opcionesDeVariables(variables: readonly VariableInstrumento[]): OpcionNota[] {
  return variables.map((v) => ({ clave: v.name, etiqueta: v.label, codigo: v.name, tipo: v.tipo }));
}

// -- Comparativos (props) ----------------------------------------------------

function NotasDelComparativo({
  preguntas,
  notasPregunta,
  notasGenerales,
  onNota,
  onGenerales,
  defaultOpen = false,
  abierta = false,
}: PropsDelComparativo) {
  const generalesId = useId();
  const { visibles, fuera } = notasFueraDeOpciones(notasPregunta, preguntas);
  const rotulo = abierta ? ROTULO_ABIERTO : ROTULO_PLEGADO;
  const interior = (
    <>
      <div className="analitica-notas-pie-field" data-qa-geometry-member="true">
        <label htmlFor={generalesId} className={rotulo}>Notas generales</label>
        <textarea
          id={generalesId}
          rows={3}
          value={notasGenerales}
          placeholder="Una nota por línea."
          onChange={(e) => onGenerales(e.target.value)}
        />
        <small>Una por línea. Salen bajo todas las tablas.</small>
      </div>

      <NotasPorPregunta
        opciones={preguntas}
        valores={visibles}
        onTexto={onNota}
        textos={TEXTOS_NOTA_POR_PREGUNTA}
        claseRotulo={rotulo}
        pie={fuera > 0 ? (
          <p className="analitica-notas-pie-hint">
            {fuera === 1
              ? "Una nota queda guardada para una pregunta que no está elegida. No se imprime mientras no la elijas."
              : `${fuera} notas quedan guardadas para preguntas que no están elegidas. No se imprimen mientras no las elijas.`}
          </p>
        ) : null}
      />
    </>
  );
  return abierta ? (
    <NotasPieAbierta variante="comparativo">{interior}</NotasPieAbierta>
  ) : (
    <NotasPiePlegable
      variante="comparativo"
      resumen={resumenNotasComparativo(notasPregunta, notasGenerales, preguntas)}
      defaultOpen={defaultOpen}
    >
      {interior}
    </NotasPiePlegable>
  );
}

// -- Notas por pregunta (patrón único) --------------------------------------

type TextosNotasPorPregunta = {
  titulo: string;
  ayuda: string;
  vacioTitulo: string;
  vacioPista: string;
  anadir: string;
  placeholder: string;
  quitar: (pregunta: string) => string;
};

const TEXTOS_BASE_POR_PREGUNTA: TextosNotasPorPregunta = {
  titulo: "Base por pregunta",
  ayuda: "Reemplaza la base por defecto en esa tabla.",
  vacioTitulo: "Todas usan la base por defecto",
  vacioPista: "Agrega una pregunta con base distinta, por ejemplo un filtro.",
  anadir: "Añadir base para una pregunta",
  placeholder: "quienes respondieron la pregunta anterior.",
  quitar: (pregunta) => `Quitar la base de ${pregunta}`,
};

const TEXTOS_NOTA_POR_PREGUNTA: TextosNotasPorPregunta = {
  titulo: "Nota por pregunta",
  ayuda: "Sale bajo la tabla de esa pregunta, después de las notas generales.",
  vacioTitulo: "Ninguna pregunta lleva nota propia",
  vacioPista: "Agrega una para aclarar un cambio de redacción o de filtro entre bases.",
  anadir: "Añadir nota para una pregunta",
  placeholder: "En 2024 la pregunta se hizo solo a quienes trabajan.",
  quitar: (pregunta) => `Quitar la nota de ${pregunta}`,
};

function NotasPorPregunta({
  opciones,
  valores,
  onTexto,
  textos,
  pie,
  claseRotulo = ROTULO_PLEGADO,
}: {
  opciones: readonly OpcionNota[];
  valores: Record<string, string>;
  onTexto: (clave: string, texto: string) => void;
  textos: TextosNotasPorPregunta;
  pie?: ReactNode;
  claseRotulo?: string;
}) {
  // Filas agregadas aún sin texto: viven solo en la UI hasta que se escriba
  // algo (sólo se guardan entradas no vacías).
  const [pendientes, setPendientes] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [pendingVar, setPendingVar] = useState("");

  const filas = useMemo(() => filasDeNotas(valores, pendientes), [valores, pendientes]);
  const porClave = useMemo(() => new Map(opciones.map((o) => [o.clave, o])), [opciones]);
  // VariableSelect lista variables del instrumento; una opción sin código
  // (una fila del comparativo) se muestra sólo con su etiqueta.
  const conCodigo = opciones.some((o) => o.codigo);
  const seleccionables = useMemo<VariableInstrumento[]>(
    () => opciones
      .filter((o) => !filas.includes(o.clave))
      .map((o) => ({ name: o.clave, label: o.etiqueta, tipo: o.tipo ?? "", list_name: "" })),
    [opciones, filas],
  );

  function commitAdd() {
    if (pendingVar && !filas.includes(pendingVar)) setPendientes((p) => [...p, pendingVar]);
    setPendingVar("");
    setAdding(false);
  }

  function quitar(clave: string) {
    setPendientes((p) => p.filter((v) => v !== clave));
    if (clave in valores) onTexto(clave, "");
  }

  return (
    <div className="analitica-notas-pie-group" data-qa-geometry-member="true">
      <div className="analitica-notas-pie-group-head">
        <span className={claseRotulo}>{textos.titulo}</span>
        <small>{textos.ayuda}</small>
      </div>
      {filas.length === 0 && !adding && (
        <EstadoVacio
          icono={<FileText size={15} />}
          titulo={textos.vacioTitulo}
          descripcion={textos.vacioPista}
        />
      )}
      {filas.length > 0 && (
        <ul className="analitica-notas-pie-list">
          {filas.map((clave) => {
            const opcion = porClave.get(clave);
            const nombre = opcion?.etiqueta || opcion?.codigo || clave;
            return (
              <NotaRow
                key={clave}
                codigo={opcion ? opcion.codigo : clave}
                etiqueta={opcion?.etiqueta}
                texto={valores[clave] ?? ""}
                placeholder={textos.placeholder}
                onTexto={(texto) => onTexto(clave, texto)}
                onQuitar={() => quitar(clave)}
                quitarLabel={textos.quitar(nombre)}
              />
            );
          })}
        </ul>
      )}
      {adding ? (
        <div className="analitica-picker-edit-row">
          <div className="analitica-picker-select">
            <VariableSelect
              variables={seleccionables}
              value={pendingVar}
              onChange={setPendingVar}
              placeholder="Seleccionar pregunta…"
              mostrarNombre={conCodigo}
            />
          </div>
          <PulsoButton variant="primary" onClick={commitAdd} disabled={!pendingVar}>
            Añadir
          </PulsoButton>
          <PulsoButton variant="secondary" onClick={() => { setAdding(false); setPendingVar(""); }}>
            Cancelar
          </PulsoButton>
        </div>
      ) : (
        <PulsoButton variant="secondary" className="analitica-add-button" onClick={() => setAdding(true)} disabled={opciones.length === 0}>
          <Plus size={13} aria-hidden="true" />
          {textos.anadir}
        </PulsoButton>
      )}
      {pie}
    </div>
  );
}

// -- Notas por variable de cruce --------------------------------------------

function NotasPorCruce({
  crucesVars,
  variables,
  valores,
  onChange,
  claseRotulo = ROTULO_PLEGADO,
}: {
  crucesVars: readonly string[];
  variables: VariableInstrumento[];
  valores: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
  claseRotulo?: string;
}) {
  const filas = notasDeCruceVisibles(valores, crucesVars);
  const huerfanas = notasDeCruceHuerfanas(valores, crucesVars);
  const labelPorVariable = useMemo(() => new Map(variables.map((v) => [v.name, v.label])), [variables]);

  return (
    <div className="analitica-notas-pie-group" data-qa-geometry-member="true">
      <div className="analitica-notas-pie-group-head">
        <span className={claseRotulo}>Nota por variable de cruce</span>
        <small>Va debajo de cada tabla, en el orden de las columnas.</small>
      </div>
      {filas.length === 0 ? (
        // 6 nov 2026 (pulido de UI): una línea, no un segundo vacío. El selector de arriba ya dice "Sin
        // variables de cruce"; repetirlo con el mismo título se leía como dos pantallas vacías en una.
        <p className="analitica-notas-pie-hint">Las notas aparecen aquí al agregar una variable de cruce.</p>
      ) : (
        <ul className="analitica-notas-pie-list">
          {filas.map(({ variable, texto }) => (
            <NotaRow
              key={variable}
              codigo={variable}
              etiqueta={labelPorVariable.get(variable)}
              texto={texto}
              placeholder="Nota al pie de esta variable"
              onTexto={(t) => onChange(setNotaTexto(valores, variable, t))}
            />
          ))}
        </ul>
      )}
      {huerfanas.length > 0 && (
        <p className="analitica-notas-pie-hint">
          {huerfanas.length === 1 ? "Una nota queda guardada" : `${huerfanas.length} notas quedan guardadas`} para{" "}
          {huerfanas.map((v, i) => (
            <span key={v}>{i > 0 ? ", " : ""}<code>{v}</code></span>
          ))}
          . Vuelve a aparecer si agregas la variable.
        </p>
      )}
    </div>
  );
}

// -- Fila de nota ------------------------------------------------------------

function NotaRow({
  codigo,
  etiqueta,
  texto,
  placeholder,
  onTexto,
  onQuitar,
  quitarLabel,
}: {
  // Nombre de la variable; ausente en las filas del comparativo.
  codigo?: string;
  etiqueta?: string;
  texto: string;
  placeholder: string;
  onTexto: (texto: string) => void;
  onQuitar?: () => void;
  quitarLabel?: string;
}) {
  const inputId = useId();
  return (
    <li className={`analitica-notas-pie-row${onQuitar ? " has-action" : ""}`}>
      <label
        htmlFor={inputId}
        className={`analitica-notas-pie-row-var${codigo ? "" : " is-etiqueta"}`}
        title={etiqueta || codigo}
      >
        {codigo && <code>{codigo}</code>}
        {etiqueta && <span>{etiqueta}</span>}
      </label>
      <input
        id={inputId}
        type="text"
        value={texto}
        placeholder={placeholder}
        onChange={(e) => onTexto(e.target.value)}
      />
      {onQuitar && (
        <PulsoButton variant="icon" size="sm" onClick={onQuitar} aria-label={quitarLabel ?? "Quitar"}>
          <X size={12} aria-hidden="true" />
        </PulsoButton>
      )}
    </li>
  );
}

// -- Aviso de base reducida --------------------------------------------------

function BaseReducida({
  activo,
  umbral,
  onChange,
}: {
  activo: boolean;
  umbral: number;
  onChange: (patch: { activo?: boolean; umbral?: number }) => void;
}) {
  // Borrador local para poder vaciar el campo mientras se escribe.
  const [borrador, setBorrador] = useState(String(umbral));
  const umbralId = useId();
  useEffect(() => { setBorrador(String(umbral)); }, [umbral]);

  function commit(valor: string) {
    const n = coerceUmbral(valor);
    setBorrador(String(n));
    if (n !== umbral) onChange({ umbral: n });
  }

  return (
    <div className="analitica-notas-pie-group" data-qa-geometry-member="true">
      <InterruptorOpcion
        checked={activo}
        onToggle={() => onChange({ activo: !activo })}
        titulo="Avisar base reducida"
        descripcion="Nombra las columnas con menos casos válidos sin ponderar que el umbral."
      />
      <div className="analitica-notas-pie-umbral">
        <label htmlFor={umbralId}>Umbral de casos</label>
        <input
          id={umbralId}
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={borrador}
          disabled={!activo}
          onChange={(e) => {
            setBorrador(e.target.value);
            const n = Number(e.target.value);
            if (e.target.value !== "" && Number.isFinite(n) && n >= 1) onChange({ umbral: Math.floor(n) });
          }}
          onBlur={(e) => commit(e.target.value)}
        />
      </div>
    </div>
  );
}
