import { describe, expect, it } from "vitest";

import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { avisoDeBorrarBloques, efectoDeBorrarBloques } from "./escenasSinBloques";
import { tableroParaR } from "./escenas";
import { borrarBloques } from "./operaciones";
import { validarEscena } from "./validarEscena";
import type { Escena, Tablero } from "./tipos";

const t0 = tableroDePrueba();
const escenas = (t: Tablero): Escena[] => tableroParaR(t).recorridos[0].pasos;
const de = (t: Tablero, id: string) => escenas(t).find((e) => e.id === id);

describe("borrar un bloque del tablero que una escena usa", () => {
  // b_informacion lo muestran: e_dos_lado, e_tres_principal, e_cuatro_rejilla, e_cuatro_principal y el lado b de e_comparacion_bloques.
  const t = borrarBloques(t0, "p_panorama", ["b_informacion"]);

  it("sale del encuadre de cada escena y la escena se recompone a la composición de partida de lo que queda", () => {
    expect(de(t, "e_dos_lado")).toMatchObject({ composicion: "uno-texto", encuadre: { bloques: [{ bloque: "b_sexo" }] } });
    expect(de(t, "e_tres_principal")?.composicion).toBe("dos-lado");
    expect(de(t, "e_tres_principal")?.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_sexo", "b_confianza"]);
    expect(de(t, "e_cuatro_rejilla")?.composicion).toBe("tres-principal");
    expect(de(t, "e_cuatro_principal")?.composicion).toBe("tres-principal");
    // La comparación pierde su lado b: queda el bloque del lado a, sin lados ni filtro por lado, y lo anclado al lado b se va.
    const c = de(t, "e_comparacion_bloques");
    expect(c?.composicion).toBe("uno-texto");
    expect(c?.encuadre.bloques).toEqual([expect.objectContaining({ bloque: "b_sexo", lado: null, filtro: [] })]);
    expect(c?.elementos.some((el) => (el.tipo === "cifra" || el.tipo === "anotacion") && el.bloque === "b_informacion")).toBe(false);
    // La cita de e_tres_principal sigue: no apunta a ningún bloque.
    expect(de(t, "e_tres_principal")?.elementos.map((el) => el.tipo)).toEqual(["cita"]);
  });

  it("ninguna escena se borra si le quedan bloques, y todas siguen siendo válidas para el motor", () => {
    expect(escenas(t).length).toBe(escenas(t0).length);
    for (const e of escenas(t)) expect(validarEscena(e, t, t.recorridos[0]), e.id).toBeNull();
  });

  it("solo se borra la escena que queda sin bloques", () => {
    // b_cifras está sola en e_uno_ancho: esa escena se borra; en las demás se recompone.
    const sin = borrarBloques(t0, "p_panorama", ["b_cifras"]);
    expect(de(sin, "e_uno_ancho")).toBeUndefined();
    expect(de(sin, "e_tres_fila")?.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_sexo", "b_mapa"]);
    expect(escenas(sin).length).toBe(escenas(t0).length - 1);
  });

  it("la vista general sigue siendo vista general aunque se quede sin bloques encendidos", () => {
    const sin = borrarBloques(t0, "p_comparaciones", ["b_empleo"]);
    expect(de(sin, "e_pagina")).toMatchObject({ composicion: "pagina", encuadre: { pagina: "p_comparaciones", bloques: [] } });
  });

  it("el aviso dice cuántas escenas lo mostraban, cuántas se recompusieron y cuántas se borraron", () => {
    const e1 = efectoDeBorrarBloques(t0, ["b_informacion"]);
    expect(e1).toEqual({ mostradas: 5, borradas: 0 });
    expect(avisoDeBorrarBloques(e1)).toBe("5 escenas de los recorridos mostraban este bloque y se recompusieron con los gráficos que quedan.");
    const e2 = efectoDeBorrarBloques(t0, ["b_cifras"]);
    expect(e2).toEqual({ mostradas: 3, borradas: 1 });
    expect(avisoDeBorrarBloques(e2)).toBe("3 escenas de los recorridos mostraban este bloque: 2 se recompusieron y 1 se borró porque quedó sin gráficos.");
    expect(avisoDeBorrarBloques({ mostradas: 1, borradas: 1 })).toBe("Una escena de los recorridos mostraba este bloque y se borró porque quedó sin gráficos.");
    expect(avisoDeBorrarBloques(efectoDeBorrarBloques(t0, ["b_legitimidad"]))).toBeNull();
  });
});
