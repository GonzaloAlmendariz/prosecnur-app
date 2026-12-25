// Una palabra por concepto en Material de campo (ADR 0167). Cada variante de la izquierda estuvo en pantalla junto al
// término que la reemplaza, y quien entraba pocas veces no sabía si eran dos cosas. Se busca en todo el módulo, sobre el
// texto que se pinta; los comentarios y los identificadores quedan fuera.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { textoVisibleDe } from "../../lib/qa/textoVisible";

const RAIZ = path.dirname(fileURLToPath(import.meta.url));

const EN_LUGAR_DE: readonly [RegExp, string][] = [
  [/\brecetas?\b/i, "ficha o diseño de la ficha"],
  [/\bhuellas?\b/i, "versión"],
  [/\bdueño del dato\b/i, "fuente del dato"],
  [/\bplan congelado\b/i, "lista de aulas"],
  [/\bcadena de entrega\b/i, "recorrido de la lista"],
  [/\b(reservas? (encadenadas?|detrás)|en banco|banco de reserva|plan B)\b/i, "reemplazos y adicionales"],
  [/\bal azar\b/i, "selección o asignación aleatoria"],
  [/\b(lo toma de material|lo consulta sin copiarlo|módulo de origen)\b/i, "la entrega: Automática, Con el botón Entregar"],
  [/\b(dónde va|de dónde salen?|lo que lee monitoreo|lo genera)\b/i, "un sustantivo: destino, fuente, lectura"],
];

function archivos(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) return archivos(ruta);
    return /\.tsx?$/.test(e.name) && !/\.(test|fixture)\./.test(e.name) ? [ruta] : [];
  });
}

const hallazgosEn = (fuente: string) => [...new Set(textoVisibleDe(fuente))]
  .flatMap((t) => EN_LUGAR_DE.filter(([re]) => re.test(t)).map(([, usar]) => `"${t}": usar ${usar}`));

describe("vocabulario de Material de campo", () => {
  it("no usa las variantes retiradas", () => {
    const todos = archivos(RAIZ);
    expect(todos.length).toBeGreaterThan(100);
    expect(todos.flatMap((f) => hallazgosEn(fs.readFileSync(f, "utf8")).map((h) => `${path.relative(RAIZ, f)}: ${h}`))).toEqual([]);
  });

  it("un error se muestra con mensajeDeError, sin el código del motor", () => {
    const crudos = /(\w+) instanceof Error(?: && \1\.message)?\s*\?\s*\1\.message/;
    expect(archivos(RAIZ).filter((f) => crudos.test(fs.readFileSync(f, "utf8"))).map((f) => path.relative(RAIZ, f))).toEqual([]);
    expect(crudos.test('setError(e instanceof Error ? e.message : "No se pudo leer.")')).toBe(true);
  });

  it("una opción se enciende con PulsoSwitch; la casilla queda solo para elegir filas de una tabla", () => {
    const deOpcion = /type="checkbox"|<Casilla\b/;
    expect(archivos(RAIZ).filter((f) => deOpcion.test(fs.readFileSync(f, "utf8"))).map((f) => path.relative(RAIZ, f))).toEqual([]);
    expect(deOpcion.test('<input type="checkbox" checked />')).toBe(true);
    expect(deOpcion.test("<CasillaDeSeleccion seleccion={s} />")).toBe(false);
  });

  it("reconoce una variante cuando vuelve", () => {
    expect(hallazgosEn('<Panel title="Huella del plan" />')).toHaveLength(1);
    expect(hallazgosEn("<b>Quitar de esta receta</b>")).toHaveLength(1);
  });
});
