// =============================================================================
// inspector/MarkdownField.tsx — editor de texto con formato (estilo Word)
// =============================================================================
// Para el usuario, este editor se comporta como Word: si pone una palabra
// en negrita, se ve negrita. Nunca ve markdown crudo (`**negrita**`). El
// markdown vive bajo el capó: se serializa al guardar para que el
// archivo XLSForm exportado lo entienda KoBo / Enketo / Collect.
//
// Implementación: contenteditable con toolbar (B / I / S / link). Los
// botones aplican `document.execCommand` sobre la selección activa del
// contenteditable, igual que un editor rich-text clásico. El parser
// markdown ↔ HTML vive en `helpers/markdown.ts`.
// =============================================================================

import { useEffect, useRef, useState } from "react";
import { Bold, Italic, Strikethrough, Link as LinkIcon, Type, Palette } from "lucide-react";
import { sanitizeColor } from "../helpers/markdown";
import { firmaDeCitas, htmlConCitas, htmlDePildora, PATRON_CITA, type CitaDisponible, type ContextoCitas } from "../helpers/citasTexto";
import { CitarRespuesta } from "./CitarRespuesta";

/** Paleta de colores que Enketo/KoBo renderiza en labels. El último
 *  ("inherit") quita el color. */
/** Espacio de ancho cero que va detrás de una cita insertada (ver insertarCita). */
const ANCHO_CERO = "​";

const MD_COLOR_SWATCHES: Array<{ value: string; label: string }> = [
  { value: "#e11d48", label: "Rojo" },
  { value: "#ea580c", label: "Naranja" },
  { value: "#15803d", label: "Verde" },
  { value: "#2563eb", label: "Azul" },
  { value: "#7c3aed", label: "Morado" },
  { value: "inherit", label: "Sin color" },
];

export type MarkdownFieldProps = {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  /** Ignorado — se mantiene la prop por compatibilidad con call sites. */
  rows?: number;
  /** Si true, la toolbar muestra menos botones (omite tachado). */
  compact?: boolean;
  /** Id del editable (lo entrega `InspectorField`). */
  id?: string;
  /** Rótulo visible que nombra al editable; sin él, el nombre es el placeholder. */
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  /** Con él, la barra lleva "Citar una respuesta" y cada `${nombre}` se ve como píldora (helpers/citasTexto.ts). */
  citas?: ContextoCitas;
};

