// Celdas del Editor XLSForm. Desde E10 (2026-10-20) ninguna celda escribe en el workbook por tecla: el borrador vive en
// SheetsView (lo comparte con la barra de fórmula) y se confirma al salir de la celda o con Enter; Esc lo descarta.
// Escribir por tecla clonaba el workbook y repintaba la página entera: 650 ms por tecla en ACNUR.

import { memo } from "react";
import type { ClipboardEvent, CSSProperties, KeyboardEvent } from "react";
import { paletteForType, paletteSoftForType } from "../helpers/paletteForType";
import { iconForType } from "../helpers/icons";
import { aplicarInicioFin } from "./cursorTeclas";
import { direccionPorTecla, leerRangoPegado, type Direccion } from "./tecladoHoja";

export type CeldaHojaProps = {
  fila: number;
  columna: string;
  /** Lo que muestra la celda: el borrador si lo hay, si no el valor guardado. */
  valor: string;
  /** Valor guardado: decide input o textarea sin remontar mientras se escribe. */
  guardado: string;
  esExpresion: boolean;
  onEditar: (fila: number, columna: string, valor: string) => void;
  onConfirmar: () => void;
  onDescartar: () => void;
  /** Un rango copiado de una hoja de cálculo, pegado desde esta celda. */
  onPegarRango?: (fila: number, columna: string, rango: string[][]) => void;
};

const TITULO_NAME = "El cambio de nombre se aplica al salir de la celda o con Enter; Esc lo descarta.";

/** La celda vecina en la tabla, o null si no hay (borde de la hoja o fila fuera de la ventana). */
function celdaVecina(el: HTMLElement, dir: Direccion): HTMLInputElement | HTMLTextAreaElement | null {
  if (dir === "izquierda" || dir === "derecha") {
    const fila = Array.from(el.closest("tr")?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-columna]") ?? []);
    return fila[fila.indexOf(el as HTMLInputElement) + (dir === "derecha" ? 1 : -1)] ?? null;
  }
  const fila = Number(el.dataset.fila) + (dir === "abajo" ? 1 : -1);
  const columna = CSS.escape(el.dataset.columna ?? "");
  return el.closest("tbody")?.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-fila="${fila}"][data-columna="${columna}"]`) ?? null;
}

function teclas(e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>, pendiente: boolean, props: CeldaHojaProps) {
  if (aplicarInicioFin(e)) return;
  const el = e.currentTarget;
  const dir = direccionPorTecla(e, { texto: el.value, desde: el.selectionStart ?? 0, hasta: el.selectionEnd ?? 0, multilinea: el.tagName === "TEXTAREA" });
  const vecina = dir ? celdaVecina(el, dir) : null;
  if (dir && vecina) {
    // Salir de la celda confirma el borrador (onBlur). Al llegar de lado el cursor queda en el borde por el que se
    // entra, para seguir avanzando con la misma flecha; al llegar por Enter, Tab o en vertical se selecciona todo.
    e.preventDefault();
    vecina.focus();
    if (e.key === "ArrowRight") vecina.setSelectionRange(vecina.value.length, vecina.value.length);
    else if (e.key === "ArrowLeft") vecina.setSelectionRange(0, 0);
    else vecina.select();
    return;
  }
  if (e.key === "Enter" && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    props.onConfirmar();
  } else if (e.key === "Escape" && pendiente) {
    e.preventDefault();
    e.stopPropagation();
    props.onDescartar();
  }
}

export const CeldaHoja = memo(function CeldaHoja(props: CeldaHojaProps) {
  const { fila, columna, valor, guardado, esExpresion, onEditar, onConfirmar } = props;
  const pendiente = valor !== guardado;
  const clase = `pulso-xfs-cell${esExpresion ? " is-expression" : ""}${pendiente ? " is-pending" : ""}`;
  const comunes = {
    value: valor,
    onBlur: onConfirmar,
    spellCheck: !esExpresion,
    "aria-label": `${columna}, fila ${fila + 1}`,
    "data-columna": columna,
    "data-fila": fila,
    onPaste: (e: ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (!props.onPegarRango) return;
      const rango = leerRangoPegado(e.clipboardData.getData("text/plain"));
      if (!rango) return;
      e.preventDefault();
      props.onPegarRango(fila, columna, rango);
    },
    title: columna === "name" ? TITULO_NAME : undefined,
  };

  if (columna === "type") {
    const baseType = valor.trim().split(/\s+/)[0] ?? "";
    const Icon = iconForType(baseType);
    const chipStyle = {
      "--xfs-type-color": paletteForType(baseType),
      "--xfs-type-bg": paletteSoftForType(baseType),
    } as CSSProperties;
    return (
      <span className="pulso-xfs-type-chip" style={chipStyle}>
        <Icon size={12} aria-hidden />
        <input
          type="text"
          className={`pulso-xfs-cell is-expression${pendiente ? " is-pending" : ""}`}
          {...comunes}
          spellCheck={false}
          onChange={(e) => onEditar(fila, columna, e.target.value)}
          onKeyDown={(e) => teclas(e, pendiente, props)}
        />
      </span>
    );
  }

  // Textarea si lo guardado es largo o trae saltos; en reposo muestra hasta 3 líneas y se abre al editar (CSS).
  if (guardado.includes("\n") || guardado.length > 40) {
    return (
      <textarea
        className={`${clase} is-multiline`}
        {...comunes}
        ref={(el) => marcarRecorte(el)}
        rows={1}
        onChange={(e) => onEditar(fila, columna, e.target.value)}
        onKeyDown={(e) => teclas(e, pendiente, props)}
      />
    );
  }
  return (
    <input
      type="text"
      className={clase}
      {...comunes}
      onChange={(e) => onEditar(fila, columna, e.target.value)}
      onKeyDown={(e) => teclas(e, pendiente, props)}
    />
  );
});

/** En reposo la celda muestra tres líneas: si el texto sigue, se marca (degradado inferior en CSS) y el texto completo
 *  queda en el title. Se mide en cada render de la celda (memo: solo cuando cambia su valor o su borrador). Las celdas
 *  de un mismo render se miden juntas en una microtarea: primero se leen todas las alturas y después se escribe, para
 *  que el navegador calcule el layout una vez y no una por celda. */
const porMedir = new Set<HTMLTextAreaElement>();

function marcarRecorte(el: HTMLTextAreaElement | null) {
  if (!el) return;
  if (porMedir.size === 0) queueMicrotask(medirRecortes);
  porMedir.add(el);
}

function medirRecortes() {
  const celdas = [...porMedir].filter((el) => el.isConnected && el !== document.activeElement);
  porMedir.clear();
  const recortadas = celdas.map((el) => el.scrollHeight > el.clientHeight + 1);
  celdas.forEach((el, i) => {
    if (recortadas[i]) {
      el.dataset.recortada = "";
      el.title = el.value;
    } else {
      delete el.dataset.recortada;
      el.removeAttribute("title");
    }
  });
}
