// =============================================================================
// CrossBar.tsx — "Cruzar por" de la barra de lectura del explorador (E7)
// =============================================================================
// Sin cruce: un chip "Elegir variable" que abre el selector. Con cruce: el
// chip lleno con la variable cruzada, "Cambiar" y × para quitarlo.
//
// El selector lista TODAS las variables (el motor elige el gráfico por el
// par), buscable por texto o código, filtrable por tipo, agrupado por sección
// —la de la pregunta primero— y cada fila anticipa el gráfico que resulta
// (`graficoDelPar`). Una abierta sólo se cruza con una única: las demás quedan
// a la vista, atenuadas, y el pie dice la limitación (`LIMITE_ABIERTA`).
// =============================================================================

import type { CSSProperties, ReactElement, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ArrowRight, ChevronDown, Info, X as XIcon } from "../../../vendor/lucide-react";
import { Popover } from "../../../components/Popover";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import "./crossBar.css";
import type { ExploradorSeccion, ExploradorVariable } from "../types";
import ChipsTipo from "../tabs/explorar/ChipsTipo";
import InsigniaTipo from "../tabs/explorar/InsigniaTipo";
import { abiertaSinCruce, graficoDelPar, LIMITE_ABIERTA } from "../tabs/explorar/graficoDelPar";
import { coincide, conteoPorFamilia, enFamilia, type FamiliaTipo } from "../tabs/explorar/tiposVariable";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { formatoConteo } from "../../../lib/formatoNumero";

export type CrossBarProps = {
  secciones: ExploradorSeccion[];
  /** Variable principal (no se lista en el selector). */
  selfVar: string;
  /** Sección de la variable principal (va primero en el selector). */
  selfSeccion: string | null;
  /** Variable cruzada actualmente, o null si no hay cruce. */
  cruzar: string | null;
  onChange: (v: string | null) => void;
  style?: CSSProperties;
};

export default function CrossBar({
  secciones,
  selfVar,
  selfSeccion,
  cruzar,
  onChange,
  style,
}: CrossBarProps) {
  const self = useMemo(
    () => secciones.flatMap((s) => s.variables).find((v) => v.name === selfVar) ?? null,
    [secciones, selfVar],
  );

  const candidatas = useMemo<VariableCandidata[]>(
    () =>
      secciones.flatMap((s) =>
        s.variables.filter((v) => v.name !== selfVar).map((v) => ({ ...v, seccion: s.nombre })),
      ),
    [secciones, selfVar],
  );
  const orden = useMemo(
    () => secciones.map((s) => s.nombre).sort((a, b) => Number(b === selfSeccion) - Number(a === selfSeccion)),
    [secciones, selfSeccion],
  );

  const crossedVar = cruzar ? candidatas.find((v) => v.name === cruzar) ?? null : null;

  const selfTipo = self?.tipo ?? null;
  const sinCruce = (v: VariableCandidata) => !!selfTipo && abiertaSinCruce(selfTipo, v.tipo);
  const hayLimite = candidatas.some(sinCruce);

  // Popover del kit (L1): portal, posición, Escape y click fuera los pone él;
  // se cierra solo al elegir (cerrarAlCambiar={cruzar}). El buscador y el
  // tipo viven en el panel, que se desmonta al cerrar: cada apertura empieza limpia.
  const panel = (
    <PanelDeVariables
      candidatas={candidatas}
      orden={orden}
      actual={cruzar}
      onPick={onChange}
      etiquetaBuscar="Buscar variable para cruzar"
      bloqueada={(v) => (sinCruce(v) ? LIMITE_ABIERTA : null)}
      cola={(v) => {
        const grafico = selfTipo ? graficoDelPar(selfTipo, v.tipo) : null;
        return grafico ? (
          <span className="crossbar-grafico">
            <ArrowRight size={12} aria-hidden />
            <span className="crossbar-grafico-texto">{grafico}</span>
          </span>
        ) : null;
      }}
      pie={
        hayLimite ? (
          <p className="crossbar-limite">
            <Info size={14} aria-hidden />
            <span>{LIMITE_ABIERTA}</span>
          </p>
        ) : null
      }
    />
  );
  const popover = (trigger: ReactElement) => (
    <Popover
      trigger={trigger}
      side="bottom"
      align="start"
      maxWidth={460}
      className="pulso-crossbar-popover"
      ariaLabel="Elegir variable para cruzar"
      cerrarAlCambiar={cruzar}
    >
      {panel}
    </Popover>
  );

  return (
    <div className="crossbar" style={style}>
      {!crossedVar &&
        popover(
          <button type="button" className="vx-chip" aria-haspopup="dialog">
            Elegir variable
            <ChevronDown size={12} aria-hidden />
          </button>,
        )}
      {crossedVar && (
        <>
          <span className="crossbar-activa" title={crossedVar.name}>
            {crossedVar.label || crossedVar.name}
          </span>
          {popover(
            <PulsoButton variant="link" size="sm" aria-haspopup="dialog" title="Cambiar variable de cruce">
              Cambiar
            </PulsoButton>,
          )}
          <PulsoButton variant="icon" size="sm" intent="remove" aria-label="Quitar cruce" title="Quitar cruce" onClick={() => onChange(null)}>
            <XIcon size={12} aria-hidden />
          </PulsoButton>
        </>
      )}
    </div>
  );
}

