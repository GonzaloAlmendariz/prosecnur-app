import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DibujoEscala, DibujoMaqueta, FilaEscala } from "../../../../api/graficosMaqueta";
import { TemasPorPublico } from "../../multiapiladas/TemasPorPublico";
import type { VarWithSource } from "../../useVariables";
import { conNombre } from "../TemasDeLista";
import { claveDeBarra, claveDePar, claveDePregunta } from "./clavesDeBarra";
import { escenaDeEdicion } from "./escenaDeEdicion";
import { barrasDe, ContextoGrafico, gruposDibujados, useEdicionUi } from "./graficoEnEdicion";
import { ContextoMesa, EnZona } from "./mesaEdicion";
import { mismoTexto } from "./CeldaDeBarra";

vi.mock("../../VariablePicker", () => ({ default: (p: { celda?: unknown }) => createElement("span", null, p.celda as never) }));

const fila = (id: string, grupoId: string | null, tema: string | null, rotulo: string, n: number): FilaEscala =>
  ({ id, grupoId, tema, rotulo, n, total: false, u: [0.25, 0.75], cifras: ["25%", "75%"], caja: null, caja2: null }) as unknown as FilaEscala;
const escala = (filas: FilaEscala[]) => ({
  forma: "escala", filas, caja: null, caja2: null,
  categorias: [{ rotulo: "No", color: "#aa0000", leyenda: true }, { rotulo: "Sí", color: "#00aa00", leyenda: true }],
}) as unknown as DibujoEscala & DibujoMaqueta;

/** Tres enunciados, cada uno con sus propios públicos: la estructura más frecuente de los informes. */
const ANIDADA = escala([
  fila("tema_1__1__docentes", "tema_1", "Tutoría", "Docentes", 52), fila("tema_1__2__estudiantes", "tema_1", "Tutoría", "Estudiantes", 172),
  fila("tema_2__1__estudiantes", "tema_2", "Biblioteca", "Estudiantes", 170), fila("tema_2__2__egresados", "tema_2", "Biblioteca", "Egresados", 178),
  fila("tema_3__1__docentes", "tema_3", "Trámites", "Docentes", 50), fila("tema_3__2__egresados", "tema_3", "Trámites", "Egresados", 175),
]);

describe("la clave que une una barra con su celda", () => {
  it("sale de los identificadores y distingue bloque, tema y público", () => {
    expect(claveDeBarra(0, { id: "tema_1__3__estudiantes", grupoId: "tema_1" })).toBe(claveDePar(0, "tema_1", "estudiantes"));
    expect(claveDeBarra(1, { id: "docentes$p1", grupoId: null })).toBe(claveDePregunta(1, "docentes$p1"));
    expect(new Set(barrasDe(ANIDADA).keys()).size).toBe(6);
  });
  it("cada bloque conserva las suyas aunque repitan la pregunta", () => {
    const uno = escala([fila("b$p1", null, null, "P1", 10)]);
    const d = { forma: "partes", apiladas: true, partes: [{ titulo: "A", dibujo: uno }, { titulo: "B", dibujo: uno }] } as unknown as DibujoMaqueta;
    expect([...barrasDe(d).keys()]).toEqual([claveDePregunta(0, "b$p1"), claveDePregunta(1, "b$p1")]);
  });
  it("las columnas de un bloque por grupos son los grupos dibujados", () => {
    const d = escala([fila("b$p1__1__m", "b$p1", "P1", "Mujer", 89), fila("b$p1__2__h", "b$p1", "P1", "Hombre", 77), fila("b$p2__1__m", "b$p2", "P2", "Mujer", 80)]);
    const barras = barrasDe(d), g = gruposDibujados(barras, 0, ["b$p1", "b$p2"]);
    expect(g.columnas).toEqual([{ id: "m", rotulo: "Mujer" }, { id: "h", rotulo: "Hombre" }]);
    expect(barras.get(g.clave("b$p2", "m"))?.fila.n).toBe(80);
    expect(barras.get(g.clave("b$p2", "h"))).toBeUndefined();
  });
});

