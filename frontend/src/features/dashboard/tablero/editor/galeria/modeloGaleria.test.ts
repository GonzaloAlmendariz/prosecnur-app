/** Lo que ofrece la galería de tipos: qué se puede elegir, qué se recomienda, qué se apaga y con qué causa. */
import { describe, expect, it } from "vitest";

import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import { CAPACIDAD } from "../../modelo/capacidadDeTipos";
import type { PerfilDePregunta } from "../../modelo/compatibles";
import { tableroVacio } from "../../modelo/normalizar";
import type { Bloque, Tablero, TipoBloque } from "../../modelo/tipos";
import { descripcionDeOpcion, frase, galeriaDeTipos, SIN_PREGUNTAS_PARA_COMPLETAR, sugeridos, textoDeLoQueFalta, totalDeTipos, type EntradaDeGaleria } from "./modeloGaleria";

const conVista = () => true;
const bloque = (tipo: TipoBloque, ancho = 4, alto = 6): Bloque => ({ ...bloqueDePrueba(tipo, {}, {}, "b1"), posicion: { col: 0, fila: 0, ancho, alto } });
const tablero = (b: Bloque): Tablero => ({ ...tableroVacio(), paginas: [{ id: "p1", nombre: "Inicio", icono: "", base_datos: null, filtro: null, bloques: [b] }] });
const perfil = (tipo: PerfilDePregunta["tipo"], extra: Partial<PerfilDePregunta> = {}): PerfilDePregunta => ({ tipo, preguntas: 1, esTerritorial: false, conTerritorio: true, ...extra });
const galeria = (e: Partial<EntradaDeGaleria> & Pick<EntradaDeGaleria, "bloque" | "perfil">) => galeriaDeTipos({ conVista, ...e });
const tipos = (os: readonly { tipo: TipoBloque }[]) => os.map((o) => o.tipo);

describe("recomendado", () => {
  it("es el primero que se puede elegir para la pregunta, y solo uno", () => {
    const casos: [PerfilDePregunta["tipo"], TipoBloque][] = [["unica", "barras"], ["escala", "escala"], ["multiple", "multiple"], ["numerica", "cifra"]];
    for (const [pregunta, esperado] of casos) {
      const g = galeria({ bloque: bloque("tabla"), perfil: perfil(pregunta) });
      const marcadas = [...g.disponibles, ...g.noDisponibles].filter((o) => o.recomendado);
      expect(tipos(marcadas), pregunta).toEqual([esperado]);
    }
  });

  it("sigue marcado cuando ya es el tipo del bloque", () => {
    const g = galeria({ bloque: bloque("barras"), perfil: perfil("unica") });
    expect(g.disponibles[0]).toMatchObject({ tipo: "barras", estado: "elegida", recomendado: true });
  });
});

describe("límites de cada tipo", () => {
  it("una dona con más de cinco opciones no se ofrece y dice por qué con la frase de la tabla", () => {
    const g = galeria({ bloque: bloque("barras"), perfil: perfil("unica"), opciones: 6 });
    expect(tipos(g.disponibles)).not.toContain("dona");
    expect(g.noDisponibles.find((o) => o.tipo === "dona")).toMatchObject({ estado: "apagada", causa: "Hasta 5 opciones en una dona." });
    expect(g.noDisponibles.find((o) => o.tipo === "dona")?.causa).toBe(CAPACIDAD.dona.topes.opciones?.causa);
    // Las barras, que no tienen tope, siguen siendo la recomendada.
    expect(g.disponibles[0]).toMatchObject({ tipo: "barras", recomendado: true });
  });

  it("los demás topes de la tabla se aplican igual, sin escribirlos aquí", () => {
    const tope = CAPACIDAD.escala.topes.opciones!;
    const g = galeria({ bloque: bloque("barras"), perfil: perfil("unica"), opciones: tope.maximo! + 1 });
    expect(g.noDisponibles.find((o) => o.tipo === "escala")?.causa).toBe(tope.causa);
    const dentro = galeria({ bloque: bloque("barras"), perfil: perfil("unica"), opciones: tope.maximo! });
    expect(tipos(dentro.disponibles)).toContain("escala");
  });

  it("con cinco opciones o menos, la dona se ofrece", () => {
    const g = galeria({ bloque: bloque("barras"), perfil: perfil("unica"), opciones: 5 });
    expect(g.disponibles.find((o) => o.tipo === "dona")?.estado).toBe("disponible");
  });

  it("una dona que ya existe con más opciones no se retira: conserva su tipo y dice el límite", () => {
    const g = galeria({ bloque: bloque("dona"), perfil: perfil("unica"), opciones: 8 });
    expect(g.disponibles.find((o) => o.tipo === "dona")).toMatchObject({ estado: "elegida", nota: "Hasta 5 opciones en una dona.", causa: null });
  });

  it("en una pregunta de varias opciones la dona queda apagada porque sus opciones suman más de 100 %", () => {
    const g = galeria({ bloque: bloque("multiple"), perfil: perfil("multiple"), opciones: 4 });
    expect(g.noDisponibles.find((o) => o.tipo === "dona")?.causa).toBe("Las opciones suman más de 100 %.");
  });

  it("un tipo que agranda el bloque se ofrece diciendo a qué tamaño queda", () => {
    // Barras de 4 por 3: a la dona (6 filas de mínimo) no le alcanza y el bloque crece a su partida, 4 por 6. A la tabla
    // (4 por 3 de mínimo) le alcanza y el bloque no cambia (E11). A la escala, con 4 filas de mínimo desde la revisión
    // de la guía (2026-12-08), tampoco: crece a su partida, 8 por 6.
    const b = bloque("barras", 4, 3);
    const g = galeria({ bloque: b, perfil: perfil("unica"), tablero: tablero(b) });
    expect(g.disponibles.find((o) => o.tipo === "dona")).toMatchObject({ estado: "disponible", crece: { ancho: 4, alto: 6 }, nota: `${CAPACIDAD.dona.causaDeTamano} El bloque crece a 4 por 6.` });
    expect(g.disponibles.find((o) => o.tipo === "tabla")).toMatchObject({ estado: "disponible", crece: null, nota: null });
    expect(g.disponibles.find((o) => o.tipo === "escala")).toMatchObject({ estado: "disponible", crece: { ancho: 8, alto: 6 }, nota: `${CAPACIDAD.escala.causaDeTamano} El bloque crece a 8 por 6.` });
  });
});

