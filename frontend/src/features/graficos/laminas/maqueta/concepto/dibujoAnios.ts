// "Resultado por medición": un panel por público con una columna por medición, repartidos en filas como en la lámina.

import type { DibujoAnios } from "../../../../../api/graficosMaqueta";
import { LETRA_MINIMA, plural, TINTA, type Caja, type Trazador } from "./piezas";

/** Ancho mínimo de una columna con su cifra y su año. */
const COLUMNA_MIN = 32;
const PANEL_ALTO_MIN = 104;

/** Paneles por fila y filas: las menos posibles, con todos los años a la vista. */
export function repartirPaneles(n: number, mediciones: number, w: number, h: number): { cols: number; filas: number; caben: number } {
  const cols = Math.max(1, Math.min(n, Math.floor((w + 24) / (mediciones * COLUMNA_MIN + 24))));
  const tope = Math.max(1, Math.floor(h / PANEL_ALTO_MIN)), filas = Math.min(tope, Math.ceil(n / cols));
  return { cols: filas * cols >= n ? Math.ceil(n / filas) : cols, filas, caben: Math.min(n, filas * cols) };
}

export function dibujarAnios(t: Trazador, d: DibujoAnios, c: Caja): void {
  const m = Math.max(1, d.mediciones.length), r0 = repartirPaneles(d.paneles.length, m, c.w, c.h);
  const resto = d.paneles.length - r0.caben, alto = c.h - (resto ? 19 : 0), sep = 24;
  const pw = (c.w - sep * (r0.cols - 1)) / r0.cols, ph = (alto - 12 * (r0.filas - 1)) / r0.filas, paso = Math.min(76, pw / m), ancho = paso * 0.84;
  const conCasos = d.paneles.some((p) => p.casos) && ph >= 130;
  d.paneles.slice(0, r0.caben).forEach((p, i) => {
    const x = c.x + (i % r0.cols) * (pw + sep), y = c.y + Math.floor(i / r0.cols) * (ph + 12), cab = conCasos ? 40 : 22;
    t.texto(x, y + 14, p.rotulo, 14, { peso: 700, max: pw });
    if (conCasos) t.texto(x, y + 31, p.casos, LETRA_MINIMA, { color: TINTA.suave, max: pw });
    t.marco(x, y + cab, pw, 1.4, TINTA.texto);
    const piso = y + ph - 19, util = Math.max(8, piso - y - cab - 22);
    t.marco(x, piso, pw, 1, TINTA.linea);
    d.mediciones.forEach((med, j) => {
      const xc = x + paso * (j + 0.5), v = p.v[j] ?? null, actual = p.actual[j] === true;
      if (v !== null) {
        const h = Math.max(1, util * Math.min(1, Math.max(0, v)));
        t.datos("y", xc, piso, i, [{ x: xc - ancho / 2, y: piso - h, w: ancho, h, color: actual ? d.color : d.colorAnterior }]);
        t.texto(xc, piso - h - 5, p.cifras[j] ?? "", paso >= 44 ? 15 : LETRA_MINIMA, { ancla: "middle", peso: actual ? 700 : 400, cifra: true });
      } else if (p.cifras[j]) {
        // Si una palabra no cabe en el ancho de la columna, el texto va en vertical y se lee entero.
        const s = p.cifras[j], corta = s.split(" ").every((q) => t.ancho(q, LETRA_MINIMA) <= paso + 2);
        if (corta || t.ancho(s, LETRA_MINIMA) > util + 16) t.bloque(xc, piso - 24, s, paso + 2, 46, LETRA_MINIMA, { ancla: "middle", color: TINTA.suave });
        else t.piezas.push({ tipo: "texto", x: xc + 4, y: piso - 6, texto: s, z: LETRA_MINIMA, color: TINTA.suave, peso: 400, ancla: "start", giro: true });
      }
      t.texto(xc, piso + 15, med, LETRA_MINIMA, { ancla: "middle", peso: actual ? 700 : 400, max: paso + 2 });
    });
  });
  if (resto) t.texto(c.x, c.y + c.h - 4, plural(resto, "panel", "paneles"), LETRA_MINIMA, { color: TINTA.suave });
}
