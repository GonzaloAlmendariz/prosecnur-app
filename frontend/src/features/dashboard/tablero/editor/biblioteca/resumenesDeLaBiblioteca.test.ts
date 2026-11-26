import { describe, expect, it } from "vitest";

import { resumenDe } from "../../modelo/catalogo";
import type { VariableDeFuente } from "../../modelo/tipos";
import { tableroDePrueba } from "../../recorridos/recorridosDePrueba";
import { bloqueDeResumen } from "./accionesBiblioteca";
import { bloqueDePartida, FAMILIA_DE_RESUMENES, opcionDePartida, preguntasDePartida, RESUMENES_DE_LA_BIBLIOTECA, resumenesDeLaBiblioteca } from "./resumenesDeLaBiblioteca";

const cats = (n: number) => Array.from({ length: n }, (_, i) => ({ codigo: String(i + 1), etiqueta: `G${i + 1}`, n: 10, menos_del_minimo: false }));
const v = (variable: string, tipo: VariableDeFuente["tipo"], grupos = 0, opciones = 2): VariableDeFuente => ({
  variable,
  etiqueta: `Enunciado de ${variable}`,
  tipo,
  opciones: Array.from({ length: opciones }, (_, i) => ({ codigo: String(i + 1), etiqueta: i === 0 ? "Sí" : `O${i + 1}` })),
  sirve_como_corte: grupos > 0,
  categorias: cats(grupos),
  seccion: null,
  seccion_raiz: null,
  lista: tipo === "escala" ? "acuerdo" : null,
  ordinal: null,
  contexto: null,
  bateria: 1,
});

const variables = [v("ayuda", "unica", 2), v("sub", "unica"), v("A1", "escala", 0, 5), v("A2", "escala", 0, 5), v("sexo", "unica", 2), v("nivel", "unica", 4), v("edad", "numerica")];
const entrada = (clave: (typeof RESUMENES_DE_LA_BIBLIOTECA)[number], variable: string | null) => ({ bloque: bloqueDePartida(clave, variable), variables, filtroDePagina: null, candidatas: 1, bases: 2 });

describe("gráficos de resumen en Bloques de la biblioteca", () => {
  it("ofrece los seis que tienen paso de completar, en su familia, y la búsqueda los filtra", () => {
    expect(resumenesDeLaBiblioteca("").map((e) => e.clave)).toEqual(["brecha", "salto", "panorama", "fortalezas", "lineas_nivel", "cobertura"]);
    expect(resumenesDeLaBiblioteca("brecha").map((e) => e.nombre)).toEqual(["Brecha entre grupos"]);
    expect(resumenesDeLaBiblioteca(FAMILIA_DE_RESUMENES)).toHaveLength(6);
    expect(resumenesDeLaBiblioteca("zzz")).toEqual([]);
  });

  it("la pregunta de partida es del tipo que el resumen acepta; la cobertura no pide ninguna", () => {
    expect(preguntasDePartida("salto", variables).map((x) => x.variable)).toEqual(["ayuda", "sub", "sexo", "nivel"]);
    expect(preguntasDePartida("panorama", variables).map((x) => x.variable)).toEqual(["A1", "A2"]);
    expect(preguntasDePartida("cobertura", variables)).toEqual([]);
  });

  it("no ofrece como pregunta de partida la que tiene todos sus casos en una opción ni la que no tiene casos (QA de cierre, defecto 3)", () => {
    // El consentimiento de una base limpia: todos dijeron que sí. La razón de no participar: nadie la respondió.
    const consentimiento = { ...v("consiente", "unica", 2), categorias: [{ codigo: "1", etiqueta: "Sí", n: 1283, menos_del_minimo: false }, { codigo: "2", etiqueta: "No", n: 0, menos_del_minimo: true }] };
    const razon = { ...v("razon", "unica", 3), categorias: cats(3).map((c) => ({ ...c, n: 0, menos_del_minimo: true })) };
    const conVacias = [consentimiento, razon, ...variables];
    for (const clave of ["brecha", "salto", "fortalezas", "lineas_nivel"] as const) {
      const ofrecidas = preguntasDePartida(clave, conVacias).map((x) => x.variable);
      expect(ofrecidas).not.toContain("consiente");
      expect(ofrecidas).not.toContain("razon");
    }
    expect(preguntasDePartida("salto", conVacias).map((x) => x.variable)).toEqual(["ayuda", "sub", "sexo", "nivel"]);
  });

  it("con la pregunta de partida, la galería dice si se puede armar o por qué no", () => {
    expect(opcionDePartida("brecha", entrada("brecha", "A1"))).toMatchObject({ estado: "disponible", pide: "grupo" });
    expect(opcionDePartida("salto", entrada("salto", "ayuda"))).toMatchObject({ estado: "disponible", pide: "salto" });
    expect(opcionDePartida("lineas_nivel", entrada("lineas_nivel", "ayuda"))).toMatchObject({ estado: "disponible", pide: "niveles" });
    expect(opcionDePartida("cobertura", entrada("cobertura", null))).toMatchObject({ estado: "disponible" });
    // Una batería pide más de una pregunta de la escala: sin otras, se apaga con su causa.
    const sola = { ...entrada("panorama", "A1"), candidatas: 0 };
    expect(opcionDePartida("panorama", sola)?.estado).toBe("apagada");
  });

  it("aplicar deja el bloque del resumen con lo elegido y el tamaño con que nace", () => {
    const t = tableroDePrueba();
    const brecha = bloqueDeResumen(t, "brecha", bloqueDePartida("brecha", "A1"), { clave: "brecha", grupo: "sexo", preguntas: ["A2"], enunciados: {} });
    expect(resumenDe(brecha)).toBe("brecha");
    expect(brecha).toMatchObject({ tipo: "mapa_calor", posicion: { ancho: 8, alto: 7 } });
    expect(brecha.consulta).toMatchObject({ variables: ["A1", "A2"], cruce: "sexo", brecha: true });
    expect(t.paginas.flatMap((p) => p.bloques).some((b) => b.id === brecha.id)).toBe(false);

    const salto = bloqueDeResumen(t, "salto", bloqueDePartida("salto", "ayuda"), { clave: "salto", subpregunta: "sub", habilita: "1", enunciado: "" });
    expect(salto.consulta).toMatchObject({ variables: ["ayuda"], salto: { subpregunta: "sub", habilita: ["1"] } });

    const cobertura = bloqueDeResumen(t, "cobertura", bloqueDePartida("cobertura", null), { clave: "cobertura" });
    expect(cobertura.consulta).toMatchObject({ variables: [], cobertura: true, medida: "conteo" });
  });
});
