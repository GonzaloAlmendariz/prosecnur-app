// Qué dibuja cada miniatura de la tira (pura; la pinta `ContenidoMiniatura.tsx`). Tests en vistaMiniatura.test.ts.

import type { EntradaMiniatura } from "./loteMiniaturas";

export type VistaMiniatura = "imagen" | "actualizando" | "esqueleto" | "composicion" | "sin_datos" | "retirado" | "error" | "ficha";

/** Qué se dibuja: decide entre la entrada del lote y la imagen que dejó la vista previa de la lámina activa. */
export function vistaDeMiniatura(entrada: EntradaMiniatura | undefined, imagenPreview: string | undefined): { vista: VistaMiniatura; src: string | null } {
  if (!entrada) return imagenPreview ? { vista: "imagen", src: imagenPreview } : { vista: "ficha", src: null };
  // ADR 0137: la ranura de un tipo retirado sale en blanco a propósito; se dice eso, no «Sin datos».
  if (entrada.retirado && (entrada.estado === "ok" || entrada.estado === "sin_datos" || entrada.estado === "sin_imagen")) {
    return { vista: "retirado", src: entrada.estado === "sin_imagen" ? null : entrada.src };
  }
  switch (entrada.estado) {
    case "ok": return entrada.src ? { vista: "imagen", src: entrada.src } : { vista: "composicion", src: null };
    case "sin_datos": return { vista: "sin_datos", src: entrada.src };
    case "sin_imagen": return { vista: "composicion", src: null };
    case "error": return { vista: "error", src: null };
    case "pendiente": {
      const previa = entrada.anterior ?? imagenPreview ?? null;
      return previa ? { vista: "actualizando", src: previa } : { vista: "esqueleto", src: null };
    }
  }
}

/** Sufijo del nombre accesible: el estado se oye, no sólo se ve. */
export function rotuloEstado(vista: VistaMiniatura): string {
  switch (vista) {
    case "actualizando": return ", actualizando miniatura";
    case "esqueleto": return ", dibujando miniatura";
    case "sin_datos": return ", sin datos";
    case "retirado": return ", tipo de gráfico retirado";
    case "error": return ", no se pudo dibujar la miniatura";
    default: return "";
  }
}

export type DibujoMiniatura = "imagen" | "imagen_actualizando" | "composicion" | "esqueleto" | "sin_datos" | "retirado" | "error" | "ficha";

/**
 * Qué pinta la caja (segunda pasada, hallazgo 6): la lámina real en cuanto el lote la dibujó; mientras no, el dibujo de
 * su composición (tipo de lámina y glifo de cada gráfico) como respaldo, no 52 cajas iguales. Sin lámina en el plan,
 * el esqueleto o la ficha de tipo.
 */
export function dibujoDeMiniatura(vista: VistaMiniatura, src: string | null, haySlide: boolean): DibujoMiniatura {
  switch (vista) {
    case "retirado":
    case "sin_datos":
    case "error":
      return vista;
    case "imagen":
      return src ? "imagen" : haySlide ? "composicion" : "ficha";
    case "actualizando":
      return src ? "imagen_actualizando" : haySlide ? "composicion" : "esqueleto";
    case "esqueleto":
      return haySlide ? "composicion" : "esqueleto";
    case "composicion":
    case "ficha":
      return haySlide ? "composicion" : "ficha";
  }
}
