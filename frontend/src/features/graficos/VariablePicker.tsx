import { paraBuscar } from "../../lib/busqueda";
import { nombrePublico } from "./multiapiladas/temasPublicos";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Database, Plus, Search, X } from "lucide-react";
import { useVariables, parseVarRef, formatVarRef } from "./useVariables";
import { safeText } from "./safeText";
import { getDerivedReportVariable } from "./derivedReportVariables";
import { formatoConteo } from "../../lib/formatoNumero";
import { CargaDeBloque } from "../../components/CargaDeBloque";
import { describeScale, scaleKeyOf, type ScaleVar } from "./multiApiladasScale";
import { textoPlano } from "./textoPlano";
import { contextoConBaseDeLamina, estadoBaseDeRef, nombreVisibleDeFuente } from "./baseDeReferencia";
import { FijarEnOtraBase, PastillaBaseRef } from "./PastillaBaseRef";
import { fuentesPermitidas } from "./fuentesPermitidas";
import { encuestaDeFuente, fuentesSinTablas, variablesDeEncuesta } from "./encuestaConTablas";
import type { TipoIndicador } from "../../api/indicadores";
import { baseDeRefIndicador, idDeRefIndicador, refDeIndicador } from "./refIndicador";
import { useIndicadoresDeBase } from "./useIndicadoresDeBase";
import { GrupoIndicadores } from "./GrupoIndicadores";
import { NOMBRE_DE_TIPO } from "../analitica/indicadores/modeloDeIndicadores";
import { usePlanStore } from "./store";
import { laminasDePregunta, laminasPorPregunta, rotuloUso } from "./usoDePreguntas";
import { useListaConTeclado } from "./useListaConTeclado";
import "./variablePicker.css";

type Props = {
  value: string | null | undefined;
  onChange: (v: string | null) => void;
  placeholder?: string;
  filter?: (tipo: string) => boolean;
  allowEmpty?: boolean;
  /** Sin el rótulo de la base en el disparador: donde la fila ya dice de qué público es (tarjetas por público). */
  ocultarBase?: boolean;
  /** Base en la que abre el buscador mientras no hay pregunta elegida: la fila de un público abre en la suya (antes abría
   *  en la primera base del estudio y, desde la fila de Estudiantes, buscaba en Docentes). */
  fuenteInicial?: string;
  /** Sin pastilla de base en una referencia sin prefijo: donde el motor la lee en la base del gráfico (los cruces de las
   *  tarjetas de diferencias, `.sig_var_local`; U15 del checklist de mandos del mazo). */
  sinAvisoDeBase?: boolean;
  /** Sólo las preguntas de esta base: «Dividir por» en la base de la pregunta del gráfico (R7-1). Un valor guardado de
   *  otra base se sigue mostrando en el disparador, para que se vea y se cambie. */
  soloBase?: string | null;
  /** Sólo las preguntas de estas bases (las elegidas en la lámina: la cobertura por categorías, ronda 18). Vacío o sin
   *  ninguna conocida, todas. La pregunta se guarda siempre con el prefijo de su base, porque es la base que se cuenta. */
  soloBases?: readonly string[] | null;
  /** Base con que se lee una ref sin prefijo cuando el gráfico la cuenta en sus propias bases (la primera elegida en la
   *  cobertura por categorías, ronda 19); sin ella, la base activa del informe. */
  baseDeRefSuelta?: string | null;
  /** La ranura admite un indicador ("ind:<id>", ADR 0153 §5): el selector suma el grupo Indicadores de la base. */
  admiteIndicadores?: boolean;
  /** Tipos de indicador que la ranura no puede dibujar. */
  excluirTiposIndicador?: readonly TipoIndicador[];
  /** La ranura sólo cita indicadores (las barras de indicadores, F3.4): sin preguntas de la base ni "Sin variable". */
  soloIndicadores?: boolean;
  /** Dónde se monta la lista (un diálogo modal con `translate`, que no deja tocar lo que queda fuera): sin él, el
   *  documento. La posición se mide contra ese contenedor. */
  portalEn?: () => HTMLElement | null;
  /** Preguntas que ya están en la lista que se arma: no se ofrecen otra vez. */
  excluir?: ReadonlySet<string>;
  /** La pregunta que fija la escala de la lista: cada opción dice la suya y marca la que no coincide. */
  escalaAncla?: ScaleVar;
  /** Por qué no se puede elegir otra (el tope de barras): el selector queda deshabilitado con ese motivo. */
  bloqueo?: string;
  /** El título bajo el que va la pregunta: si su enunciado es el mismo, se muestra su código y no el texto repetido. */
  tituloDeLista?: string;
  /** El selector agrega a una lista: se muestra como acción, con "+". */
  agrega?: boolean;
  /** Contenido propio del disparador: la celda de la tabla de variables (código, barra y casos). */
  celda?: ReactNode;
  /** Nombre accesible del disparador con `celda`. */
  etiquetaCelda?: string;
  /** Título de la lista abierta, cuando la ranura nombra lo que pide ("Elegir la pregunta" en el catálogo). */
  tituloLista?: string;
};

