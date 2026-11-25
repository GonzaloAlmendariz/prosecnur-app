import { describe, expect, it } from "vitest";

import { bloqueDePrueba } from "../bloques/pruebaDeBloques";
import type { Pagina } from "../modelo/tipos";
import { bloqueQueSeGraba, enumerar, escenasGrabadas, LARGO_DEL_TITULAR_DE_VARIOS, maquetaParaBloque, pasosGrabados, titularDeVarios } from "./grabarPaso";
import { idsQueSeGraban } from "./BotonGrabarPaso";
import { validarEscena } from "../modelo/validarEscena";
import { insertarEscena } from "../modelo/operacionesDeEscenas";
import { tableroParaR } from "../modelo/escenas";
import type { DatosParaProponer } from "./laminasDePartida";
import { tableroDePrueba } from "./recorridosDePrueba";

const t = tableroDePrueba();
const panorama = t.paginas[0];
const datos: DatosParaProponer = {
  categorias: (v) => (v === "E2_sex" ? [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "2", etiqueta: "Mujer" }] : []),
  seccion: () => null,
};

describe("Grabar paso", () => {
  it("la maqueta sale del bloque elegido", () => {
    const de = (id: string) => maquetaParaBloque(panorama.bloques.find((b) => b.id === id)!);
    expect(de("b_mapa")).toBe("mapa");
    expect(de("b_cifras")).toBe("tres-cifras");
    expect(de("b_confianza")).toBe("grafico");
  });

  it("graba el bloque elegido con el filtro de la vista previa, y el titular lo nombra", () => {
    const [p, ...resto] = pasosGrabados(t, panorama, [{ variable: "E2_sex", codigo: "2" }], "b_confianza", datos);
    expect(resto).toEqual([]);
    expect(p).toMatchObject({ maqueta: "grafico", pagina: "p_panorama", foco: "b_confianza", filtro: [{ variable: "E2_sex", codigo: "2" }] });
    expect(p.titular).toContain("Mujer");
  });

  it("sin bloque elegido toma el primer gráfico de la página y deja fuera un filtro que el tablero no declara", () => {
    expect(bloqueQueSeGraba(panorama, null)?.id).toBe("b_sexo");
    const [p] = pasosGrabados(t, panorama, [{ variable: "P_no_declarada", codigo: "1" }], null, datos);
    expect(p.filtro).toEqual([]);
  });

  it("una página sin bloques que calcen deja un separador con su nombre", () => {
    const vacia: Pagina = { id: "p_x", nombre: "Notas", icono: "", base_datos: null, filtro: null, bloques: [] };
    const [p] = pasosGrabados({ ...t, paginas: [...t.paginas, vacia] }, vacia, [], null, datos);
    expect(p).toMatchObject({ maqueta: "separador", titular: "Notas" });
  });

  it("una escala de más de diez preguntas se graba en dos láminas (W21)", () => {
    const variables = Array.from({ length: 12 }, (_, i) => `A${i + 1}`);
    const escala = bloqueDePrueba("escala", { variables }, { titulo: "Actitudes" }, "b_escala");
    const pagina: Pagina = { ...panorama, bloques: [...panorama.bloques, escala] };
    const t2 = { ...t, paginas: [pagina, ...t.paginas.slice(1)] };
    const pasos = pasosGrabados(t2, pagina, [], "b_escala", datos, () => "s-dos");
    expect(pasos.map((p) => p.tramo)).toEqual([[0, 6], [6, 12]]);
    expect(pasos.map((p) => p.titular)).toEqual(["Actitudes (1 de 2)", "Actitudes (2 de 2)"]);
    expect(pasos[1].id).toBe("s-dos");
  });
});

