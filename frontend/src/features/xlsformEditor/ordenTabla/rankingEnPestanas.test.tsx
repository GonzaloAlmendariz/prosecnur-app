// El ranking escrito fila por fila se lee como UNA pregunta fuera de Hojas (decisión de Gonzalo del 2026-12-02). Mata:
// el filtro repetido por cada fila de la grilla, las tarjetas sueltas en el Mapa, la grilla contada como preguntas y
// la Estructura que muestra las filas técnicas sin plegar.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SurveyOutline } from "../outline/SurveyOutline";
import { buildChoiceFilterModel } from "../choiceFilters/buildChoiceFilterModel";
import { buildLogicGraph } from "../canvas-graph/buildGraph";
import { construirArbol } from "../outline/modeloEstructura";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { listaLogica } from "../canvas-graph/listaLogicaModel";
import { buildSuiteMetrics, contarPreguntas } from "../shell/editorMetrics";
import { numeroDePregunta } from "../canvas/ficha/modeloFicha";
import { armarDocumento } from "../cuestionario/modeloCuestionario";
import { resumirFormulario } from "../resumen/modeloResumen";
import { baseVisible } from "./modeloOrdenTabla";
import { filasDci, wbDci } from "./rankingExpandido.fixture";

const conCita = () => {
  const rows = filasDci();
  rows[12]![3] = "${p2_1ra} = '1'";
  return wbDci(rows);
};

describe("el ranking en las pestañas", () => {
  const wb = conCita();
  const idx = buildXlsformIndex(wb);
  const p2 = idx.structure.outline.find((n) => n.name === "p2")!;

  it("la pregunta se ve como Ranking", () => {
    expect(baseVisible(p2)).toBe("rank");
  });

  it("Filtros: una tarjeta por el ranking, nombrada por su pregunta", () => {
    const { cards } = buildChoiceFilterModel({ structure: idx.structure, choicesColumns: wb.choices.columns, choicesRows: wb.choices.rows });
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ questionCode: "p2", meta: "ranking, 3 filas de la grilla" });
  });

  it("Mapa: una sola tarjeta; lo que cita un puesto sale del ranking", () => {
    const g = buildLogicGraph(idx.structure, idx.catalogs);
    const nombres = [...g.byId.values()].map((n) => n.name);
    expect(nombres).toContain("p2");
    expect(nombres.filter((n) => n.startsWith("p2_"))).toEqual([]);
    const p3 = [...g.byId.values()].find((n) => n.name === "p3")!;
    expect(g.edges.some((e) => e.target === p3.id && e.source === `q:${p2.rowIndex}`)).toBe(true);
  });

  it("Resumen: el ranking cuenta como una pregunta", () => {
    // edad, p2 y p3; ni p2_otro ni la grilla.
    expect(contarPreguntas(idx.structure.outline)).toBe(3);
  });

  it("Estructura: las filas técnicas van bajo su pregunta, en un grupo", () => {
    const filas = new Set(p2.rankingExpandido!.filasTecnicas.filter((i) => idx.structure.byRow.get(i)?.sectionId === p2.sectionId));
    const arbol = construirArbol(idx.structure, undefined, [{ filas, titulo: "Filas del ranking", resumen: "", ranking: true }]);
    expect(arbol.hijos.map((h) => (h.tipo === "fila" ? h.nodo.name : h.tipo))).toEqual(["edad", "p2", "experimento", "p3"]);
  });

  it("Estructura en pantalla: la pregunta dice Ranking y su grilla queda plegada", () => {
    const filas = new Set(p2.rankingExpandido!.filasTecnicas.filter((i) => idx.structure.byRow.get(i)?.sectionId === p2.sectionId));
    const nada = () => undefined;
    const html = renderToStaticMarkup(
      <SurveyOutline structure={idx.structure} selection={null} onSelect={nada} onMoveUp={nada} onMoveDown={nada} onApplyMove={nada}
        experimentos={[{ filas, titulo: "Filas del ranking", resumen: "10 filas", ranking: true }]} />,
    );
    const filaP2 = html.slice(html.indexOf(`data-outline-row="${p2.rowIndex}"`));
    expect(filaP2.slice(0, 2000)).toContain("Ranking");
    expect(html).toMatch(/data-agrupada="ranking"[^>]*>|is-ranking[^"]*is-plegada/);
    expect(html).toContain("Filas del ranking");
    // Plegada de entrada: la grilla no se pinta.
    const l1 = idx.structure.outline.find((n) => n.name === "p2_l1")!;
    expect(html).not.toContain(`data-outline-row="${l1.rowIndex}"`);
  });
  it("Mapa: la lista de lógica no muestra la grilla ni los puestos como reglas aparte", () => {
    const l = listaLogica(idx.structure);
    const nombres = l.secciones.flatMap((s) => s.items.map((it) => it.node.name));
    expect(nombres.filter((n) => /^p2_/.test(n))).toEqual([]);
    expect(l.secciones.some((s) => s.nombre === "p2_orden")).toBe(false);
  });
  it("Cabecera: el grupo de la grilla no cuenta como sección", () => {
    expect(buildSuiteMetrics(idx.structure, 0, []).sections).toBe(0);
  });
  it("Ficha: el número de una pregunta no cuenta la grilla del ranking", () => {
    const p3 = idx.structure.outline.find((n) => n.name === "p3")!;
    // edad, p2 (el ranking) y p3: la tercera, no la decimotercera.
    expect(numeroDePregunta(idx.structure, p3.rowIndex)).toBe(3);
  });
  it("Cuestionario y Resumen: el grupo de la grilla no abre sección y su grilla no son preguntas", () => {
    const doc = armarDocumento(idx.structure, idx.catalogs, []);
    expect(doc.some((sec) => sec.name === "p2_orden")).toBe(false);
    const nombres = doc.flatMap((sec) => sec.bloques.flatMap((b) => (b.tipo === "pregunta" ? [b.pregunta.nodo.name] : [])));
    expect(nombres).toEqual(["edad", "p2", "p3"]);
    expect(resumirFormulario(idx.structure, idx.catalogs).secciones).toBe(0);
  });
});