export function MarkdownField({
  value,
  onChange,
  placeholder,
  compact = false,
  id,
  ariaLabelledBy,
  ariaDescribedBy,
  citas,
}: MarkdownFieldProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  // Último valor pintado en el DOM — usado para evitar repintar mientras
  // el usuario tipea (lo que destruye el cursor).
  const lastPaintedRef = useRef<string>(value);
  const [colorOpen, setColorOpen] = useState(false);
  const resolver = citas?.resolver;
  // Cada píldora lleva detrás el espacio de ancho cero, para que se pueda escribir después de una cita al final.
  const pintar = (md: string) =>
    resolver ? htmlConCitas(md, resolver).replace(/(<span class="pulso-md-cita"[^>]*>[^<]*<\/span>)/g, `$1${ANCHO_CERO}`) : htmlConCitas(md);
  // Dónde estaba el cursor al pulsar "Citar una respuesta": el buscador de la lista se lleva el foco.
  const cursorGuardado = useRef<Range | null>(null);

  // Pintar el contenido inicial al montar.
  useEffect(() => {
    if (!editorRef.current) return;
    editorRef.current.innerHTML = pintar(value);
    lastPaintedRef.current = value;
    // Solo en mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincronizar cuando `value` cambia desde fuera (undo/redo, edición de
  // otra fila que comparte choice). NO repintar si el contenido del DOM
  // ya equivale al nuevo valor — eso pisaría el cursor del usuario.
  useEffect(() => {
    if (!editorRef.current) return;
    if (lastPaintedRef.current === value) return;
    const currentMarkdown = htmlToMarkdown(editorRef.current.innerHTML);
    if (normalizeMd(currentMarkdown) === normalizeMd(value)) return;
    editorRef.current.innerHTML = pintar(value);
    lastPaintedRef.current = value;
  }, [value]);

  // Una pregunta citada cambió de texto o dejó de existir, o se escribió `${x}` a mano: se repinta aunque el texto
  // guardado sea el mismo. Solo si las píldoras a la vista no son las que tocan, y nunca con el cursor en el campo ni
  // con la lista de citas abierta: el repintado reemplaza los nodos y el cursor guardado caería al inicio.
  const firma = firmaDeCitas(value, resolver);
  useEffect(() => {
    const el = editorRef.current;
    if (!el || !resolver || document.activeElement === el || cursorGuardado.current) return;
    if (firmaDelDom(el) === firma) return;
    el.innerHTML = pintar(value);
    lastPaintedRef.current = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma]);

  const guardarCursor = () => {
    const el = editorRef.current;
    const sel = window.getSelection();
    const rango = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
    cursorGuardado.current = el && rango && el.contains(rango.commonAncestorContainer) ? rango.cloneRange() : null;
  };

  /** Pone la cita donde estaba el cursor (al final, si no estaba en el campo) y la guarda como `${nombre}`. */
  const insertarCita = (c: CitaDisponible) => {
    const el = editorRef.current;
    if (!el || !resolver) return;
    el.focus();
    const sel = window.getSelection();
    let rango = cursorGuardado.current;
    if (!rango || !el.contains(rango.commonAncestorContainer)) {
      rango = document.createRange();
      rango.selectNodeContents(el);
      rango.collapse(false);
    }
    sel?.removeAllRanges();
    sel?.addRange(rango);
    cursorGuardado.current = null;
    // insertHTML entra en el historial del editor: Cmd+Z la deshace como cualquier otra escritura. El espacio de ancho
    // cero de después le da al cursor un sitio donde escribir: pegado a una pieza no editable, Chrome no acepta texto.
    // No se guarda: htmlToMarkdown lo quita.
    document.execCommand("insertHTML", false, `${htmlDePildora(resolver(c.name))}${ANCHO_CERO}`);
    requestAnimationFrame(flush);
  };

  const flush = () => {
    if (!editorRef.current) return;
    const next = htmlToMarkdown(editorRef.current.innerHTML);
    lastPaintedRef.current = next;
    if (next !== value) onChange(next);
  };

  /** Aplica un comando del execCommand sin perder el foco del editor.
   *  El handler debe usarse en `onMouseDown` (no `onClick`) y prevenir
   *  default — así no roba el foco al contenteditable. */
  const exec = (command: string, val?: string) => {
    document.execCommand(command, false, val);
    // Disparar flush diferido — execCommand muta el DOM síncronamente
    // pero el navegador puede ajustar selección después.
    requestAnimationFrame(flush);
  };

  const insertLink = () => {
    const url = window.prompt("URL del enlace:", "https://");
    if (!url) return;
    // execCommand("createLink") usa la selección actual; si no hay,
    // inserta el href como texto. Esto está bien para el caso simple.
    exec("createLink", url);
  };

  /** Aplica color a la selección. "inherit" quita el color (removeFormat
   *  no borra otros estilos como negrita porque ejecutamos foreColor a
   *  color heredado). Usa styleWithCSS para que el navegador emita
   *  <span style="color"> en lugar de <font>. */
  const applyColor = (color: string) => {
    document.execCommand("styleWithCSS", false, "true");
    if (color === "inherit") {
      // Reaplica el color del contenedor → efectivamente lo quita.
      document.execCommand("foreColor", false, "inherit");
    } else {
      document.execCommand("foreColor", false, sanitizeColor(color));
    }
    setColorOpen(false);
    requestAnimationFrame(flush);
  };

  /** Convierte el bloque actual en encabezado (`#### …`). Si ya lo es,
   *  formatBlock lo mantiene; volver a texto normal se hace re-aplicando
   *  párrafo — para simplicidad, este botón solo promueve a encabezado. */
  const applyHeading = () => exec("formatBlock", "h4");

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
      e.preventDefault();
      exec("bold");
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "i") {
      e.preventDefault();
      exec("italic");
    }
  };

  const onPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData("text/plain");
    document.execCommand("insertText", false, text);
  };

  return (
    <div className="pulso-md-field">
      <div className="pulso-md-toolbar">
        <div className="pulso-md-toolbar-actions">
          <ToolbarButton
            onPress={() => exec("bold")}
            title="Negrita (Cmd+B)"
            ariaLabel="Negrita"
          >
            <Bold size={13} strokeWidth={2.5} />
          </ToolbarButton>
          <ToolbarButton
            onPress={() => exec("italic")}
            title="Itálica (Cmd+I)"
            ariaLabel="Itálica"
          >
            <Italic size={13} />
          </ToolbarButton>
          {!compact && (
            <ToolbarButton
              onPress={() => exec("strikeThrough")}
              title="Tachado"
              ariaLabel="Tachado"
            >
              <Strikethrough size={13} />
            </ToolbarButton>
          )}
          {!compact && (
            <ToolbarButton
              onPress={applyHeading}
              title="Encabezado (se ve grande en KoBo)"
              ariaLabel="Encabezado"
            >
              <Type size={13} />
            </ToolbarButton>
          )}
          <div className="pulso-md-color">
            <ToolbarButton
              onPress={() => setColorOpen((v) => !v)}
              title="Color de texto"
              ariaLabel="Color de texto"
              abrePopover
              abierto={colorOpen}
            >
              <Palette size={13} />
            </ToolbarButton>
            {colorOpen && (
              <div className="pulso-md-color-pop" role="menu" aria-label="Colores">
                {MD_COLOR_SWATCHES.map((sw) => (
                  <button
                    key={sw.value}
                    type="button"
                    className="pulso-md-color-swatch"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applyColor(sw.value);
                    }}
                    title={sw.label}
                    aria-label={sw.label}
                    data-clear={sw.value === "inherit" ? "true" : undefined}
                    style={sw.value === "inherit" ? undefined : { background: sw.value }}
                  />
                ))}
              </div>
            )}
          </div>
          {citas ? (
            <CitarRespuesta
              citas={citas.disponibles}
              onAbrir={guardarCursor}
              onElegir={insertarCita}
              onCerrar={() => {
                cursorGuardado.current = null;
              }}
            />
          ) : null}
          <ToolbarButton
            onPress={insertLink}
            title="Insertar enlace"
            ariaLabel="Insertar enlace"
          >
            <LinkIcon size={13} />
          </ToolbarButton>
        </div>
      </div>

      <div
        ref={editorRef}
        id={id}
        className="pulso-md-editor"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={ariaLabelledBy ? undefined : placeholder}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        data-placeholder={placeholder || ""}
        data-empty={!value || value.length === 0 ? "true" : "false"}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onBlur={flush}
      />
    </div>
  );
}