describe("los enunciados con sus públicos", () => {
  // Sin DOM, el store entrega su estado inicial.
  const dibujar = (dibujos: Record<string, DibujoMaqueta>) => Object.assign(useEdicionUi.getInitialState(), { dibujos });
  afterEach(() => dibujar({}));
  const v = (source: string, name: string) => ({ source, name, label: `Etiqueta ${name}`, tipo: "select_one", seccion: "", n_non_empty: 999 }) as unknown as VarWithSource;
  const pintar = (unidad: "enunciado" | "tema" = "enunciado") => renderToStaticMarkup(createElement(ContextoGrafico.Provider, { value: { slideId: "s1", slot: "grafico" } },
    createElement(TemasPorPublico, {
      temas: [{ key: "tema_1", title: "Tutoría", vars: ["docentes$p1", "estudiantes$q1"] }, { key: "tema_2", title: "Tema 2", vars: ["estudiantes$q2"] }],
      publicos: ["docentes", "estudiantes"], variables: [v("docentes", "p1"), v("estudiantes", "q1"), v("estudiantes", "q2")],
      onChange: () => undefined, nuevoTema: (n: number) => ({ key: `tema_${n}`, title: "", vars: [] }), unidad,
    })));

  it("cada celda dice la pregunta y los casos de su barra, no los de la variable", () => {
    dibujar({ "s1|grafico": ANIDADA });
    const html = pintar();
    expect(html).toContain("52 casos");
    expect(html).toContain("172 casos");
    expect(html).not.toContain("999");
  });
  it("sin cifras todavía, muestra los casos de la pregunta", () => expect(pintar()).toContain("999 casos"));
  it("en las multiapiladas es una lista en el orden de la lámina; en la brecha o el radar, una tabla", () => {
    const lista = pintar();
    expect(lista.match(/class="pulso-lb-enunciado"/g)).toHaveLength(2);
    expect(lista.match(/class="pulso-lb-publico"/g)).toHaveLength(3);
    expect(lista.indexOf("Docentes")).toBeLessThan(lista.indexOf("Estudiantes"));
    expect(lista).not.toContain("pulso-tv-marco");
    expect(pintar("tema")).toContain("pulso-tv-marco");
    expect(pintar("tema")).not.toContain("pulso-lb-enunciado");
  });
  it("el nombre puesto solo no se muestra como escrito", () => expect(pintar()).not.toContain(">Tema 2<"));
});

describe("textos y nombres", () => {
  it("el enunciado de la pregunta no se repite si es el de la fila", () => {
    expect(mismoTexto("La Unidad cuenta con tutoría.", "la unidad cuenta con tutoría")).toBe(true);
    expect(mismoTexto("Tengo acceso a tutoría", "Los estudiantes reciben tutoría")).toBe(false);
    expect(mismoTexto("La Unidad cuenta con un programa de tutoría", "Tutoría")).toBe(false);
    expect(mismoTexto("La Unidad cuenta con un programa de tutoría", "")).toBe(false);
  });
  it("dos temas no quedan con el mismo nombre: el segundo borraría al primero", () => {
    const temas = [["A", ["b$1"]], ["B", ["b$2"]]] as const;
    expect(conNombre(temas, 1, "A")).toBe(temas);
    expect(conNombre(temas, 1, " ")).toBe(temas);
    expect(conNombre(temas, 1, "C")[1]).toEqual(["C", ["b$2"]]);
  });
});

describe("la lámina reducida", () => {
  const entrada = (w: number, h: number) => ({ dibujo: ANIDADA, titulo: null, w, h, familia: "Arial", filas: 6 }) as unknown as Parameters<typeof escenaDeEdicion>[0];
  const zonas = (e: ReturnType<typeof escenaDeEdicion>) => e.piezas.filter((p) => p.tipo === "zona").length;
  it("dibuja las seis barras aunque el marco sea bajo", () => {
    expect(zonas(escenaDeEdicion(entrada(420, 110)))).toBe(6);
  });
  it("no reduce lo que ya entra", () => expect(escenaDeEdicion(entrada(900, 380)).w).toBe(900));
});

it("fuera de la mesa, lo que iría a otra zona se dibuja en su lugar; dentro, espera su destino", () => {
  const nodo = <EnZona zona="variables">Preguntas</EnZona>;
  expect(renderToStaticMarkup(nodo)).toBe("Preguntas");
  expect(renderToStaticMarkup(createElement(ContextoMesa.Provider, { value: { variables: null, tipo: null, avisos: null } }, nodo))).toBe("");
});
