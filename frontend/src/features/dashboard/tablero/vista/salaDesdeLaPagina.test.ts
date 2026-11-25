/** Del tablero a la sala: qué escena encuadra un bloque de la página (prototipo del foco, `presentarDesde`). */
import { describe, expect, it } from "vitest";
import { escenasDelRecorrido } from "../escenas/entradas";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { bloqueDeLaClave, bloqueParaLaSala, escenaDelBloque } from "./salaDesdeLaPagina";

const t = tableroDePrueba();
const r = t.recorridos[0];
const escenas = escenasDelRecorrido(t, r);

describe("la escena de un bloque de la página", () => {
  it("elige una escena sin clase que lo muestra, mejor una que no sea la vista general", () => {
    const conBloque = escenas.filter((e) => e.clase === null && e.encuadre.bloques.length > 0);
    expect(conBloque.length).toBeGreaterThan(0);
    const b = conBloque[0].encuadre.bloques[0].bloque;
    const e = escenaDelBloque(t, b);
    expect(e).not.toBeNull();
    const escena = escenas[e?.indice ?? -1];
    expect(escena.clase).toBeNull();
    expect(escena.encuadre.bloques.some((x) => x.bloque === b)).toBe(true);
    const finas = escenas.filter((x) => x.clase === null && x.composicion !== "pagina" && x.encuadre.bloques.some((y) => y.bloque === b));
    if (finas.length) expect(escena.composicion).not.toBe("pagina");
  });

  it("con la última vista entre las que lo muestran, vuelve a esa", () => {
    const porBloque = new Map<string, number[]>();
    escenas.forEach((e, i) => {
      if (e.clase !== null || e.composicion === "pagina") return;
      for (const x of e.encuadre.bloques) porBloque.set(x.bloque, [...(porBloque.get(x.bloque) ?? []), i]);
    });
    const repetido = [...porBloque.entries()].find(([, l]) => l.length > 1);
    if (!repetido) return;
    const [b, lugares] = repetido;
    const segunda = lugares[1];
    expect(escenaDelBloque(t, b, { recorrido: r.id, indice: segunda })).toEqual({ recorrido: r.id, indice: segunda });
    expect(escenaDelBloque(t, b, { recorrido: "otro", indice: segunda })?.indice).toBe(lugares[0]);
  });

  it("un bloque que ninguna escena muestra no se lleva a la sala", () => {
    expect(escenaDelBloque(t, "no-existe")).toBeNull();
    const sinEscena = t.paginas.flatMap((p) => p.bloques).find((b) => escenaDelBloque(t, b.id) === null);
    if (sinEscena) expect(bloqueParaLaSala(t, sinEscena)).toBe(false);
  });

  it("la clave de una entrada da su bloque", () => {
    expect(bloqueDeLaClave("u~b_confianza")).toBe("b_confianza");
    expect(bloqueDeLaClave("a~b_lab")).toBe("b_lab");
  });
});
