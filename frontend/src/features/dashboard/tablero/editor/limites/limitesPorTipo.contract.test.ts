/**
 * Contrato de límites por tipo (auditoría del editor, T12): el editor no deja pasar ningún tipo de la tabla de
 * capacidad (`modelo/capacidadDeTipos.ts`). Recorre todos los tipos y falla si el tirador deja un bloque por debajo de
 * su mínimo sin pasar a su alternativa, si la frase no es la de la tabla, o si la galería ofrece un tipo con más
 * opciones, preguntas o grupos de los que dibuja.
 */
import { describe, expect, it } from "vitest";

import { CAPACIDAD, DIMENSIONES, tamanoMinimo } from "../../modelo/capacidadDeTipos";
import { ASAS } from "../../modelo/operaciones";
import { TIPOS_BLOQUE } from "../../modelo/tipos";
import { causaPorCantidad } from "../galeria/limitesDelTipo";
import { textoDeAlternativa, tiradorConLimites } from "./limitesDelTirador";

describe("límites por tipo en el editor", () => {
  it.each(TIPOS_BLOQUE.map((t) => [t]))("%s: el tirador no lo deja por debajo de su mínimo sin decirlo", (tipo) => {
    const m = tamanoMinimo(tipo);
    const c = CAPACIDAD[tipo];
    // Un bloque holgado, en el medio de la página, achicado de más por cada asa.
    const ancho = Math.min(12, m.ancho + 3);
    const alto = m.alto + 4;
    for (const asa of ASAS) {
      const dc = asa.includes("e") ? -12 : asa.includes("w") ? 12 : 0;
      const df = asa.includes("s") ? -20 : asa.includes("n") ? 20 : 0;
      const r = tiradorConLimites({ tipo, posicion: { col: 12 - ancho, fila: 20, ancho, alto } }, asa, dc, df);
      const queda = { ancho: asa.includes("e") ? ancho + r.dc : asa.includes("w") ? ancho - r.dc : ancho, alto: asa.includes("s") ? alto + r.df : asa.includes("n") ? alto - r.df : alto };
      if (r.alternativa) {
        expect(r.alternativa, `${tipo} ${asa}`).toBe(c.siNoCabe);
        expect(r.pista).toBe(textoDeAlternativa(r.alternativa));
        const suyo = tamanoMinimo(r.alternativa);
        expect(queda.ancho, `${tipo} ${asa}`).toBeGreaterThanOrEqual(suyo.ancho);
        expect(queda.alto, `${tipo} ${asa}`).toBeGreaterThanOrEqual(suyo.alto);
      } else {
        expect(queda.ancho, `${tipo} ${asa}`).toBeGreaterThanOrEqual(m.ancho);
        expect(queda.alto, `${tipo} ${asa}`).toBeGreaterThanOrEqual(m.alto);
        expect(r.pista, `${tipo} ${asa}`).toBe(c.causaDeTamano);
      }
    }
  });

  it.each(TIPOS_BLOQUE.map((t) => [t]))("%s: la galería no lo ofrece con más de lo que dibuja", (tipo) => {
    for (const d of DIMENSIONES) {
      const tope = CAPACIDAD[tipo].topes[d];
      if (!tope) continue;
      if (tope.maximo !== undefined) {
        expect(causaPorCantidad(tipo, { [d]: tope.maximo + 1 }), `${tipo} ${d}`).toBe(tope.causa);
        expect(causaPorCantidad(tipo, { [d]: tope.maximo })).toBeNull();
      }
      if (tope.minimo !== undefined) expect(causaPorCantidad(tipo, { [d]: tope.minimo - 1 }), `${tipo} ${d}`).toBe(tope.causa);
    }
  });
});