// Fuera del componente (2026-12-09): declarado dentro de MarkdownField era un tipo nuevo en cada render, y al
// guardar el texto con Tab el botón que tomaba el foco (el primero de la barra del campo siguiente) se desmontaba y el
// foco caía al cuerpo de la página: la ayuda tecleada después se perdía (Sesión 1, ejercicio 3). Fuera del orden de
// Tab: actúan con el ratón y desde el teclado están Cmd+B y Cmd+I, así que Tab pasa del texto al campo siguiente.
// Botones del toolbar usan onMouseDown + preventDefault para conservar
// la selección del contenteditable. Si usaran onClick, el blur ya
// habría colapsado la selección al momento de ejecutar el comando.
function ToolbarButton({
  onPress,
  title,
  ariaLabel,
  abrePopover,
  abierto,
  children,
}: {
  onPress: () => void;
  title: string;
  ariaLabel: string;
  /** Declara que el botón despliega una superficie, no que ejecuta un comando. */
  abrePopover?: boolean;
  abierto?: boolean;
  children: React.ReactNode;
}) {
  return (
  <button
    type="button"
    className="pulso-md-toolbar-btn"
    onMouseDown={(e) => {
      e.preventDefault();
      onPress();
    }}
    title={title}
    aria-label={ariaLabel}
    aria-haspopup={abrePopover ? "menu" : undefined}
    aria-expanded={abrePopover ? Boolean(abierto) : undefined}
    tabIndex={-1}
  >
    {children}
  </button>
  );
}

// -----------------------------------------------------------------------------
// htmlToMarkdown — serializa el HTML del contenteditable a markdown.
// Idéntico al de RichInline pero exportado localmente para no acoplar
// los dos componentes innecesariamente.
// -----------------------------------------------------------------------------

