import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

// "Avance > Resumen" decía "1 283 de 1 200 · meta superada, +83" y "Avance >
// Ritmo", sobre el mismo corte, "975 de 1 200 · brecha meta 225". Y 147 UMP
// completas contra 0. Dos pestañas de la misma sección contestando lo contrario
// sobre si el campo puede cerrarse.
//
// La causa, medida el 16 nov 2026 sobre el corte guardado de ACNURCG: el ritmo
// leía `reports.daily`, que trae la lectura anterior (válidas = sólo
// "validada", observación aparte), y Resumen lee `advance.daily`. Las 20 fechas
// del corte son ISO: no había encuestas sin fecha. Ahora las dos pestañas leen
// `advance.daily`, y las sin fecha se toman de la fila "sin_fecha" del motor,
// nunca de una diferencia.
//
// Y el "0 UMP completas" era un cero fabricado: la serie no trae
// `new_complete_ump`, así que el acumulado se quedaba en 0 mientras el corte
// declaraba 147. Un 0 que sale de un campo ausente no es "ninguna": es "no lo sé".

// 16 nov 2026: el ritmo pasó a `avance/RitmoDiario.tsx` con su modelo puro
// (`avance/ritmoDiarioModelo.ts`, que tiene sus pruebas de comportamiento). Aquí
// queda la guarda de que la reconciliación no se pierde en el camino.
const leer = (relativo: string) => fs
  .readFileSync(path.resolve(__dirname, relativo), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\/\/[^\n]*/g, "");
const montaje = leer("TerritorialAdvanceWorkbench.tsx");
const modelo = leer("avance/ritmoDiarioModelo.ts");
const vista = leer("avance/RitmoDiario.tsx");

describe("el ritmo declara lo que su serie no alcanza", () => {
  it("lee la misma serie que Resumen: advance.daily primero", () => {
    expect(modelo).toContain("reports?.advance?.daily?.length ? reports.advance.daily : reports?.daily ?? []");
  });

  it("los días son sólo los fechados; la fila sin_fecha se cuenta aparte", () => {
    expect(modelo).toContain(".filter((fila) => ES_FECHA.test(String(fila.date ?? \"\")))");
    expect(modelo).toContain('String(fila.date ?? "").trim() === "sin_fecha"');
  });

  it("el aviso sale de la fila sin_fecha, nunca de una diferencia contra el corte", () => {
    expect(modelo).not.toMatch(/delCorte\s*-\s*\(ultimo/);
    expect(vista).toContain("no tienen fecha y quedan fuera de esta serie");
  });

  it("recibe las UMP completas del corte para poder compararse", () => {
    expect(montaje).toContain("umpCompletasDelCorte={umpStack.complete}");
  });

  // W16 (16 nov 2026): sin la serie, la cifra del corte se muestra con su fuente ("147 de 150, según el corte") en
  // vez de "Sin dato" y una explicación. El cero fabricado sigue sin aparecer.
  it("un cero por campo ausente no se muestra: va la cifra del corte con su fuente", () => {
    expect(modelo).toContain("deLaSerie: umpDeLaSerie === 0 && corte.umpCompletasDelCorte > 0 ? null : umpDeLaSerie");
    expect(modelo).toMatch(/return \{ cifra: ump\.delCorte, detalle: [^;]*según el corte/);
    expect(vista).toContain("umpCompletasDelRitmo(modelo.ump)");
    expect(vista).not.toContain("S/D");
  });
});