describe("no disponibles", () => {
  it("cada uno lleva su causa en una frase con punto, y ninguno queda entre los que se eligen", () => {
    const g = galeria({ bloque: bloque("barras"), perfil: perfil("unica") });
    expect(g.noDisponibles.length).toBeGreaterThan(0);
    for (const o of g.noDisponibles) {
      expect(o.estado).toBe("apagada");
      expect(o.causa, o.tipo).toMatch(/\.$/);
      expect(o.causa?.split(/[.!?]\s/).length, `${o.tipo}: una sola frase`).toBe(1);
    }
    expect(g.disponibles.every((o) => o.estado !== "apagada")).toBe(true);
  });

  it("los mapas se ofrecen solo con la pregunta de territorio", () => {
    const sin = galeria({ bloque: bloque("barras"), perfil: perfil("unica") });
    expect(sin.noDisponibles.find((o) => o.tipo === "mapa_cobertura")?.causa).toBe("La pregunta no es de territorio.");
    const con = galeria({ bloque: bloque("barras"), perfil: perfil("unica", { esTerritorial: true }) });
    expect(tipos(con.disponibles)).toEqual(expect.arrayContaining(["mapa_cobertura", "areas"]));
  });

  it("un tipo sin vista no aparece", () => {
    const g = galeriaDeTipos({ bloque: bloque("barras"), perfil: perfil("unica"), conVista: (t) => t !== "dona" });
    expect([...tipos(g.disponibles), ...tipos(g.noDisponibles)]).not.toContain("dona");
  });
});

describe("tipos que piden más preguntas", () => {
  it("con preguntas de la misma escala en el estudio se ofrecen para completar, al final de los que se eligen", () => {
    const g = galeria({ bloque: bloque("escala"), perfil: perfil("escala"), candidatas: 4 });
    const radar = g.disponibles.find((o) => o.tipo === "radar");
    expect(radar).toMatchObject({ estado: "incompleta", faltan: 2, causa: null });
    const estados = g.disponibles.map((o) => o.estado === "incompleta");
    expect(estados.slice(estados.indexOf(true)).every(Boolean)).toBe(true);
    expect(textoDeLoQueFalta(2)).toBe("Faltan 2 preguntas");
    expect(textoDeLoQueFalta(1)).toBe("Falta 1 pregunta");
  });

  it("si el estudio no tiene las que faltan, quedan no disponibles con esa causa", () => {
    const g = galeria({ bloque: bloque("escala"), perfil: perfil("escala"), candidatas: 1 });
    expect(g.noDisponibles.find((o) => o.tipo === "radar")?.causa).toBe(SIN_PREGUNTAS_PARA_COMPLETAR);
    // Al mapa de calor le falta una sola: con una candidata se completa.
    expect(g.disponibles.find((o) => o.tipo === "mapa_calor")?.estado).toBe("incompleta");
  });
});

