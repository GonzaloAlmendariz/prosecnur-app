// =============================================================================
// FiltroCascada: los filtros de la barra de lectura del explorador (E3, V-12)
// =============================================================================
// Modelo: `filtros = { var1: [val1, val2], var2: { min, max } }`, que se envía
// al backend en cada pedido univariado o bivariado.
//
// Cada filtro activo es un chip del kit (`ChipConControles`) con su resumen y
// una X para quitarlo; pulsar el chip lo reabre para cambiarlo. "Agregar
// filtro" abre el Popover del kit (portal, nada se desplaza debajo) con el
// mismo selector de variables que "Cruzar por" (`PanelDeVariables`) y, al
// elegir una, sus opciones con interruptores (`ListaDeOpciones`) o el rango
// mínimo y máximo de una numérica o una fecha. Las abiertas no se filtran.
//
// El foco nunca cae a body (QA 5, H3): al elegir la variable va a sus opciones
// o a su rango, al aplicar va al chip del filtro, con Esc vuelve al disparador
// y al quitar un chip va al siguiente o a "Agregar filtro" (`focoDeFiltros`).
// =============================================================================

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from "react";
import { AlertTriangle, ChevronLeft, Plus, X as XIcon } from "../../../vendor/lucide-react";
import {
  apiV2ExplorarValores,
  type ExplorarFiltros,
  type ExplorarFuente,
  type ExplorarValoresResult,
  type FiltroRango,
} from "../../../api/validacion";
import { ChipControl, CLASE_CHIP_CON_CONTROLES } from "../../../components/ChipConControles";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Popover } from "../../../components/Popover";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { LoadingBlock } from "../../../components/States";
import { formatoConteo, formatoDecimal } from "../../../lib/formatoNumero";
import { ListaDeOpciones } from "../reglas/campos/ListaDeOpciones";
import "../reglas/panel/panel.css";
import "./crossBar.css";
import InsigniaTipo from "../tabs/explorar/InsigniaTipo";
import type { FamiliaTipo } from "../tabs/explorar/tiposVariable";
import type { ExploradorSeccion, ExploradorVariable } from "../types";
import { PanelDeVariables, type VariableCandidata } from "./CrossBar";
import { buscadorDeFiltro, focoTrasQuitar } from "./focoDeFiltros";

/** Tipos que se pueden filtrar: opciones por valor, numéricas y fechas por rango. */
export const FAMILIAS_FILTRABLES: readonly FamiliaTipo[] = ["so", "sm", "num", "fecha"];

export function esFiltrable(v: Pick<ExploradorVariable, "tipo">): boolean {
  return v.tipo === "so" || v.tipo === "sm" || v.tipo === "num" || v.tipo === "fecha";
}

/** Las variables que se ofrecen para filtrar: las filtrables que aún no tienen filtro (salvo `conservar`). */
export function candidatasDeFiltro(
  secciones: readonly ExploradorSeccion[],
  filtros: ExplorarFiltros,
  conservar: string | null = null,
): VariableCandidata[] {
  return secciones
    .flatMap((s) => s.variables.map((v) => ({ ...v, seccion: s.nombre })))
    .filter((v) => esFiltrable(v) && (v.name === conservar || !(v.name in filtros)));
}

function valorDeRango(v: number | string): string {
  return typeof v === "number" ? formatoDecimal(v, Number.isInteger(v) ? 0 : 2) : v;
}

/**
 * Lo que dice el chip de un filtro: la opción elegida (o cuántas son) o el
 * rango ("18 a 30", "desde 18", "hasta 30").
 */
export function resumenDeFiltro(filtro: string[] | FiltroRango, etiquetas: Readonly<Record<string, string>> = {}): string {
  if (Array.isArray(filtro)) {
    if (filtro.length === 1) return etiquetas[filtro[0]] || filtro[0];
    return `${formatoConteo(filtro.length)} opciones`;
  }
  const { min, max } = filtro;
  if (min != null && max != null) return `${valorDeRango(min)} a ${valorDeRango(max)}`;
  if (min != null) return `desde ${valorDeRango(min)}`;
  if (max != null) return `hasta ${valorDeRango(max)}`;
  return "todo el rango";
}