describe("Grabar escena (recorridos por escenas)", () => {
  const r = t.recorridos[0];
  const vale = (e: Parameters<typeof validarEscena>[0]) => expect(validarEscena(e, t, r)).toBeNull();

  it("con un bloque: la escena lo lleva en Gráfico y texto, con el filtro declarado y el titular que lo nombra", () => {
    const [e, ...resto] = escenasGrabadas(t, panorama, [{ variable: "E2_sex", codigo: "2" }, { variable: "P_no_declarada", codigo: "1" }], ["b_confianza"], datos);
    expect(resto).toEqual([]);
    expect(e).toMatchObject({ clase: null, composicion: "uno-texto", encuadre: { pagina: "p_panorama", bloques: [{ bloque: "b_confianza" }] }, estado: { filtro: [{ variable: "E2_sex", codigo: "2" }] } });
    expect(e.titular).toContain("Mujer");
    vale({ ...e, id: "s-nueva" });
  });

  it("con varios bloques: la composición de partida de su número, en el orden de la página", () => {
    const dos = escenasGrabadas(t, panorama, [], ["b_informacion", "b_sexo"], datos)[0];
    expect(dos.composicion).toBe("dos-lado");
    expect(dos.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_sexo", "b_informacion"]);
    expect(dos.titular).not.toBe(panorama.nombre.trim());
    expect(dos.titular).toMatch(/^\S.* y \S/);
    const tres = escenasGrabadas(t, panorama, [], ["b_sexo", "b_confianza", "b_informacion"], datos)[0];
    expect(tres.composicion).toBe("tres-principal");
    const cuatro = escenasGrabadas(t, panorama, [], ["b_sexo", "b_confianza", "b_informacion", "b_mapa"], datos)[0];
    expect(cuatro.composicion).toBe("cuatro-rejilla");
    const cinco = escenasGrabadas(t, panorama, [], ["b_cifras", "b_sexo", "b_confianza", "b_informacion", "b_mapa"], datos)[0];
    expect(cinco.composicion).toBe("pagina");
    for (const e of [dos, tres, cuatro, cinco]) vale({ ...e, id: "s-nueva" });
  });

  it("el titular de dos o tres bloques nombra sus preguntas; con cuatro o más, la página (K4)", () => {
    const de = (ids: string[]) => panorama.bloques.filter((b) => ids.includes(b.id));
    const dos = titularDeVarios(t, panorama, de(["b_sexo", "b_informacion"]));
    expect(dos).not.toBe(panorama.nombre.trim());
    expect(dos.split(" y ")).toHaveLength(2);
    expect(titularDeVarios(t, panorama, de(["b_sexo", "b_confianza", "b_informacion"]))).toMatch(/, .+ y /);
    expect(titularDeVarios(t, panorama, de(["b_cifras", "b_sexo", "b_confianza", "b_informacion"]))).toBe(panorama.nombre.trim());
    expect(dos.length).toBeLessThanOrEqual(LARGO_DEL_TITULAR_DE_VARIOS);
  });

  it("enumera con coma e y, con minúscula en medio salvo una sigla", () => {
    expect(enumerar(["Sexo"])).toBe("Sexo");
    expect(enumerar(["Sexo", "Nivel educativo"])).toBe("Sexo y nivel educativo");
    expect(enumerar(["Sexo", "Edad", "NSE"])).toBe("Sexo, edad y NSE");
  });

  it("se agrega al final del recorrido con un id libre", () => {
    const [e] = escenasGrabadas(t, panorama, [], ["b_sexo", "b_confianza"], datos);
    const { documento, id } = insertarEscena(t, r.id, e, null, () => 0.5);
    const lista = tableroParaR(documento).recorridos[0].pasos;
    expect(lista[lista.length - 1].id).toBe(id);
    expect(lista[lista.length - 1].composicion).toBe("dos-lado");
  });

  it("los bloques que se graban: la selección del lienzo en Diseño, el foco en Vista previa", () => {
    expect(idsQueSeGraban(panorama, null, ["b_sexo", "b_mapa", "b_otra"], false)).toEqual(["b_sexo", "b_mapa"]);
    expect(idsQueSeGraban(panorama, "b_sexo", ["b_mapa"], true)).toEqual(["b_sexo"]);
    expect(idsQueSeGraban(panorama, null, [], true)).toEqual([]);
  });

  it("una escala de más de diez preguntas se graba en dos escenas con su tramo", () => {
    const variables = Array.from({ length: 12 }, (_, i) => `A${i + 1}`);
    const escala = bloqueDePrueba("escala", { variables }, { titulo: "Actitudes" }, "b_escala");
    const pagina: Pagina = { ...panorama, bloques: [...panorama.bloques, escala] };
    const t2 = { ...t, paginas: [pagina, ...t.paginas.slice(1)] };
    const escenas = escenasGrabadas(t2, pagina, [], ["b_escala"], datos, () => "s-dos");
    expect(escenas.map((e) => e.encuadre.bloques[0].tramo)).toEqual([[0, 6], [6, 12]]);
    expect(escenas[1].id).toBe("s-dos");
  });
});
