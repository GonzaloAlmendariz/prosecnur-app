import { paraBuscar } from "../../lib/busqueda";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "../../vendor/lucide-react";
import { VariableInstrumento } from "../../api/client";
import { tipoDeVariable } from "./cruces/crucesModelo";

// Dropdown interactivo para seleccionar UNA variable del instrumento.
// No es un input de texto con datalist: es un botón que abre un panel
// con búsqueda interna + lista filtrable. Cada opción muestra el
// `name` en monospace + la etiqueta humana + el tipo. Cerrable con
// click-fuera + tecla Escape.
//
// X3 H6 (QA de la oleada 2): la lista vivía dentro del cuerpo del panel, que la
// cortaba por el fondo, y medía lo mismo que el disparador (262 px en una
// columna lateral). Ahora sale por portal al documento con posición fija: abre
// hacia abajo si cabe y, si no, hacia arriba; el alto de la lista se limita al
// espacio visible y el ancho no baja de 320 px. Dentro de un overlay del kit
// (Sideover, Dialog) se queda en línea, porque la trampa de foco del overlay no
// dejaría escribir en un buscador montado fuera de él.

const MARGEN_VIEWPORT = 10;
const SEPARACION = 4;
const ALTO_BUSCADOR = 40;
const ALTO_LISTA_MAX = 260;
const ALTO_LISTA_MIN = 120;
const ANCHO_MIN = 320;

export type UbicacionDesplegable = {
  abajo: boolean;
  /** Borde superior (abre abajo) o distancia al fondo del viewport (abre arriba), en px. */
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  /** Alto máximo de la lista de opciones (sin el buscador). */
  altoLista: number;
};

/** Dónde va la lista respecto del disparador `a` en un viewport de `vw` x `vh`. Pura. */
export function ubicarDesplegable(
  a: { top: number; bottom: number; left: number; right: number; width: number },
  vw: number,
  vh: number,
): UbicacionDesplegable {
  const width = Math.min(Math.max(a.width, ANCHO_MIN), vw - 2 * MARGEN_VIEWPORT);
  let left = a.left + width > vw - MARGEN_VIEWPORT ? a.right - width : a.left;
  left = Math.min(Math.max(left, MARGEN_VIEWPORT), vw - MARGEN_VIEWPORT - width);
  const abajoLibre = vh - a.bottom - SEPARACION - MARGEN_VIEWPORT;
  const arribaLibre = a.top - SEPARACION - MARGEN_VIEWPORT;
  const necesita = ALTO_BUSCADOR + ALTO_LISTA_MIN;
  const abajo = abajoLibre >= necesita || abajoLibre >= arribaLibre;
  const libre = abajo ? abajoLibre : arribaLibre;
  const altoLista = Math.max(Math.min(ALTO_LISTA_MAX, libre - ALTO_BUSCADOR), Math.min(ALTO_LISTA_MIN, Math.max(libre - ALTO_BUSCADOR, 0)));
  return abajo
    ? { abajo, top: Math.round(a.bottom + SEPARACION), left: Math.round(left), width: Math.round(width), altoLista: Math.round(altoLista) }
    : { abajo, bottom: Math.round(vh - a.top + SEPARACION), left: Math.round(left), width: Math.round(width), altoLista: Math.round(altoLista) };
}

