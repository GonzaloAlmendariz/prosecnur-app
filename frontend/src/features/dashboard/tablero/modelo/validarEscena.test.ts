import { describe, expect, it } from "vitest";

import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { tableroParaR } from "./escenas";
import { editarEscena, ponerComparar } from "./operacionesDeEscenas";
import type { ElementoDeEscena, Escena } from "./tipos";
import { validarEscena } from "./validarEscena";

const t = tableroDePrueba();
const r = t.recorridos[0];
const escenas = tableroParaR(t).recorridos[0].pasos;
const de = (id: string): Escena => JSON.parse(JSON.stringify(escenas.find((e) => e.id === id))) as Escena;
const causa = (e: Escena) => validarEscena(e, t, r);
const entrada = (bloque: string, lado: "a" | "b" | null = null) => ({ bloque, lado, filtro: [], forma: null, item: null, tramo: null });

describe("validación del editor igual a la del motor (contrato de escenas, 2.1)", () => {
  it("todas las escenas del fixture pasan", () => {
    for (const e of escenas) expect(causa(e), e.id).toBeNull();
  });

  const casos: [string, (e: Escena) => Escena, string, string | null][] = [
    ["número de bloques distinto del de la composición", (e) => ({ ...e, composicion: "tres-fila" }), "e_dos_lado", "composicion"],
    ["más de cuatro fuera de la vista general", (e) => ({ ...e, composicion: "cuatro-rejilla", encuadre: { ...e.encuadre, bloques: [...e.encuadre.bloques, entrada("b_mapa")] } }), "e_cuatro_rejilla", "composicion"],
    ["bloque repetido fuera de una comparación", (e) => ({ ...e, encuadre: { ...e.encuadre, bloques: [entrada("b_sexo"), entrada("b_sexo")] } }), "e_dos_lado", "bloque"],
    ["comparación sin sus dos lados", (e) => ({ ...e, encuadre: { ...e.encuadre, bloques: e.encuadre.bloques.map((x) => ({ ...x, lado: "a" as const })) } }), "e_comparacion_bloques", "lado"],
    ["lado fuera de una comparación", (e) => ({ ...e, encuadre: { ...e.encuadre, bloques: [{ ...entrada("b_sexo"), lado: "a" as const }, entrada("b_informacion")] } }), "e_dos_lado", "lado"],
    ["principal que no está en el encuadre", (e) => ({ ...e, encuadre: { ...e.encuadre, principal: "b_mapa" } }), "e_dos_lado", "principal"],
    ["forma que no corresponde al tipo del bloque", (e) => ({ ...e, encuadre: { ...e.encuadre, bloques: [{ ...entrada("b_confianza"), forma: "burbujas" as const }] } }), "e_uno_texto", "forma"],
    ["ítem fuera de una fila de cifras mostrada como cifra", (e) => ({ ...e, encuadre: { ...e.encuadre, bloques: [{ ...entrada("b_cifras"), item: "i_1" }] } }), "e_uno_ancho", "item"],
    ["tramo fuera de una escala", (e) => ({ ...e, encuadre: { ...e.encuadre, bloques: [{ ...entrada("b_confianza"), tramo: [0, 2] as [number, number] }] } }), "e_uno_texto", "tramo"],
    [
      "elemento anclado a un bloque que no está en el encuadre",
      (e) => ({ ...e, elementos: [{ id: "x9", tipo: "cifra", bloque: "b_mapa", lado: null, codigo: null, item: null, vista: "numero", texto: "", lugar: null } as ElementoDeEscena] }),
      "e_dos_lado",
      "bloque",
    ],
    ["más de doce elementos", (e) => ({ ...e, elementos: Array.from({ length: 13 }, (_, i): ElementoDeEscena => ({ id: `c${i}`, tipo: "cita", texto: "", autor: "", lugar: null })) }), "e_dos_lado", "elementos"],
    ["filtro sobre una pregunta que el tablero no declara", (e) => ({ ...e, estado: { ...e.estado, filtro: [{ variable: "A7_trust", codigo: "1" }] } }), "e_dos_lado", "estado.filtro"],
    ["imagen que no es un logo del tablero", (e) => ({ ...e, elementos: [{ id: "x1", tipo: "imagen", imagen: "otra", alt: "", caja: null }] }), "e_imagen", "imagen"],
    ["escena de clase con bloques", (e) => ({ ...e, encuadre: { ...e.encuadre, pagina: "p_panorama", bloques: [entrada("b_sexo")] } }), "e_texto", "clase"],
    ["bloque de otra página", (e) => ({ ...e, encuadre: { ...e.encuadre, bloques: [entrada("b_empleo")] } }), "e_uno_ancho", "bloque"],
  ];

  for (const [nombre, romper, id, campo] of casos) {
    it(`rojo: ${nombre}`, () => {
      const e = causa(romper(de(id)));
      expect(e).not.toBeNull();
      expect(e?.campo).toBe(campo);
      // Dicho en llano: sin ids ni nombres de campos del motor.
      expect(e?.mensaje).not.toMatch(/'|b_|_/);
    });
  }

  it("lo que el motor rechazaría no se arma: el documento no cambia y vuelve la causa", () => {
    const r1 = editarEscena(t, r.id, "e_dos_lado", (e) => ({ ...e, estado: { ...e.estado, filtro: [{ variable: "A7_trust", codigo: "1" }] } }));
    expect(r1.documento).toBe(t);
    expect(r1.causa).toBe("El filtro usa una pregunta que no está entre los filtros del tablero.");
  });

  it("dos filtros declarados pasan si el tablero los permite cruzar", () => {
    const e = de("e_dos_lado");
    // Sin comparar, la escena suelta la forma y los grupos que guardaba para comparar (`ponerComparar`).
    const sinComparar = ponerComparar(e, null);
    expect(causa({ ...sinComparar, estado: { ...sinComparar.estado, filtro: [{ variable: "E2_sex", codigo: "1" }, { variable: "M5_district", codigo: "sjl" }] } })).toBeNull();
    const sinCruzar = { ...t, cortes: { ...t.cortes, cruzar_dos: false } };
    expect(validarEscena({ ...e, estado: { ...e.estado, filtro: [{ variable: "E2_sex", codigo: "1" }, { variable: "M5_district", codigo: "sjl" }] } }, sinCruzar, r)?.mensaje).toBe("El tablero no permite combinar dos filtros.");
  });
});
