// =============================================================================
// canvas-graph/ConnectionConditionPicker.tsx — panel de condición tras soltar una flecha
// =============================================================================
// Al soltar una flecha entre dos nodos, este panel pregunta qué condición dispara la visibilidad:
// tiene un valor, está vacío, es igual a… o es distinto de… (con buscador sobre la lista completa si el
// origen es un select). Si el destino ya tenía `relevant`, un segundo paso pregunta cómo combinarlas.
//
// E1 (2026-10-20): antes iba `position: fixed` dentro del lienzo, con un translate y un backdrop-filter que le
// cambiaban el origen. Salía en zonas irregulares, se cortaba y la lista de opciones lo estiraba entero.
// Ahora va en un portal dentro del marco del editor (como PanelMarca), con ancho fijo, alto con tope y scroll
// propio. Se mueve arrastrando la cabecera, nunca sale de la ventana y la lista larga tiene alto fijo.
// =============================================================================

import { paraBuscar } from "../../../lib/busqueda";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { RadioDeTarjeta } from "../../../components/RadioDeTarjeta";
import { createPortal } from "react-dom";
import { Check, GripVertical, Search, X } from "../../../vendor/lucide-react";
import { compactTitle, nodeDisplayName } from "./DetalleNodo";
import type { CatalogContext, GraphNode } from "./buildGraph";
import {
  altoMaximoCondicion,
  anchoCondicion,
  encajarCondicion,
  posicionInicialCondicion,
  type Caja,
} from "./posicionCondicion";
import { aceptaVarias, claseDeOrigen, expresionDeCondicion, operadoresDe, operadorInicial, pideSegundoValor, pideValor, type OperadorConexion } from "./condicionConexion";
import "./condicionPanel.css";

type Operator = OperadorConexion;

const POCAS_OPCIONES = 6;
const FILAS_VISIBLES = 7;
type Combiner = "and" | "or";

export type ConnectionConditionPickerProps = {
  source: GraphNode;
  target: GraphNode;
  /** Punto de la ventana donde se soltó la flecha: el panel abre a su lado. */
  screenX: number;
  screenY: number;
  /** Catálogo del origen si es select_one/multiple. */
  sourceCatalog?: CatalogContext;
  /** `relevant` que el destino ya tenía: activa el paso de combinar (Y / O). */
  existingExpression?: string;
  /** Editar la rama de este origen: la condición nueva la reemplaza y no hay paso de combinar (E2). */
  editar?: boolean;
  /** Lectura en español del motor (la misma del detalle): ACTUAL y NUEVA nunca se muestran crudas. */
  leer: (expresion: string) => string;
  /** Área del mapa en la ventana: el panel no sale de ella al abrir ni al arrastrarlo. */
  area?: () => DOMRect | null;
  onConfirm: (expression: string, combiner?: Combiner) => void;
  onCancel: () => void;
};

/** Origen del bloque contenedor de `fixed` para los hijos de `padre` (la ventana, salvo un ancestro con transform). */
function origenFijo(padre: HTMLElement): { x: number; y: number } {
  const sondeo = document.createElement("div");
  sondeo.setAttribute("aria-hidden", "true");
  sondeo.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;margin:0;padding:0;border:0;visibility:hidden;pointer-events:none";
  padre.appendChild(sondeo);
  const r = sondeo.getBoundingClientRect();
  sondeo.remove();
  return { x: r.left, y: r.top };
}