type VariableSelectProps = {
  variables: VariableInstrumento[];
  value: string;
  onChange: (name: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  // Filtra la lista antes de mostrarla (p.ej. solo tipos `select_one`).
  filter?: (v: VariableInstrumento) => boolean;
  // Falso cuando las opciones no son variables con nombre propio (filas del
  // comparativo): se muestra sólo la etiqueta.
  mostrarNombre?: boolean;
};

export function VariableSelect({
  variables, value, onChange, placeholder = "Seleccionar variable",
  allowClear = false, filter, mostrarNombre = true,
}: VariableSelectProps) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);
  const [q, setQ] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  // Fuera de un overlay del kit la lista va por portal (ver cabecera); null = en línea.
  const [ubicacion, setUbicacion] = useState<UbicacionDesplegable | null>(null);
  const [enOverlay, setEnOverlay] = useState(false);

  const reubicar = useCallback(() => {
    const disparador = triggerRef.current;
    if (!disparador) return;
    setUbicacion(ubicarDesplegable(disparador.getBoundingClientRect(), window.innerWidth, window.innerHeight));
  }, []);

  useLayoutEffect(() => {
    if (!open) { setUbicacion(null); return; }
    const dentro = !!rootRef.current?.closest(".pulso-overlay");
    setEnOverlay(dentro);
    if (dentro) return;
    reubicar();
    window.addEventListener("resize", reubicar);
    window.addEventListener("scroll", reubicar, true);
    return () => {
      window.removeEventListener("resize", reubicar);
      window.removeEventListener("scroll", reubicar, true);
    };
  }, [open, reubicar]);

  useEffect(() => {
    if (!open) return;
    function onDocDown(e: MouseEvent) {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || popRef.current?.contains(t)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener("mousedown", onDocDown);
    document.addEventListener("keydown", onKey);
    // Focus al search input al abrir.
    setTimeout(() => searchRef.current?.focus(), 10);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const filtradas = useMemo(() => {
    let base = filter ? variables.filter(filter) : variables;
    const query = paraBuscar(q);
    if (!query) return base;
    return base.filter(
      (v) => (mostrarNombre && paraBuscar(v.name).includes(query)) || paraBuscar(v.label).includes(query),
    );
  }, [variables, filter, q, mostrarNombre]);

  const selectedVar = useMemo(
    () => variables.find((v) => v.name === value),
    [variables, value],
  );

  const conLimpiar = Boolean(allowClear && selectedVar);

  return (
    <div ref={rootRef} style={{ position: "relative", minWidth: 0, width: "100%" }}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        aria-expanded={open}
        aria-haspopup="listbox"
        style={{
          width: "100%",
          display: "inline-flex", alignItems: "center", gap: 8,
          padding: "7px 10px", textAlign: "left",
          background: "var(--pulso-surface)",
          border: `1px solid ${open ? "var(--pulso-primary)" : hover ? "var(--pulso-text-soft)" : "var(--pulso-border)"}`,
          borderRadius: "var(--pulso-radius)",
          fontSize: "var(--pulso-type-body-size)",
          cursor: "pointer",
          transition: "border-color var(--motion-dur-fast) var(--motion-ease-out)",
        }}
      >
        {selectedVar ? (
          <>
            {mostrarNombre && (
              <code style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace", fontWeight: 700, color: "var(--pulso-primary)" }}>
                {selectedVar.name}
              </code>
            )}
            <span style={{ flex: 1, minWidth: 0, color: mostrarNombre ? "var(--pulso-text-soft)" : "var(--pulso-text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "var(--pulso-type-body-size)" }}>
              {selectedVar.label}
            </span>
          </>
        ) : (
          <span style={{ flex: 1, minWidth: 0, color: "var(--pulso-text-soft)", fontStyle: "italic", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {placeholder}
          </span>
        )}
        {/* Reserva el sitio del botón de limpiar, que se pinta encima como hermano. */}
        {conLimpiar && <span aria-hidden="true" style={{ flex: "none", width: 20 }} />}
        <ChevronDown size={14} style={{ opacity: 0.6, transform: open ? "rotate(180deg)" : undefined, transition: "transform var(--motion-dur-fast) var(--motion-ease-out)" }} />
      </button>
      {/* Hermano del selector, no hijo: un botón dentro de otro es HTML inválido y el
          lector de pantalla los aplana en uno (checklist-botones-contenedor, caso 4).
          Queda sobre la caja del selector, a la izquierda de la flecha. */}
      {conLimpiar && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="pulso-icon"
          aria-label="Limpiar selección"
          style={{ position: "absolute", top: "50%", right: 32, transform: "translateY(-50%)", zIndex: 1, minWidth: 20, minHeight: 20 }}
        >
          <X size={12} />
        </button>
      )}

      {open && (enOverlay || ubicacion) && conPortal(enOverlay ? null : document.body, (
        <div
          ref={popRef}
          role="listbox"
          className="analitica-vselect-pop"
          data-abre={ubicacion ? (ubicacion.abajo ? "abajo" : "arriba") : undefined}
          style={{
            ...posicionDeLaLista(ubicacion),
            background: "var(--pulso-surface)",
            border: "1px solid var(--pulso-border)",
            borderRadius: 12,
            boxShadow: "var(--pulso-shadow-popover)",
            overflow: "hidden",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", borderBottom: "1px solid var(--pulso-border)" }}>
            <Search size={13} color="var(--pulso-text-soft)" />
            <input
              ref={searchRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={mostrarNombre ? "Buscar por nombre o etiqueta" : "Buscar por etiqueta"}
              aria-label={mostrarNombre ? "Buscar por nombre o etiqueta" : "Buscar por etiqueta"}
              style={{ flex: 1, border: "none", outline: "none", fontSize: "var(--pulso-type-body-size)", background: "transparent" }}
            />
            {q && (
              <button type="button" onClick={() => setQ("")} className="pulso-icon" aria-label="Limpiar búsqueda">
                <X size={11} />
              </button>
            )}
          </div>
          <div
            style={{
              maxHeight: ubicacion ? ubicacion.altoLista : ALTO_LISTA_MAX, overflowY: "auto",
              scrollbarWidth: "thin", scrollbarColor: "var(--pulso-border) transparent",
              padding: 4,
            }}
          >
            {filtradas.length === 0 ? (
              <div style={{ padding: "10px 12px", fontSize: "var(--pulso-type-body-size)", color: "var(--pulso-text-soft)", textAlign: "center" }}>
                Sin resultados.
              </div>
            ) : (
              filtradas.map((v) => {
                const isSelected = v.name === value;
                return (
                  <button
                    key={v.name}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    title={mostrarNombre && v.label ? `${v.name}: ${v.label}` : v.label || v.name}
                    onClick={() => { onChange(v.name); setOpen(false); }}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "14px 1fr auto",
                      alignItems: "center",
                      gap: 8,
                      width: "100%", textAlign: "left",
                      padding: "5px 8px",
                      border: "none",
                      background: isSelected ? "var(--pulso-primary-soft)" : "transparent",
                      borderRadius: 4,
                      cursor: "pointer",
                      fontSize: "var(--pulso-type-body-size)",
                    }}
                    onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = "var(--pulso-surface-2)"; }}
                    onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = "transparent"; }}
                  >
                    <span>{isSelected && <Check size={12} color="var(--pulso-primary)" />}</span>
                    <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                      {mostrarNombre && (
                        <code style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace", fontWeight: 700, color: isSelected ? "var(--pulso-primary)" : "var(--pulso-text)" }}>
                          {v.name}
                        </code>
                      )}
                      <span style={{ color: mostrarNombre ? "var(--pulso-text-soft)" : "var(--pulso-text)", fontSize: mostrarNombre ? 11 : 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {v.label || <em>(sin etiqueta)</em>}
                      </span>
                    </div>
                    {/* El tipo en castellano, sin versalitas (H4, segunda pasada); otro tipo va con su identificador. */}
                    <span style={{ fontSize: "var(--pulso-type-micro-size)", color: "var(--pulso-text-soft)", whiteSpace: "nowrap" }}>
                      {tipoDeVariable(v.tipo) ?? v.tipo}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function conPortal(destino: HTMLElement | null, nodo: JSX.Element): JSX.Element {
  return destino ? createPortal(nodo, destino) : nodo;
}

/** En línea (dentro de un overlay) cuelga del disparador; por portal, posición fija sobre todo lo demás. */
function posicionDeLaLista(u: UbicacionDesplegable | null): CSSProperties {
  if (!u) return { position: "absolute", left: 0, right: 0, top: "calc(100% + 4px)", zIndex: 20 };
  return {
    position: "fixed",
    left: u.left,
    width: u.width,
    ...(u.abajo ? { top: u.top } : { bottom: u.bottom }),
    zIndex: "var(--pulso-z-flyout)",
  };
}