describe("tipos a la vista en el inspector", () => {
  it("son los cuatro primeros que se pueden elegir", () => {
    const g = galeria({ bloque: bloque("barras"), perfil: perfil("unica") });
    expect(tipos(sugeridos(g))).toEqual(["barras", "dona", "ranking", "escala"]);
  });

  it("el tipo del bloque siempre está, aunque no sea de los primeros", () => {
    const g = galeria({ bloque: bloque("tabla"), perfil: perfil("unica") });
    const vista = sugeridos(g);
    expect(vista).toHaveLength(4);
    expect(tipos(vista)).toContain("tabla");
    expect(tipos(vista).slice(0, 3)).toEqual(["barras", "dona", "ranking"]);
  });

  it("el mapa de la pregunta territorial, recomendado y elegido a la vez, aparece una sola vez", () => {
    const g = galeria({ bloque: bloque("mapa_cobertura", 7, 10), perfil: perfil("unica", { esTerritorial: true }), opciones: 11 });
    const vista = tipos(sugeridos(g));
    expect(vista.filter((t) => t === "mapa_cobertura")).toHaveLength(1);
    expect(new Set(vista).size).toBe(vista.length);
  });

  it("no incluye los que hay que completar ni los apagados", () => {
    const g = galeria({ bloque: bloque("escala"), perfil: perfil("escala"), candidatas: 4 });
    expect(sugeridos(g).every((o) => o.estado === "elegida" || o.estado === "disponible")).toBe(true);
  });

  it("con una pregunta numérica hay dos tipos, la cifra y el histograma, y el total cuenta también los apagados", () => {
    const g = galeria({ bloque: bloque("cifra"), perfil: perfil("numerica") });
    expect(tipos(sugeridos(g))).toEqual(["cifra", "histograma"]);
    expect(totalDeTipos(g)).toBe(4);
  });
});

describe("textos", () => {
  it("una causa del modelo gana su punto y no lo duplica", () => {
    expect(frase("La pregunta no es de territorio")).toBe("La pregunta no es de territorio.");
    expect(frase("Hasta 5 opciones en una dona.")).toBe("Hasta 5 opciones en una dona.");
  });

  it("lo que oye el lector de pantalla junta recomendado, lo que falta, la causa y la nota", () => {
    // Una tabla de 4 por 2 no llega al mínimo de la escala: crece a su partida, 8 por 6.
    const b = bloque("tabla", 4, 2);
    const g = galeria({ bloque: b, perfil: perfil("escala"), tablero: tablero(b), candidatas: 4 });
    expect(descripcionDeOpcion(g.disponibles.find((o) => o.tipo === "escala")!)).toBe(`Recomendado. ${CAPACIDAD.escala.causaDeTamano} El bloque crece a 8 por 6.`);
    expect(descripcionDeOpcion(g.disponibles.find((o) => o.tipo === "radar")!)).toBe("Faltan 2 preguntas.");
  });
});

describe("lo que conviene por el número de opciones", () => {
  it("con 2 opciones, la recomendada pasa de las barras a la dona y la galería dice por qué", () => {
    const g = galeria({ bloque: bloque("barras"), perfil: perfil("unica"), opciones: 2 });
    const marcadas = [...g.disponibles, ...g.noDisponibles].filter((o) => o.recomendado);
    expect(tipos(marcadas)).toEqual(["dona"]);
    expect(g.conviene).toEqual({ tipo: "dona", nombre: "Dona", razon: "Con 2 opciones se lee mejor en dona o en cifra." });
    expect(descripcionDeOpcion(marcadas[0])).toContain("Con 2 opciones se lee mejor en dona o en cifra.");
  });

  it("la señal desaparece cuando el bloque ya es uno de los tipos que convienen", () => {
    expect(galeria({ bloque: bloque("dona"), perfil: perfil("unica"), opciones: 2 }).conviene).toBeNull();
    expect(galeria({ bloque: bloque("cifra", 3, 3), perfil: perfil("unica"), opciones: 2 }).conviene).toBeNull();
  });

  it("sin nada que decir, la recomendada es la de siempre y no hay señal", () => {
    const g = galeria({ bloque: bloque("tabla"), perfil: perfil("unica"), opciones: 5 });
    expect(g.conviene).toBeNull();
    expect(g.disponibles.find((o) => o.recomendado)?.tipo).toBe("barras");
  });

  it("el tipo que conviene queda entre los que el inspector deja a la vista", () => {
    const g = galeria({ bloque: bloque("barras", 7, 10), perfil: perfil("unica", { esTerritorial: true }), opciones: 25 });
    expect(g.conviene?.tipo).toBe("mapa_cobertura");
    expect(tipos(sugeridos(g))).toContain("mapa_cobertura");
    expect(tipos(sugeridos(g))).toContain("barras");
  });

  it("si el tipo que conviene no se puede elegir, no se recomienda ni se anuncia", () => {
    const g = galeria({ bloque: bloque("barras"), perfil: perfil("unica"), opciones: 2, conVista: (t) => t !== "dona" && t !== "cifra" });
    expect(g.conviene).toBeNull();
    expect(g.disponibles.find((o) => o.recomendado)?.tipo).toBe("barras");
  });
});