/** Lo mismo que `firmaDeCitas`, leído de lo que el editor muestra: una píldora por cita y, si alguien escribió
 *  `${x}` a mano, una marca que no calza con ninguna píldora y obliga a repintar. */
export function firmaDelDom(el: HTMLElement): string {
  const vistos = new Set<string>();
  const partes: string[] = [];
  const anotar = (name: string, parte: string) => {
    if (vistos.has(name)) return;
    vistos.add(name);
    partes.push(`${name}=${parte}`);
  };
  const recorrer = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) {
      for (const m of (n.textContent ?? "").matchAll(PATRON_CITA)) anotar(m[1]!, "escrita-a-mano");
      return;
    }
    if (n.nodeType !== Node.ELEMENT_NODE) return;
    const e = n as HTMLElement;
    const name = e.getAttribute("data-cita");
    if (name) {
      const estado = e.getAttribute("data-estado") ?? "";
      anotar(name, `${estado}:${estado === "no-existe" ? name : e.textContent ?? ""}`);
      return;
    }
    n.childNodes.forEach(recorrer);
  };
  recorrer(el);
  return partes.join("|");
}

function normalizeMd(s: string): string {
  return s.replace(/ /g, " ").trim();
}

export function htmlToMarkdown(html: string): string {
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  // El <div>/<br> final que deja el contenteditable no es un salto que el analista escribió: sin este recorte cada
  // enunciado salía al XLSForm con "\n" al final (capacitación del 2026-12-04).
  return serializeNode(tmp).replace(/ /g, " ").replace(new RegExp(ANCHO_CERO, "g"), "").replace(/\n+$/, "");
}

function serializeNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent || "";
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const el = node as HTMLElement;
  // Una píldora de cita vuelve a ser `${nombre}`, diga lo que diga su texto.
  const cita = el.getAttribute("data-cita");
  if (cita) return `\${${cita}}`;
  const tag = el.tagName.toLowerCase();
  const inner = Array.from(el.childNodes).map(serializeNode).join("");

  switch (tag) {
    case "strong":
    case "b":
      return inner ? `**${inner}**` : "";
    case "em":
    case "i":
      return inner ? `*${inner}*` : "";
    case "s":
    case "strike":
    case "del":
      return inner ? `~~${inner}~~` : "";
    case "a": {
      const href = el.getAttribute("href") || "";
      return inner && href ? `[${inner}](${href})` : inner;
    }
    // Encabezado: `formatBlock <h4>` produce <h1>..<h6>; el re-pintado
    // usa <span class="pulso-md-h4">. Ambos serializan a `#### …`.
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h5":
    case "h6":
      return inner ? `#### ${inner}\n` : "";
    case "span": {
      if (el.classList.contains("pulso-md-h4")) return inner ? `#### ${inner}` : "";
      const color = colorFromStyle(el.style.color);
      const coloreado = color && inner ? `<span style="color:${color}">${inner}</span>` : inner;
      // `bold` con styleWithCSS (o un instrumento importado) llega como `font-weight`, no como <strong>.
      const negrita = /^(bold|[6-9]00)$/.test(el.style.fontWeight);
      return negrita && inner ? `**${coloreado}**` : coloreado;
    }
    // `foreColor` sin styleWithCSS produce <font color="…">; lo tratamos
    // como color span para que el label exportado lo lleve como HTML.
    case "font": {
      const color = colorFromStyle(el.getAttribute("color") || el.style.color);
      return color && inner ? `<span style="color:${color}">${inner}</span>` : inner;
    }
    case "br":
      return "\n";
    case "p":
    case "div":
      return inner.endsWith("\n") ? inner : `${inner}\n`;
    default:
      return inner;
  }
}

/** Normaliza un color del DOM (rgb(...) o hex o keyword) a un hex/keyword
 *  saneado. Devuelve "" si no hay color válido. */
function colorFromStyle(raw: string): string {
  const v = (raw || "").trim();
  if (!v) return "";
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(v);
  if (rgb) {
    const hex = [rgb[1], rgb[2], rgb[3]]
      .map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, "0"))
      .join("");
    return sanitizeColor(`#${hex}`);
  }
  const sane = sanitizeColor(v);
  return sane === "inherit" ? "" : sane;
}
