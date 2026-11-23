/**
 * Escribir el titular o el texto de apoyo sobre la propia escena (prototipo aprobado, `escenario.js`, titular
 * editable; captura `armar-edicion`): un campo con la letra del texto, encima de él, que escribe el mismo borrador
 * que el panel. Enter o salir del campo guardan (un paso de deshacer); Escape vuelve al texto guardado. El texto de
 * la escena se esconde mientras tanto para que no se vea doble.
 */

import { useLayoutEffect, useRef, type CSSProperties } from "react";

import { useRecorridosStore, type Borrador } from "../estado/useRecorridosStore";
import type { Rectangulo } from "./medirEscenario";

export type LetraDelTexto = { tamano: number; familia: string; peso: string; interlinea: number; espaciado: string; alineacion: string };

/** La letra de un texto de la escena, ya escalada al marco. */
export function letraDe(el: Element, k: number): LetraDelTexto {
  const s = getComputedStyle(el);
  const tamano = (parseFloat(s.fontSize) || 16) * k;
  const lh = parseFloat(s.lineHeight);
  return { tamano, familia: s.fontFamily, peso: s.fontWeight, interlinea: Number.isFinite(lh) ? lh * k : tamano * 1.2, espaciado: s.letterSpacing, alineacion: s.textAlign };
}

export type EdicionEnSitioProps = {
  paso: string;
  campo: Borrador["campo"];
  valor: string;
  largoMaximo: number;
  rect: Rectangulo;
  letra: LetraDelTexto;
  rotulo: string;
  alGuardar: (texto: string) => void;
  alTerminar: () => void;
};

export function EdicionEnSitio({ paso, campo, valor, largoMaximo, rect, letra, rotulo, alGuardar, alTerminar }: EdicionEnSitioProps) {
  const borrador = useRecorridosStore((s) => (s.borrador && s.borrador.paso === paso && s.borrador.campo === campo ? s.borrador.texto : null));
  const area = useRef<HTMLTextAreaElement | null>(null);
  const texto = borrador ?? valor;
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(rect.h, el.scrollHeight)}px`;
  });
  const escribir = (t: string | null) => useRecorridosStore.getState().escribirBorrador(t === null ? null : { paso, campo, texto: t });
  const terminar = (guardar: boolean) => {
    if (guardar && borrador !== null && borrador !== valor) alGuardar(borrador);
    escribir(null);
    alTerminar();
  };
  const estilo: CSSProperties = {
    left: rect.x - 6,
    top: rect.y - 4,
    width: rect.w + 12,
    fontSize: `${letra.tamano}px`,
    fontFamily: letra.familia,
    fontWeight: letra.peso,
    lineHeight: `${letra.interlinea}px`,
    letterSpacing: letra.espaciado,
    textAlign: letra.alineacion === "center" ? "center" : "left",
  };
  return (
    <textarea
      ref={area}
      className="tablero-arm-en-sitio"
      style={estilo}
      value={texto}
      maxLength={largoMaximo}
      aria-label={rotulo}
      rows={1}
      onChange={(e) => escribir(e.target.value)}
      onBlur={() => terminar(true)}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          terminar(false);
        } else if (e.key === "Enter" && (campo === "titular" || !e.shiftKey)) {
          e.preventDefault();
          terminar(true);
        }
      }}
    />
  );
}