type Aplicar = (variable: string, filtro: string[] | FiltroRango, etiquetas: Record<string, string>) => void;

type Props = {
  secciones: ExploradorSeccion[];
  filtros: ExplorarFiltros;
  onChange: (filtros: ExplorarFiltros) => void;
  baseNombre: string | null;
  /** La versión de la base que se explora: los conteos de cada opción salen de ella. */
  fuente?: ExplorarFuente;
};

export default function FiltroCascada({ secciones, filtros, onChange, baseNombre, fuente = "raw" }: Props) {
  // Rótulo de cada opción elegida, para que el chip diga "Mujer" y no "2".
  const [etiquetas, setEtiquetas] = useState<Record<string, Record<string, string>>>({});
  const activos = Object.keys(filtros);
  const firma = JSON.stringify(filtros);
  const variables = useMemo(() => new Map(secciones.flatMap((s) => s.variables).map((v) => [v.name, v])), [secciones]);
  const orden = useMemo(() => secciones.map((s) => s.nombre), [secciones]);
  const nuevas = useMemo(() => candidatasDeFiltro(secciones, filtros), [secciones, filtros]);

  const raiz = useRef<HTMLDivElement>(null);
  // El destino del foco cuando lleguen los filtros nuevos: el chip de una
  // variable, `null` para "Agregar filtro" y `undefined` si no hay nada pendiente.
  const focoPendiente = useRef<string | null | undefined>(undefined);

  /** Lleva el foco al chip de `destino` (o a "Agregar filtro"); si ya no existe, al primer control del grupo. */
  const enfocar = useCallback((destino: string | null) => {
    const grupo = raiz.current;
    if (!grupo) return;
    const chip = destino === null
      ? null
      : Array.from(grupo.querySelectorAll<HTMLElement>("[data-filtro]")).find((e) => e.dataset.filtro === destino);
    const elegido =
      chip?.querySelector<HTMLElement>(".vx-filtro-chip-texto") ??
      grupo.querySelector<HTMLElement>(".vx-filtro-agregar") ??
      grupo.querySelector<HTMLElement>(".vx-filtro-chip-texto");
    elegido?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (focoPendiente.current === undefined) return;
    const destino = focoPendiente.current;
    focoPendiente.current = undefined;
    enfocar(destino);
  }, [firma, enfocar]);

  const cambiar = (siguientes: ExplorarFiltros, destino: string | null) => {
    focoPendiente.current = destino;
    onChange(siguientes);
  };

  const aplicar: Aplicar = (variable, filtro, rotulos) => {
    setEtiquetas((e) => ({ ...e, [variable]: rotulos }));
    cambiar({ ...filtros, [variable]: filtro }, variable);
  };

  function quitar(variable: string) {
    const copia = { ...filtros };
    delete copia[variable];
    cambiar(copia, focoTrasQuitar(activos, variable));
  }

  // Esc lo atiende el Popover, que cierra y desmonta el panel con el foco dentro.
  const alEscapar = (destino: string | null) => (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") enfocar(destino);
  };

  const popover = (trigger: ReactElement, ariaLabel: string, panel: ReactElement, destino: string | null) => (
    <Popover
      trigger={trigger}
      side="bottom"
      align="start"
      maxWidth={460}
      className="pulso-crossbar-popover vx-filtro-popover"
      ariaLabel={ariaLabel}
      cerrarAlCambiar={firma}
    >
      <div className="vx-filtro-popover-marco" onKeyDown={alEscapar(destino)}>
        {panel}
      </div>
    </Popover>
  );

  return (
    <div ref={raiz} className="vx-filtros" role="group" aria-label="Filtros de la pregunta">
      {activos.map((nombre) => {
        const v = variables.get(nombre);
        const rotulo = v?.label || nombre;
        const resumen = resumenDeFiltro(filtros[nombre], etiquetas[nombre]);
        return (
          <span key={nombre} className={`${CLASE_CHIP_CON_CONTROLES} vx-filtro-chip`} data-filtro={nombre}>
            {popover(
              <button type="button" className="vx-filtro-chip-texto" title={`${rotulo}: ${resumen}. Cambiar el filtro`}>
                <span className="vx-filtro-chip-variable">{rotulo}</span>
                <span className="vx-filtro-chip-valor">{resumen}</span>
              </button>,
              `Cambiar el filtro de ${rotulo}`,
              <PanelDeFiltro
                candidatas={candidatasDeFiltro(secciones, filtros, nombre)}
                orden={orden}
                inicial={nombre}
                actual={filtros[nombre]}
                baseNombre={baseNombre}
                fuente={fuente}
                onAplicar={(variable, filtro, rotulos) => {
                  // Cambiar de variable desde el chip reemplaza el filtro, no suma otro.
                  const resto = { ...filtros };
                  if (variable !== nombre) delete resto[nombre];
                  setEtiquetas((e) => ({ ...e, [variable]: rotulos }));
                  cambiar({ ...resto, [variable]: filtro }, variable);
                }}
              />,
              nombre,
            )}
            <ChipControl aria-label={`Quitar el filtro de ${rotulo}`} title="Quitar el filtro" onClick={() => quitar(nombre)}>
              <XIcon size={12} aria-hidden />
            </ChipControl>
          </span>
        );
      })}
      {nuevas.length > 0 ? (
        popover(
          <button type="button" className="vx-chip vx-filtro-agregar">
            <Plus size={12} aria-hidden />
            Agregar filtro
          </button>,
          "Agregar un filtro",
          <PanelDeFiltro candidatas={nuevas} orden={orden} baseNombre={baseNombre} fuente={fuente} onAplicar={aplicar} />,
          null,
        )
      ) : activos.length === 0 ? (
        <span className="vx-barra-nota">Sin variables de opciones, numéricas ni fechas para filtrar</span>
      ) : null}
      {activos.length > 1 && (
        <PulsoButton variant="link" size="sm" onClick={() => cambiar({}, null)}>
          Quitar los filtros
        </PulsoButton>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// El panel del popover: primero la variable, después sus opciones o su rango.
// Vive dentro del Popover, que lo desmonta al cerrar: cada apertura empieza de cero.
// -----------------------------------------------------------------------------

type EstadoValores =
  | { estado: "cargando" }
  | { estado: "error"; mensaje: string }
  | { estado: "listo"; valores: ExplorarValoresResult };

function PanelDeFiltro({
  candidatas,
  orden,
  inicial = null,
  actual = null,
  baseNombre,
  fuente,
  onAplicar,
}: {
  candidatas: VariableCandidata[];
  orden: readonly string[];
  inicial?: string | null;
  actual?: string[] | FiltroRango | null;
  baseNombre: string | null;
  fuente: ExplorarFuente;
  onAplicar: Aplicar;
}) {
  // La variable elegida se guarda entera: al aplicar sale de las candidatas (ya tiene filtro) y, si
  // se buscara por nombre, el panel volvía a la lista y su buscador le quitaba el foco al chip nuevo
  // mientras el Popover se cerraba (QA 5, H3).
  const [variable, setVariable] = useState<VariableCandidata | null>(() =>
    inicial ? candidatas.find((v) => v.name === inicial) ?? null : null,
  );

  if (!variable) {
    return (
      <PanelDeVariables
        candidatas={candidatas}
        orden={orden}
        actual={null}
        onPick={(nombre) => setVariable(candidatas.find((v) => v.name === nombre) ?? null)}
        etiquetaBuscar="Buscar variable para filtrar"
        textoBuscar={buscadorDeFiltro(candidatas.length)}
        familias={FAMILIAS_FILTRABLES}
      />
    );
  }
  return (
    <DetalleDeFiltro
      key={variable.name}
      variable={variable}
      actual={variable.name === inicial ? actual : null}
      baseNombre={baseNombre}
      fuente={fuente}
      onVolver={() => setVariable(null)}
      onAplicar={onAplicar}
    />
  );
}

function DetalleDeFiltro({
  variable,
  actual,
  baseNombre,
  fuente,
  onVolver,
  onAplicar,
}: {
  variable: VariableCandidata;
  actual: string[] | FiltroRango | null;
  baseNombre: string | null;
  fuente: ExplorarFuente;
  onVolver: () => void;
  onAplicar: Aplicar;
}) {
  const [lectura, setLectura] = useState<EstadoValores>({ estado: "cargando" });
  const [intento, setIntento] = useState(0);
  const [elegidas, setElegidas] = useState<string[]>(Array.isArray(actual) ? actual : []);
  const rangoActual = actual && !Array.isArray(actual) ? actual : null;
  const [min, setMin] = useState<string>(rangoActual?.min != null ? String(rangoActual.min) : "");
  const [max, setMax] = useState<string>(rangoActual?.max != null ? String(rangoActual.max) : "");
  const marco = useRef<HTMLDivElement>(null);
  const volver = useRef<HTMLButtonElement>(null);

  // La fila de la variable elegida se desmonta con la lista: el foco pasa a
  // "Variables" mientras se leen los valores y después al primer control de las
  // opciones o del rango, salvo que quien usa el panel ya lo haya movido.
  useEffect(() => {
    volver.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (lectura.estado !== "listo") return;
    const activo = document.activeElement;
    if (activo && activo !== document.body && activo !== volver.current) return;
    marco.current
      ?.querySelector<HTMLElement>(".vx-filtro-cuerpo :is(input, button, [role='switch']):not(:disabled)")
      ?.focus({ preventScroll: true });
  }, [lectura.estado]);

  useEffect(() => {
    let cancel = false;
    setLectura({ estado: "cargando" });
    apiV2ExplorarValores(variable.name, baseNombre, fuente)
      .then((valores) => {
        if (cancel) return;
        setLectura({ estado: "listo", valores });
        // Sin rango previo, el rango propuesto es el de la base.
        if (valores.rango && !rangoActual) {
          setMin(String(valores.rango.min));
          setMax(String(valores.rango.max));
        }
      })
      .catch((e: unknown) => {
        if (!cancel) setLectura({ estado: "error", mensaje: e instanceof Error ? e.message : String(e) });
      });
    return () => {
      cancel = true;
    };
    // `rangoActual` sale de `actual`, que no cambia mientras el panel está abierto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variable.name, baseNombre, fuente, intento]);

  const valores = lectura.estado === "listo" ? lectura.valores : null;
  const rango = valores?.rango && (valores.tipo === "num" || valores.tipo === "fecha") ? valores.rango : null;
  const esFecha = valores?.tipo === "fecha";
  const opciones = valores && !rango ? valores.opciones : [];

  let aplicar: (() => void) | null = null;
  if (rango && (min !== "" || max !== "")) {
    aplicar = () => {
      const r: FiltroRango = {};
      if (min !== "") r.min = esFecha ? min : Number(min);
      if (max !== "") r.max = esFecha ? max : Number(max);
      onAplicar(variable.name, r, {});
    };
  } else if (!rango && elegidas.length > 0) {
    aplicar = () => {
      const rotulos = Object.fromEntries(opciones.filter((o) => elegidas.includes(o.code)).map((o) => [o.code, o.label]));
      onAplicar(variable.name, elegidas, rotulos);
    };
  }

  return (
    <div ref={marco} className="crossbar-panel vx-filtro-panel">
      <div className="crossbar-panel-cab vx-filtro-cab">
        <PulsoButton ref={volver} variant="ghost" size="sm" onClick={onVolver}>
          <ChevronLeft size={14} aria-hidden />
          Variables
        </PulsoButton>
        <div className="vx-filtro-variable">
          <InsigniaTipo tipo={variable.tipo} />
          <span className="crossbar-opcion-texto">
            <span>{variable.label || variable.name}</span>
            <span className="vx-mono">{variable.name}</span>
          </span>
        </div>
      </div>
      <div className="crossbar-panel-lista vx-filtro-cuerpo">
        {lectura.estado === "cargando" && <LoadingBlock variant="inline" minHeight={80} label="Leyendo los valores" />}
        {lectura.estado === "error" && (
          <EstadoVacio
            icono={<AlertTriangle size={16} />}
            titulo="No se pudieron leer los valores"
            descripcion={lectura.mensaje}
            accion={
              <PulsoButton variant="secondary" size="sm" onClick={() => setIntento((n) => n + 1)}>
                Reintentar
              </PulsoButton>
            }
          />
        )}
        {valores && rango && (
          <RangoDeFiltro
            fecha={esFecha}
            rango={rango}
            min={min}
            max={max}
            onMin={setMin}
            onMax={setMax}
          />
        )}
        {valores && !rango && opciones.length > 0 && (
          <ListaDeOpciones
            opciones={opciones}
            valor={elegidas}
            onCambio={setElegidas}
            compacta
            ariaLabel={`Opciones de ${variable.label || variable.name}`}
          />
        )}
        {valores && !rango && opciones.length === 0 && (
          <EstadoVacio icono={<AlertTriangle size={16} />} titulo="Sin valores registrados en esta base" />
        )}
      </div>
      <div className="vx-filtro-pie">
        <span className="vx-barra-nota">
          {rango ? null : elegidas.length === 1 ? "1 opción elegida" : `${formatoConteo(elegidas.length)} opciones elegidas`}
        </span>
        <PulsoButton
          variant="primary"
          size="sm"
          disabled={!aplicar}
          title={aplicar ? undefined : rango ? "Escribe un mínimo o un máximo" : "Elige al menos una opción"}
          onClick={() => aplicar?.()}
        >
          Aplicar filtro
        </PulsoButton>
      </div>
    </div>
  );
}

// Rango de una numérica o una fecha: mínimo y máximo, con el rango de la base
// propuesto y atajos a los percentiles y cuartiles que publica el motor.
function RangoDeFiltro({
  fecha,
  rango,
  min,
  max,
  onMin,
  onMax,
}: {
  fecha: boolean;
  rango: NonNullable<ExplorarValoresResult["rango"]>;
  min: string;
  max: string;
  onMin: (v: string) => void;
  onMax: (v: string) => void;
}) {
  const atajos: { rotulo: string; desde: number | string; hasta: number | string }[] = [];
  if (!fecha && rango.p1 != null && rango.p99 != null) atajos.push({ rotulo: "Percentiles 1 a 99", desde: rango.p1, hasta: rango.p99 });
  if (!fecha && rango.q1 != null && rango.q3 != null) atajos.push({ rotulo: "Cuartiles 1 a 3", desde: rango.q1, hasta: rango.q3 });
  if (atajos.length) atajos.push({ rotulo: "Todo el rango", desde: rango.min, hasta: rango.max });

  return (
    <div className="vx-filtro-rango">
      <p className="vx-barra-nota">
        En la base: {valorDeRango(rango.min)} a {valorDeRango(rango.max)} ({formatoConteo(rango.n_validos)}{" "}
        {rango.n_validos === 1 ? "caso con dato" : "casos con dato"})
      </p>
      <PulsoFieldRow className="vx-filtro-rango-campos" role="group" ariaLabel="Rango del filtro" geometryGroup="validacion/filtro-rango">
        <PulsoField label="Mínimo">
          <PulsoInput size="sm" type={fecha ? "date" : "number"} value={min} onChange={(e) => onMin(e.target.value)} />
        </PulsoField>
        <PulsoField label="Máximo">
          <PulsoInput size="sm" type={fecha ? "date" : "number"} value={max} onChange={(e) => onMax(e.target.value)} />
        </PulsoField>
      </PulsoFieldRow>
      {atajos.length > 0 && (
        <div className="vx-filtro-atajos" role="group" aria-label="Rangos frecuentes">
          {atajos.map((a) => (
            <PulsoButton
              key={a.rotulo}
              variant="secondary"
              size="sm"
              onClick={() => {
                onMin(String(a.desde));
                onMax(String(a.hasta));
              }}
            >
              {a.rotulo}
            </PulsoButton>
          ))}
        </div>
      )}
    </div>
  );
}
