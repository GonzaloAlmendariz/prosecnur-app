// Contrato del alto de la paleta en las pestañas de reglas (H3, 2026-12-03). El DOM de prueba no calcula layout: la
// medida real la hace el runner (paleta igual al visible del dueño de scroll a 1024x600, 1366x768 y 1440x1000, sticky
// pegado y la última ficha alcanzable con el scroll de la lista). Este test fija las reglas de las que sale esa medida,
// para que no vuelvan las dos causas: la tarjeta como contenedor de scroll y una paleta que impone su alto a la fila
// y empuja el mensaje y la expresión fuera de la pantalla.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const sinComentarios = (fuente: string): string => fuente.replace(/\/\*[\s\S]*?\*\//g, "");
const css = sinComentarios(readFileSync(join(__dirname, "..", "editorPiezas.css"), "utf8"));
const regla = (selector: RegExp): string => css.match(new RegExp(`${selector.source}\\s*\\{([^}]*)\\}`))?.[1] ?? "";

describe("alto de la paleta del armador en la pestaña", () => {
  test("la tarjeta que contiene el armador recorta con clip, que no crea contenedor de scroll y deja funcionar el sticky", () => {
    expect(regla(/\.xfk-card:has\([^{]*\.armador-piezas\)/)).toMatch(/overflow:\s*clip/);
  });

  test("el detalle de la pestaña es contenedor de tamaño y la paleta toma su alto visible", () => {
    expect(regla(/\.xfp-reglas__detalle:has\([^{]*\.armador-piezas\)/)).toMatch(/container-type:\s*size/);
    expect(regla(/\.editor-piezas \.armador-piezas/)).toMatch(/--armador-paleta-alto:\s*100cqh/);
  });

  test("la paleta sigue el alto del lienzo, con piso de 520 px y tope en el visible del detalle", () => {
    // Si la paleta aporta su alto a la fila (sin contain: size o sin estirarse), a 1440x1000 la fila mide 750 px aunque
    // el lienzo sea corto, y el mensaje y la expresión quedan fuera de la pantalla (medido el 2026-12-04).
    const paleta = regla(/\.editor-piezas \.armador-piezas > \.paleta/);
    expect(paleta).toMatch(/contain:\s*size/);
    expect(paleta).toMatch(/align-self:\s*stretch/);
    expect(paleta).toMatch(/min-height:\s*min\(520px,\s*100cqh\)/);
    expect(paleta).not.toMatch(/align-self:\s*start/);
  });
});