export function ConnectionConditionPicker({
  source,
  target,
  screenX,
  screenY,
  sourceCatalog,
  existingExpression,
  editar,
  leer,
  area,
  onConfirm,
  onCancel,
}: ConnectionConditionPickerProps) {
  const areaRef = useRef(area);
  areaRef.current = area;
  const ref = useRef<HTMLDivElement | null>(null);
  const tituloId = useId();
  const listaId = useId();
  const [op, setOp] = useState<Operator>(() => operadorInicial(claseDeOrigen(source.baseType), !!sourceCatalog));
  const [value, setValue] = useState("");
  /** Con "incluye…" y "no incluye…" se marcan varias: "marca esta o esta o esta" (Gonzalo, 2026-12-03). */
  const [values, setValues] = useState<string[]>([]);
  const [value2, setValue2] = useState("");
  const clase = claseDeOrigen(source.baseType);
  const operadores = operadoresDe(clase);
  const [query, setQuery] = useState("");
  const [activo, setActivo] = useState(0);
  const [step, setStep] = useState<1 | 2>(1);
  const [combiner, setCombiner] = useState<Combiner>("or");
  /** Posición en la ventana. null hasta medir el panel (el primer layout lo ubica antes de pintarse). */
  const [caja, setCaja] = useState<Caja | null>(null);
  const cajaRef = useRef<Caja | null>(null);
  const origen = useRef({ x: 0, y: 0 });
  cajaRef.current = caja;
  const cancelar = useRef(onCancel);
  cancelar.current = onCancel;
  const hasExisting = !editar && !!existingExpression && existingExpression.trim() !== "";
  const needsValue = pideValor(op);
  const varias = aceptaVarias(op, clase) && !!sourceCatalog;
  const canConfirm = (!needsValue || (varias ? values.length > 0 : value.trim() !== "")) && (!pideSegundoValor(op) || value2.trim() !== "");

  const filteredItems = useMemo(() => {
    if (!sourceCatalog) return [];
    const q = paraBuscar(query);
    if (!q) return sourceCatalog.items;
    return sourceCatalog.items.filter(
      (it) => paraBuscar(it.label).includes(q) || paraBuscar(it.name).includes(q),
    );
  }, [sourceCatalog, query]);
  // Con pocas opciones (Sí/No) no hace falta buscador, y la lista mide lo que sus filas: el panel queda bajo y no tapa
  // la barra del editor (recorrido del capítulo 01, 2026-12-09).
  const conBuscador = (sourceCatalog?.itemCount ?? 0) > POCAS_OPCIONES;
  const elegido = sourceCatalog?.items.find((it) => it.name === value) ?? null;
  const elegidos = varias ? (sourceCatalog?.items ?? []).filter((it) => values.includes(it.name)) : elegido ? [elegido] : [];
  const marcada = (name: string) => (varias ? values.includes(name) : value === name);

  const destino = useMemo<HTMLElement>(
    () => document.querySelector<HTMLElement>(".pulso-xlsform-frame") ?? document.body,
    [],
  );

  // Ubica el panel antes de pintarlo y lo vuelve a encajar cuando cambia de alto (otro operador, paso 2) o la ventana.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medidas = () => ({ ancho: el.offsetWidth, alto: el.offsetHeight, ...limitesDe(areaRef.current?.() ?? null) });
    origen.current = origenFijo(destino);
    setCaja(posicionInicialCondicion({ x: screenX, y: screenY, ...medidas() }));
    const reencajar = () => {
      const actual = cajaRef.current;
      if (actual) setCaja(encajarCondicion({ ...actual, ...medidas() }));
    };
    const observador = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(reencajar);
    observador?.observe(el);
    window.addEventListener("resize", reencajar);
    return () => {
      observador?.disconnect();
      window.removeEventListener("resize", reencajar);
    };
  }, [screenX, screenY, destino]);

  // Esc cierra (y no llega al lienzo), clic afuera cierra y el foco vuelve a donde estaba al abrir.
  useEffect(() => {
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      cancelar.current();
    };
    const onPointer = (e: PointerEvent) => {
      if (!(e.target instanceof Node && ref.current?.contains(e.target))) cancelar.current();
    };
    document.addEventListener("keydown", onKey, true);
    const t = window.setTimeout(() => document.addEventListener("pointerdown", onPointer, true), 0);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer, true);
      // Se abrió soltando una flecha con el mouse: no había foco que devolver y vuelve al lienzo.
      const vuelta = previo && previo.isConnected && previo !== document.body ? previo : document.querySelector<SVGSVGElement>(".pulso-graph-svg");
      vuelta?.focus({ preventScroll: true });
    };
  }, []);

  // El foco entra al panel cuando ya está ubicado (antes es invisible y no lo acepta).
  const ubicado = caja !== null;
  useEffect(() => {
    if (ubicado) ref.current?.querySelector<HTMLInputElement>("input[type=radio]:checked")?.focus({ preventScroll: true });
  }, [ubicado]);

  // Arrastre por la cabecera: el panel sigue al puntero sin salir de la ventana.
  const arrastre = useRef<{ dx: number; dy: number } | null>(null);
  const empezarArrastre = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target instanceof Element && e.target.closest("button"))) return;
    const actual = cajaRef.current;
    if (!actual) return;
    arrastre.current = { dx: e.clientX - actual.left, dy: e.clientY - actual.top };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const moverArrastre = (e: ReactPointerEvent<HTMLElement>) => {
    const a = arrastre.current;
    const el = ref.current;
    if (!a || !el) return;
    setCaja(encajarCondicion({
      left: e.clientX - a.dx,
      top: e.clientY - a.dy,
      ancho: el.offsetWidth,
      alto: el.offsetHeight,
      ...limitesDe(areaRef.current?.() ?? null),
    }));
  };
  const soltarArrastre = (e: ReactPointerEvent<HTMLElement>) => {
    arrastre.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const buildExpression = (): string => expresionDeCondicion(source.name, clase, op, varias ? values : value, value2);

  const handleConfirm = () => {
    if (!canConfirm) return;
    if (hasExisting && step === 1) {
      setStep(2);
      return;
    }
    onConfirm(buildExpression(), hasExisting ? combiner : undefined);
  };

  // Flechas y Enter: en el buscador o, sin buscador (pocas opciones), en la lista misma.
  const teclaLista = (e: { key: string; preventDefault: () => void }) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActivo((i) => Math.min(i + 1, filteredItems.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActivo((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" || (e.key === " " && !conBuscador)) {
      e.preventDefault();
      const it = filteredItems[activo];
      if (it && (varias || it.name !== value)) elegir(it.name);
      else if (canConfirm) handleConfirm();
    }
  };

  const elegir = (name: string) => {
    if (varias) setValues((vs) => (vs.includes(name) ? vs.filter((v) => v !== name) : [...vs, name]));
    else setValue(name);
    const i = filteredItems.findIndex((it) => it.name === name);
    if (i >= 0) setActivo(i);
  };

  // La opción activa (teclado) se mantiene a la vista dentro de su lista, sin mover el panel.
  useEffect(() => {
    const lista = ref.current?.querySelector<HTMLElement>(".xfc-opciones");
    const fila = lista?.querySelector<HTMLElement>(`[data-i="${activo}"]`);
    if (!lista || !fila) return;
    if (fila.offsetTop < lista.scrollTop) lista.scrollTop = fila.offsetTop;
    else if (fila.offsetTop + fila.offsetHeight > lista.scrollTop + lista.clientHeight) {
      lista.scrollTop = fila.offsetTop + fila.offsetHeight - lista.clientHeight;
    }
  }, [activo]);

  const vw = typeof window === "undefined" ? 1440 : window.innerWidth;
  // El tope de alto sale del área del mapa, no de la ventana: el panel se encaja dentro de ella.
  const limites = typeof window === "undefined" ? { vh: 1000, y0: 0 } : limitesDe(areaRef.current?.() ?? null);

  return createPortal(
    <div
      ref={ref}
      className={caja ? "xfc-panel is-vis" : "xfc-panel"}
      role="dialog"
      aria-labelledby={tituloId}
      style={{
        width: anchoCondicion(vw),
        maxHeight: altoMaximoCondicion(limites.vh, limites.y0),
        left: (caja?.left ?? 0) - origen.current.x,
        top: (caja?.top ?? 0) - origen.current.y,
      }}
    >
      <header
        className="xfc-cab"
        onPointerDown={empezarArrastre}
        onPointerMove={moverArrastre}
        onPointerUp={soltarArrastre}
        onPointerCancel={soltarArrastre}
        title="Arrastra para mover"
      >
        <GripVertical size={14} className="xfc-cab__asa" aria-hidden="true" />
        <div className="xfc-cab__txt">
          <span id={tituloId} className="xfc-cab__tit">Condición para mostrarse</span>
          <span className="xfc-cab__par">
            <Rotulo nodo={source} />
            <span aria-hidden="true">→</span>
            <Rotulo nodo={target} />
          </span>
        </div>
        <button type="button" className="xfc-cab__x" onClick={onCancel} aria-label="Cancelar">
          <X size={14} />
        </button>
      </header>

      <div className="xfc-cuerpo">
        {step === 1 ? (
          <>
            <fieldset className="xfc-ops">
              <legend className="xfc-pregunta">
                ¿Cuándo aparece "{corto(target)}"?
              </legend>
              {operadores.map(({ op: valor, texto }) => (
                <label key={valor} className={op === valor ? "xfc-op is-on" : "xfc-op"}>
                  {/* Sin el círculo del radio: la fila elegida se tiñe y lleva su ✓, como las opciones de abajo. */}
                  <input type="radio" className="xfc-oculto" name={`${tituloId}-op`} checked={op === valor} onChange={() => setOp(valor)} />
                  <span>
                    Cuando "{corto(source)}" {texto}
                  </span>
                  {op === valor ? <Check size={13} className="xfc-op__ok" aria-hidden="true" /> : null}
                </label>
              ))}
            </fieldset>

            {needsValue && sourceCatalog ? (
              <div className="xfc-valor">
                {conBuscador ? (
                <label className="xfc-buscar">
                  <Search size={13} aria-hidden="true" />
                  <input
                    autoFocus
                    type="text"
                    placeholder={`Busca entre ${sourceCatalog.itemCount} opciones`}
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setActivo(0);
                    }}
                    onKeyDown={teclaLista}
                    spellCheck={false}
                    role="combobox"
                    aria-label="Buscar opción"
                    aria-expanded="true"
                    aria-controls={listaId}
                    aria-activedescendant={filteredItems[activo] ? `${listaId}-${activo}` : undefined}
                  />
                </label>
                ) : null}
                <ul id={listaId} className="xfc-opciones" style={{ "--xfc-filas": Math.min(sourceCatalog.itemCount, FILAS_VISIBLES) } as CSSProperties} role="listbox" tabIndex={conBuscador ? undefined : 0} onKeyDown={conBuscador ? undefined : teclaLista}
                  aria-activedescendant={!conBuscador && filteredItems[activo] ? `${listaId}-${activo}` : undefined} aria-multiselectable={varias || undefined} aria-label={`Opciones de ${sourceCatalog.listName}`}>
                  {filteredItems.length === 0 ? (
                    <li className="xfc-opciones__vacio">Sin coincidencias</li>
                  ) : (
                    filteredItems.map((it, i) => (
                      <li
                        key={it.rowIndex}
                        id={`${listaId}-${i}`}
                        data-i={i}
                        role="option"
                        aria-selected={marcada(it.name)}
                        className={[
                          "xfc-opcion",
                          marcada(it.name) ? "is-on" : "",
                          i === activo ? "is-activa" : "",
                        ].filter(Boolean).join(" ")}
                        onPointerDown={(e) => e.preventDefault()}
                        onClick={() => elegir(it.name)}
                      >
                        <span className="xfc-opcion__txt">{it.label || it.name}</span>
                        <code>{it.name}</code>
                        {marcada(it.name) ? <Check size={13} aria-hidden="true" /> : null}
                      </li>
                    ))
                  )}
                </ul>
                <p className="xfc-elegido" aria-live="polite">
                  {elegidos.length ? (
                    <>
                      {elegidos.length > 1 ? (op === "includes" || op === "equals" ? "Con cualquiera de estas: " : "Con ninguna de estas: ") : "Elegiste "}
                      {elegidos.map((it, k) => (
                        <span key={it.name}>
                          {k ? (k === elegidos.length - 1 ? (op === "includes" || op === "equals" ? " o " : " ni ") : ", ") : null}
                          <strong>{it.label || it.name}</strong>
                        </span>
                      ))}
                    </>
                  ) : varias ? (
                    "Se pueden marcar varias opciones"
                  ) : (
                    "Elige una opción de la lista"
                  )}
                </p>
              </div>
            ) : null}

            {needsValue && !sourceCatalog ? (
              <div className="xfc-valor">
                <input
                  autoFocus
                  type="text"
                  className="xfc-texto"
                  aria-label={pideSegundoValor(op) ? "Desde" : "Valor"}
                  placeholder={pideSegundoValor(op) ? "Desde" : "ej. 70"}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && canConfirm) handleConfirm();
                  }}
                  spellCheck={false}
                />
                {pideSegundoValor(op) ? (
                  <input
                    type="text"
                    className="xfc-texto"
                    aria-label="Hasta"
                    placeholder="Hasta"
                    value={value2}
                    onChange={(e) => setValue2(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && canConfirm) handleConfirm();
                    }}
                    spellCheck={false}
                  />
                ) : null}
              </div>
            ) : null}
          </>
        ) : (
          <>
            <p className="xfc-pregunta">
              "{corto(target)}" ya depende de otra condición. ¿Cómo se combinan?
            </p>
            <div className="xfc-lectura">
              <span>Actual</span>
              <p>{leer(existingExpression ?? "")}</p>
            </div>
            <div className="xfc-lectura">
              <span>Nueva</span>
              <p>{leer(buildExpression())}</p>
            </div>
            <fieldset className="xfc-ops">
              <legend className="xfc-oculto">Cómo combinar</legend>
              <label className={combiner === "and" ? "xfc-op is-on" : "xfc-op"}>
                <RadioDeTarjeta name={`${tituloId}-comb`} checked={combiner === "and"} onChange={() => setCombiner("and")} />
                <span><strong>Y</strong>, deben cumplirse las dos</span>
                {combiner === "and" ? <Check size={13} className="xfc-op__ok" aria-hidden="true" /> : null}
              </label>
              <label className={combiner === "or" ? "xfc-op is-on" : "xfc-op"}>
                <RadioDeTarjeta name={`${tituloId}-comb`} checked={combiner === "or"} onChange={() => setCombiner("or")} />
                <span><strong>O</strong>, basta con una</span>
                {combiner === "or" ? <Check size={13} className="xfc-op__ok" aria-hidden="true" /> : null}
              </label>
            </fieldset>
          </>
        )}
      </div>

      <footer className="xfc-pie">
        {step === 2 ? (
          <button type="button" onClick={() => setStep(1)}>Atrás</button>
        ) : (
          <button type="button" onClick={onCancel}>Cancelar</button>
        )}
        <button type="button" className="pulso-primary" onClick={handleConfirm} disabled={!canConfirm}>
          <Check size={13} aria-hidden="true" />
          {step === 2 ? "Combinar" : hasExisting ? "Siguiente" : editar ? "Guardar condición" : "Crear conexión"}
        </button>
      </footer>
    </div>,
    destino,
  );
}