/** Una variable del selector, con la sección donde vive. */
export type VariableCandidata = ExploradorVariable & { seccion: string };

/**
 * El selector de variables del explorador (buscador, chips de tipo y la lista
 * agrupada por sección), compartido por "Cruzar por" y por "Filtros". Cada
 * uso pone lo que va a la derecha de la fila (`cola`), qué filas quedan a la
 * vista pero sin elegir (`bloqueada`) y la nota del pie.
 */
export function PanelDeVariables({
  candidatas,
  orden,
  actual,
  onPick,
  etiquetaBuscar,
  textoBuscar,
  familias = null,
  cola,
  bloqueada,
  pie = null,
}: {
  candidatas: readonly VariableCandidata[];
  /** Nombres de sección en el orden en que se listan. */
  orden: readonly string[];
  actual: string | null;
  onPick: (name: string) => void;
  /** Nombre accesible del buscador. */
  etiquetaBuscar: string;
  /** El texto de ayuda del buscador, si el conteo no son todas las variables (QA 5, H8). */
  textoBuscar?: string;
  familias?: readonly FamiliaTipo[] | null;
  cola?: (v: VariableCandidata) => ReactNode;
  /** Motivo por el que una fila no se puede elegir, o null. */
  bloqueada?: (v: VariableCandidata) => string | null;
  pie?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [familia, setFamilia] = useState<FamiliaTipo>("todas");
  const conteo = useMemo(() => conteoPorFamilia(candidatas), [candidatas]);
  const grupos = useMemo(() => {
    const visibles = candidatas.filter((v) => enFamilia(v, familia) && coincide(v, query));
    return orden
      .map((nombre) => ({ nombre, vars: visibles.filter((v) => v.seccion === nombre) }))
      .filter((g) => g.vars.length > 0);
  }, [candidatas, familia, query, orden]);
  const searchRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    searchRef.current?.focus();
  }, []);
  const total = candidatas.length;

  return (
    <div className="crossbar-panel">
      <div className="crossbar-panel-cab">
        <PulsoInput
          ref={searchRef}
          size="sm"
          type="search"
          aria-label={etiquetaBuscar}
          placeholder={textoBuscar ?? (total === 1 ? "Buscar la variable" : `Buscar entre las ${formatoConteo(total)} variables`)}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <ChipsTipo valor={familia} conteo={conteo} onCambio={setFamilia} etiqueta="Filtrar por tipo" familias={familias} />
      </div>
      <div className="crossbar-panel-lista">
        {grupos.length === 0 ? (
          <EstadoVacio icono={<Search size={16} />} titulo="Sin variables que coincidan" />
        ) : (
          grupos.map((g) => (
            <div key={g.nombre} className="crossbar-grupo">
              <span className="vx-eyebrow">{g.nombre}</span>
              {g.vars.map((v) => {
                const motivo = bloqueada ? bloqueada(v) : null;
                const extra = cola ? cola(v) : null;
                return (
                  <button
                    key={v.name}
                    type="button"
                    className={`crossbar-opcion${motivo ? " is-sin-cruce" : ""}`}
                    aria-current={v.name === actual ? "true" : undefined}
                    disabled={!!motivo}
                    title={motivo ?? undefined}
                    onClick={() => onPick(v.name)}
                  >
                    <InsigniaTipo tipo={v.tipo} />
                    <span className="crossbar-opcion-texto">
                      <span>{v.label || v.name}</span>
                      <span className="vx-mono">{v.name}</span>
                    </span>
                    {extra}
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>
      {pie}
    </div>
  );
}