// VariablePicker multi-base (v0.2+).
//
// Si el estudio tiene 1 sola base (`multi=false`), el UI es el mismo de
// siempre: un dropdown con todas las variables y un input de búsqueda.
// El `value` se guarda sin prefijo ("sexo", "p5").
//
// Si hay >1 base (`multi=true`), aparece un dropdown adicional "Fuente"
// arriba. El `value` se guarda con prefijo ("docentes$sexo"). Al cambiar
// la fuente, el dropdown de variables se re-filtra.
//
// Si el value ya viene prefijado (de un plan guardado en una sesión
// anterior), se respeta la fuente — incluso en single-base (se asume que
// el analista lo guardó conscientemente así).

export default function VariablePicker({
  value, onChange, placeholder = "Sin variable seleccionada", filter, allowEmpty = false, ocultarBase = false, fuenteInicial, sinAvisoDeBase = false, soloBase = null, soloBases = null, baseDeRefSuelta = null,
  admiteIndicadores: admiteIndicadoresProp = false, excluirTiposIndicador, soloIndicadores = false, portalEn, tituloLista,
  excluir, escalaAncla, bloqueo, tituloDeLista, agrega = false, celda, etiquetaCelda,
}: Props) {
  const admiteIndicadores = admiteIndicadoresProp || soloIndicadores;
  const { sources: todas, multi, variables, relacionBases, baseActiva, scope, loading, error } = useVariables();
  // GI5 (19-12): cada pregunta dice en qué láminas ya se grafica; reemplaza al contador de la cabecera.
  const slidesDelPlan = usePlanStore((s) => s.plan.slides);
  const usoPorPregunta = useMemo(() => laminasPorPregunta(slidesDelPlan), [slidesDelPlan]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [draftSource, setDraftSource] = useState<string | null>(null);
  const [popoverSide, setPopoverSide] = useState<"top" | "bottom">("bottom");
  const [popoverStyle, setPopoverStyle] = useState<CSSProperties>({});
  const idLista = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Parsear el value actual a (source, name).
  const parsed = useMemo(() => parseVarRef(value), [value]);
  // Con varias bases, de qué base lee el motor una ref sin prefijo: la activa del informe (baseDeReferencia.ts).
  const estadoBase = useMemo(
    () => (sinAvisoDeBase || idDeRefIndicador(value) !== null ? { tipo: "sin-aviso" as const } : estadoBaseDeRef(value, contextoConBaseDeLamina(
      { multi, variables: variables ?? [], baseActiva, relacionBases, scope }, baseDeRefSuelta,
    ))),
    [sinAvisoDeBase, value, multi, variables, baseActiva, relacionBases, scope, baseDeRefSuelta],
  );
  const derivedVariable = useMemo(() => getDerivedReportVariable(value), [value]);
  const clavesBases = soloBases?.join("\u001F") ?? "";
  const sources = useMemo(
    () => fuentesPermitidas(todas, soloBase, clavesBases ? clavesBases.split("\u001F") : null),
    [soloBase, clavesBases, todas],
  );
  // ADR 0157: la tabla de un grupo que se repite no es otra pestaña; sus preguntas se listan en su encuesta.
  const tabs = useMemo(() => fuentesSinTablas(sources, relacionBases), [sources, relacionBases]);
  // Con bases acotadas la ref lleva su base aunque el estudio tenga una sola: sin prefijo se leería de la activa.
  const conPrefijo = multi || !!soloBases?.length;
  const sourceKey = tabs.map((source) => source.name).join("\u001F");
  const inicial = encuestaDeFuente(fuenteInicial, relacionBases);
  const firstSourceName = (inicial && tabs.some((source) => source.name === inicial) ? inicial : tabs[0]?.name) ?? null;
  const valueSource = parsed.source && todas.some((source) => source.name === parsed.source)
    ? parsed.source
    : null;
  const valueTab = encuestaDeFuente(valueSource, relacionBases);

  // Fuente visible en el popover: arranca desde la variable guardada, pero
  // puede cambiarse libremente antes de confirmar otra variable.
  const pickerSource = draftSource && tabs.some((source) => source.name === draftSource)
    ? draftSource
    : (valueTab && tabs.some((source) => source.name === valueTab) ? valueTab : firstSourceName);

  useEffect(() => {
    const names = new Set(sourceKey.split("\u001F").filter(Boolean));
    if (valueTab && names.has(valueTab)) {
      setDraftSource(valueTab);
      return;
    }
    setDraftSource((current) => current && names.has(current) ? current : firstSourceName);
  }, [firstSourceName, valueTab, sourceKey]);

  useEffect(() => {
    if (!open) return;
    function onDocMouseDown(e: MouseEvent) {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) requestAnimationFrame(() => searchRef.current?.focus());
  }, [open]);

  const alTeclear = useListaConTeclado({ lista: popoverRef, campo: searchRef, abierta: open, consulta: query.trim(), clave: pickerSource ?? "", idSenalada: `${idLista}-senalada` });

  // F3.2: un indicador se lee de la base de su ref o, sin ella, de la base abierta en el buscador.
  const idIndicador = admiteIndicadores ? idDeRefIndicador(value) : null;
  const baseIndicadores = baseDeRefIndicador(value) ?? (open ? pickerSource : null) ?? pickerSource ?? baseActiva ?? null;
  const indicadores = useIndicadoresDeBase(admiteIndicadores ? baseIndicadores : null, admiteIndicadores && (open || !!idIndicador));

  if (loading) return <CargaDeBloque label="Cargando variables" />;
  if (error) {
    const isSessionLost = error.includes("E_NO_SESSION");
    return (
      <span className="pulso-gv2-variable-status is-error">
        {isSessionLost ? "Sesión no disponible" : error}
      </span>
    );
  }

  if (derivedVariable) {
    return (
      <div className="pulso-gv2-variable-picker is-derived">
        <div
          className="pulso-gv2-variable-trigger has-value is-derived"
          aria-label={`${derivedVariable.label}, variable derivada del informe`}
        >
          <span className="pulso-gv2-variable-trigger-icon" aria-hidden="true">
            <Database size={14} />
          </span>
          <span className="pulso-gv2-variable-trigger-copy">
            <strong>{derivedVariable.label}</strong>
            <small>{derivedVariable.name}</small>
          </span>
          <span className="pulso-gv2-variable-trigger-source">Derivada del informe</span>
        </div>
        <span className="pulso-gv2-variable-derived-note">{derivedVariable.origin}</span>
      </div>
    );
  }

  // Variables de la fuente activa (con filtro de tipo + búsqueda).
  const source = tabs.find((s) => s.name === pickerSource) ?? tabs[0];
  const allVars = source ? variablesDeEncuesta(sources, relacionBases, source.name) : [];
  const elegibles = <V extends { name: string; tipo: string; fuente?: string | null }>(vars: readonly V[], fuente?: string): V[] => vars.filter((v) =>
    (!filter || filter(v.tipo)) && !excluir?.has(formatVarRef(v.fuente ?? fuente ?? null, safeText(v.name), conPrefijo)));
  // Lo que no se grafica (códigos de encuesta, contactos) va al final: encabezaba la lista por su orden en la base.
  const enOrden = elegibles(allVars);
  const eligible = [...enOrden.filter((v) => v.graphable !== false), ...enOrden.filter((v) => v.graphable === false)];
  let filtered = eligible;
  const q = paraBuscar(query);
  if (q) {
    filtered = filtered.filter((v) =>
      paraBuscar(safeText(v.name)).includes(q) ||
      paraBuscar(safeText(v.label)).includes(q) ||
      paraBuscar(safeText(v.seccion)).includes(q) ||
      paraBuscar(safeText(v.list_name)).includes(q),
    );
  }
  const cuenta = q
    ? `${formatoConteo(filtered.length)} de ${formatoConteo(eligible.length)} preguntas`
    : `${formatoConteo(eligible.length)} disponibles`;
  const visibleVars = soloIndicadores ? [] : filtered.slice(0, 120);
  // Con la ranura sólo de indicadores, cuántos ofrece la base con la búsqueda actual (el vacío lleva su texto).
  const indicadoresOfrecidos = indicadores.fase === "lista"
    ? indicadores.indicadores.filter((i) => !(excluirTiposIndicador ?? []).includes(i.tipo) && (!q || paraBuscar(i.nombre).includes(q))).length
    : null;
  const cuentaDeIndicadores = indicadoresOfrecidos === null ? null : `${formatoConteo(indicadoresOfrecidos)} ${indicadoresOfrecidos === 1 ? "disponible" : "disponibles"}`;
  const baseResuelta = estadoBase.tipo === "base-activa" || estadoBase.tipo === "en-otra-base" ? estadoBase.base : null;
  const selectedSourceName = valueSource ?? baseResuelta ?? pickerSource;
  const selectedSource = todas.find((s) => s.name === selectedSourceName) ?? source;
  const selectedVar = selectedSource?.variables.find((v) => safeText(v.name) === parsed.name) ?? null;
  const selectedLabel = selectedVar ? textoPlano(safeText(selectedVar.label, selectedVar.name)) : "";
  const selectedCode = selectedVar ? safeText(selectedVar.name) : "";
  // Una pregunta de la tabla de un grupo que se repite se rotula por lo que es, no por el nombre interno de la tabla.
  // Con una sola base no hay nada que decir de dónde sale; con varias, la base se nombra como en Carga, nunca con su
  // identificador (`default` se leía en la pastilla).
  const selectedSourceLabel = selectedVar
    ? (selectedSource?.name && relacionBases?.padreDe?.[selectedSource.name] ? "Grupo que se repite" : (multi ? nombreVisibleDeFuente(selectedSource?.name) : ""))
    : (multi ? nombreVisibleDeFuente(pickerSource) : "");
  // Con varias bases, una referencia sin prefijo se lee de la base activa del informe, igual que en el motor. La
  // pastilla dice de cuál, o avisa si la pregunta está en otra base o en ninguna.
  const sinPrefijo = multi && !parsed.source && !!parsed.name && !idIndicador;
  const indicadorElegido = idIndicador && indicadores.fase === "lista"
    ? indicadores.indicadores.find((i) => i.id === idIndicador) ?? null
    : null;
  const rotuloIndicador = !idIndicador ? null
    : indicadorElegido ? indicadorElegido.nombre
    : indicadores.fase === "lista" ? "Indicador retirado"
    : indicadores.fase === "error" ? "Indicadores sin leer"
    : "Leyendo el indicador";

  function handleSourceChange(newSource: string) {
    if (!tabs.some((s) => s.name === newSource)) return;
    setDraftSource(newSource);
  }

  function commitVariable(newName: string, fuente?: string) {
    if (!newName) {
      onChange(allowEmpty ? null : "");
      setOpen(false);
      return;
    }
    // Una pregunta de la tabla lleva su fuente: es la que el motor lee.
    const deOtraFuente = !!fuente && fuente !== pickerSource;
    onChange(formatVarRef(fuente ?? pickerSource, newName, conPrefijo || deOtraFuente));
    // El que agrega a una lista queda abierto: se eligen varias preguntas seguidas y se cierra con Esc o fuera.
    if (agrega) return;
    setOpen(false);
    setQuery("");
  }

  function commitIndicador(id: string) {
    onChange(refDeIndicador(id, pickerSource, conPrefijo));
    setOpen(false);
    setQuery("");
  }

  function fijarEnBase(base: string) {
    if (!parsed.name || !sources.some((s) => s.name === base)) return;
    onChange(formatVarRef(base, parsed.name, true));
  }

  function clearVariable(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    onChange(allowEmpty ? null : "");
    setQuery("");
  }

  function toggleOpen() {
    if (open) {
      setOpen(false);
      return;
    }
    const medida = rootRef.current?.getBoundingClientRect();
    // Dentro de un contenedor con `translate`, `position: fixed` se mide contra él: la posición pasa a sus coordenadas.
    const marco = portalEn?.()?.getBoundingClientRect() ?? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    const rect = medida
      ? { left: medida.left - marco.left, top: medida.top - marco.top, bottom: medida.bottom - marco.top }
      : null;
    if (rect) {
      const spaceBelow = marco.height - rect.bottom;
      const spaceAbove = rect.top;
      const nextSide = spaceBelow < 420 && spaceAbove > spaceBelow ? "top" : "bottom";
      const available = nextSide === "top" ? spaceAbove : spaceBelow;
      const width = Math.min(620, marco.width - 28);
      const left = Math.max(14, Math.min(rect.left, marco.width - width - 14));
      setPopoverSide(nextSide);
      const maxHeight = Math.max(280, Math.min(580, available - 16));
      setPopoverStyle({
        left,
        width,
        maxHeight,
        ...(nextSide === "top"
          ? { bottom: marco.height - rect.top + 8 }
          : { top: rect.bottom + 8 }),
      });
    }
    setOpen(true);
  }

  const repetida = !!selectedVar && !!tituloDeLista && textoPlano(tituloDeLista).trim() === String(selectedLabel).trim();
  return (
    <div className={`pulso-gv2-variable-picker${agrega ? " is-agregar" : ""}${celda ? " is-celda" : ""}${allowEmpty && (selectedVar || idIndicador) ? " has-clear" : ""}`} ref={rootRef}>
      <button
        type="button"
        className={`pulso-gv2-variable-trigger ${selectedVar || indicadorElegido ? "has-value" : ""}`}
        onClick={toggleOpen}
        disabled={!!bloqueo}
        title={bloqueo ?? (repetida ? String(selectedLabel) : undefined)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={celda ? etiquetaCelda : undefined}
      >
        {celda && <ChevronDown size={14} aria-hidden="true" className="pulso-gv2-variable-flecha" />}
        {celda ?? <>
        <span className="pulso-gv2-variable-trigger-icon" aria-hidden="true">
          {agrega ? <Plus size={14} /> : <Database size={14} />}
        </span>
        <span className="pulso-gv2-variable-trigger-copy">
          <strong>{rotuloIndicador ?? (selectedVar ? (repetida ? selectedCode : selectedLabel) : estadoBase.tipo === "en-ninguna" ? parsed.name : placeholder)}</strong>
          <small>
            {soloIndicadores && !idIndicador ? null : idIndicador
              ? (indicadorElegido ? `Indicador, ${NOMBRE_DE_TIPO[indicadorElegido.tipo].toLowerCase()}` : indicadores.fase === "lista" ? "Ya no está en la base" : "")
              : selectedVar
              ? (repetida ? respuestasDe(selectedVar.n_non_empty) : selectedCode)
              : `${formatoConteo(eligible.length)} pregunta${eligible.length === 1 ? "" : "s"} disponible${eligible.length === 1 ? "" : "s"}`}
          </small>
        </span>
        {sinPrefijo ? (
          <PastillaBaseRef estado={estadoBase} ocultarNeutra={ocultarBase} />
        ) : (selectedVar || (indicadorElegido && multi)) && selectedSourceLabel && !ocultarBase && !sinPrefijo ? (
          <span className="pulso-gv2-variable-trigger-source">{nombrePublico(selectedSourceLabel)}</span>
        ) : null}
        <ChevronDown size={14} className="pulso-gv2-variable-trigger-chevron" />
        </>}
      </button>

      {allowEmpty && (selectedVar || idIndicador) && (
        <button
          type="button"
          className="pulso-gv2-variable-clear"
          onClick={clearVariable}
          aria-label="Quitar variable"
          title="Quitar variable"
        >
          <X size={13} />
        </button>
      )}

      <FijarEnOtraBase estado={estadoBase} baseActiva={baseActiva ?? relacionBases?.resolutora ?? null} onFijar={fijarEnBase} />

      {open && typeof document !== "undefined" && createPortal((
        <div
          ref={popoverRef}
          className="pulso-gv2-variable-popover"
          data-side={popoverSide}
          style={popoverStyle}
          role="dialog"
          aria-label={soloIndicadores ? "Seleccionar indicador" : "Seleccionar variable"}
        >
          <div className="pulso-gv2-variable-popover-head">
            <div>
              <strong>{tituloLista ?? (soloIndicadores ? "Elegir indicador" : "Elegir variable")}</strong>
              {/* El nombre interno de la base ("default") no dice nada: solo la cuenta. */}
              <small>{soloIndicadores ? cuentaDeIndicadores : tabs.length > 1 && !q ? null : cuenta}</small>
            </div>
          </div>

          {tabs.length > 1 && (
            <div className="pulso-gv2-variable-sources" aria-label="Bases disponibles">
              {tabs.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  className={s.name === pickerSource ? "is-active" : ""}
                  onClick={() => handleSourceChange(s.name)}
                >
                  <span>{nombrePublico(s.name)}</span>
                  {/* La cuenta es de preguntas: con la ranura solo de indicadores no corresponde. */}
                  {!soloIndicadores && <b>{formatoConteo(elegibles(s.variables, s.name).length)}</b>}
                </button>
              ))}
            </div>
          )}

          <div className="pulso-gv2-variable-search">
            <Search size={14} />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={alTeclear}
              role="combobox"
              aria-expanded
              aria-autocomplete="list"
              aria-controls={idLista}
              placeholder={soloIndicadores ? "Buscar indicador" : "Buscar por código, pregunta, sección o lista"}
              aria-label={soloIndicadores ? "Buscar indicador" : "Buscar variable"}
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Limpiar búsqueda">
                <X size={12} />
              </button>
            )}
          </div>

          <div id={idLista} className="pulso-gv2-variable-list" role="listbox" aria-label={soloIndicadores ? "Indicadores disponibles" : "Preguntas disponibles"}>
            {allowEmpty && !soloIndicadores && (
              <button
                type="button"
                className={`pulso-gv2-variable-option is-empty ${!parsed.name ? "is-selected" : ""}`}
                onClick={() => commitVariable("")}
                role="option"
                aria-selected={!parsed.name}
              >
                <span className="pulso-gv2-variable-option-check">{!parsed.name && <Check size={13} />}</span>
                <span className="pulso-gv2-variable-option-main">
                  <strong>Sin variable</strong>
                  <small>Dejar este campo sin asignar.</small>
                </span>
              </button>
            )}

            {admiteIndicadores && (
              <GrupoIndicadores estado={indicadores} consulta={q} elegido={idIndicador}
                excluirTipos={excluirTiposIndicador} onElegir={(i) => commitIndicador(i.id)} />
            )}

            {visibleVars.map((v) => {
              const name = safeText(v.name);
              const label = safeText(v.label, name);
              const selected = !idIndicador && name === parsed.name && (valueSource ? v.fuente === valueSource : v.fuente === pickerSource);
              return (
                <button
                  key={`${v.fuente}$${name}`}
                  type="button"
                  className={`pulso-gv2-variable-option ${selected ? "is-selected" : ""}`}
                  onClick={() => commitVariable(name, v.fuente)}
                  role="option"
                  aria-selected={selected}
                  title={label}
                >
                  <span className="pulso-gv2-variable-option-check">
                    {selected && <Check size={13} />}
                  </span>
                  <span className="pulso-gv2-variable-option-main">
                    <span className="pulso-gv2-variable-option-title">
                      <strong>{textoPlano(label)}</strong>
                      <code>{name}</code>
                    </span>
                    <span className="pulso-gv2-variable-option-meta">
                      {/* ADR 0157: una pregunta del grupo que se repite cuenta registros, no encuestados. */}
                      {v.deTabla && <em>Grupo que se repite</em>}
                      {v.seccion && <em>{textoPlano(v.seccion)}</em>}
                      {v.tipo && <em>{friendlyVarType(v.tipo)}</em>}
                      {typeof v.n_non_empty === "number" && <em>{formatoConteo(v.n_non_empty)} {v.deTabla ? (v.n_non_empty === 1 ? "registro" : "registros") : (v.n_non_empty === 1 ? "respuesta" : "respuestas")}</em>}
                      {escalaAncla && !!v.choices?.length && (
                        <em className={esOtraEscala(escalaAncla, v) ? "is-muted" : undefined}>{esOtraEscala(escalaAncla, v) ? `Otra escala: ${describeScale(v)}` : describeScale(v)}</em>
                      )}
                      {v.is_recoded && <em>recodificada</em>}
                      {v.data_available === false && <em className="is-muted">sin datos</em>}
                      {(() => {
                        const uso = rotuloUso(laminasDePregunta(usoPorPregunta, formatVarRef(v.fuente ?? null, name, true), baseActiva));
                        return uso ? <em className="is-usada">{uso}</em> : null;
                      })()}
                    </span>
                  </span>
                </button>
              );
            })}

            {soloIndicadores && indicadoresOfrecidos === 0 && (
              <div className="pulso-gv2-variable-empty">
                {q ? "Ningún indicador coincide con la búsqueda." : "Sin indicadores en esta base. Se definen en Analítica, pestaña Indicadores."}
              </div>
            )}

            {!soloIndicadores && visibleVars.length === 0 && (
              <div className="pulso-gv2-variable-empty">
                No hay variables que coincidan con la búsqueda actual.
              </div>
            )}

            {!soloIndicadores && filtered.length > visibleVars.length && (
              <div className="pulso-gv2-variable-more">
                Mostrando {formatoConteo(visibleVars.length)} de {formatoConteo(filtered.length)}. Afina la búsqueda para ver resultados más precisos.
              </div>
            )}
          </div>
        </div>
      ), portalEn?.() ?? document.body)}

      {allVars.length === 0 && !soloIndicadores && (
        <span className="pulso-gv2-variable-status">
          Sin variables. Prepara datos en Analítica antes de configurar el gráfico.
        </span>
      )}
    </div>
  );
}

const respuestasDe = (n: number | null | undefined): string =>
  typeof n === "number" ? `${formatoConteo(n)} ${n === 1 ? "respuesta" : "respuestas"}` : "";

const esOtraEscala = (ancla: ScaleVar, v: ScaleVar): boolean =>
  !!scaleKeyOf(ancla) && !!scaleKeyOf(v) && scaleKeyOf(ancla) !== scaleKeyOf(v);

function friendlyVarType(tipo: string) {
  const normalized = safeText(tipo).toLowerCase();
  if (!normalized) return "tipo no definido";
  if (normalized.includes("select_one")) return "selección única";
  if (normalized.includes("select_multiple")) return "selección múltiple";
  if (normalized.includes("integer")) return "entero";
  if (normalized.includes("decimal")) return "decimal";
  if (normalized.includes("text")) return "texto";
  if (normalized.includes("date")) return "fecha";
  return normalized.replaceAll("_", " ");
}