/** Rótulo corto de un nodo: su etiqueta en prosa, recortada. */
function corto(nodo: GraphNode): string {
  return compactTitle(nodeDisplayName(nodo), 36);
}

/** La etiqueta corta y, si es distinta, el código chico al lado. */
function Rotulo({ nodo }: { nodo: GraphNode }) {
  const texto = corto(nodo);
  return (
    <span className="xfc-rot" title={nodeDisplayName(nodo)}>
      <span className="xfc-rot__txt">{texto}</span>
      {texto !== nodo.name ? <code>{nodo.name}</code> : null}
    </span>
  );
}

/** Límites donde vive el panel: el área del mapa si se conoce, si no la ventana. */
function limitesDe(r: DOMRect | null): { vw: number; vh: number; x0: number; y0: number } {
  if (!r || r.width <= 0 || r.height <= 0) return { vw: window.innerWidth, vh: window.innerHeight, x0: 0, y0: 0 };
  // D4 (capacitación 2026-12-03): a 1280x720 el área del mapa mide unos 450 px y la opción elegida y la lectura
  // quedaban bajo el pliegue. Hacia arriba el panel puede subir hasta el borde del editor (su barra), que es parte
  // del mismo marco; abajo y a los lados sigue el área del mapa.
  const techo = document.querySelector<HTMLElement>(".pulso-xlsform-frame")?.getBoundingClientRect().top ?? r.top;
  return { vw: Math.min(r.right, window.innerWidth), vh: Math.min(r.bottom, window.innerHeight), x0: Math.max(0, r.left), y0: Math.max(0, Math.min(r.top, techo)) };
}
