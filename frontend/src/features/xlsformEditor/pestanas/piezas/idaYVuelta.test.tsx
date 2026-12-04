// @vitest-environment happy-dom
// Ida y vuelta entre Restricciones y Cálculos sin perder lo armado (punto 2 de Gonzalo, 2026-12-04): una regla a medio
// armar se guarda como borrador; "Abrir en Cálculos" lleva al cálculo, "Volver a la restricción de X" trae de vuelta la
// pregunta con su borrador, y la fila no se toca mientras falte algo. Montado en StrictMode, como la app en desarrollo.
import { act, StrictMode, useMemo, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { enriquecerAlcance, type LogicScope } from "../../logic";
import { buildXlsformIndex } from "../../parsing/buildIndex";
import type { XlsformEditorWorkbook } from "../../types";
import { PestanaCalculos } from "../PestanaCalculos";
import { PestanaRestricciones } from "../PestanaRestricciones";
import { formularioDe, useBorradores } from "./borradores";
import { contextoDesdeFormulario } from "./contextoFormulario";
import { modelo } from "./modelo";
import { HIJOS } from "./ui/__fixtures__/formularioHijos";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Nav = { pestana: "restricciones" | "calculos"; foco: string };
let filas: string[][] = [];

function App({ inicial }: { inicial: string[][] }) {
  const [rows, setRows] = useState(inicial);
  const [nav, setNav] = useState<Nav>({ pestana: "restricciones", foco: "hijos_total" });
  filas = rows;
  const idx = useMemo(() => buildXlsformIndex({ ...HIJOS, survey: { ...HIJOS.survey, rows } } as XlsformEditorWorkbook), [rows]);
  const scope = useMemo<LogicScope>(() => enriquecerAlcance({
    variables: idx.structure.outline.filter((n) => n.name && n.kind !== "section" && n.kind !== "repeat")
      .map((n) => ({ rowIndex: n.rowIndex, name: n.name, label: n.label, baseType: n.typeInfo.base, listName: n.typeInfo.listName || undefined })),
    catalogsByListName: new Map(),
    allowCurrent: false,
  }, idx.structure), [idx]);
  const onCampo = (fila: number, campo: string, valor: string) => setRows((r) => r.map((x, i) => {
    if (i !== fila) return x;
    const c = HIJOS.survey.columns.indexOf(campo);
    return c < 0 ? x : x.map((v, j) => (j === c ? valor : v));
  }));
  const ir = (pestana: Nav["pestana"], foco: string) => setNav({ pestana, foco });
  const comun = { structure: idx.structure, scope, seleccionada: nav.foco, onSeleccionar: (f: string | null) => setNav((n) => ({ ...n, foco: f ?? "" })), onEditar: () => undefined, onCampo, catalogs: [] };
  return nav.pestana === "restricciones"
    ? <PestanaRestricciones {...comun} onCampos={() => undefined} onIrCon={ir} />
    : <PestanaCalculos {...comun} onIrCon={ir} />;
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
  useBorradores.setState({ restricciones: {}, calculos: {}, origen: null });
});
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; });

const montar = (rows = HIJOS.survey.rows) => act(() => root.render(<StrictMode><App inicial={rows} /></StrictMode>));
const boton = (texto: string): HTMLButtonElement => {
  const b = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find((x) => x.textContent?.trim().startsWith(texto));
  if (!b) throw new Error(`No hay botón: ${texto}`);
  return b;
};
const clic = (el: Element) => act(() => { (el as HTMLElement).click(); });
const constraint = () => filas[3]?.[3];
const huecos = () => document.querySelectorAll(".lienzo .hueco").length;

/** Abre el editor de la regla y deja un requisito nuevo sin llenar: la regla queda a medias. */
function armarAMedias() {
  clic(boton("Editar la regla"));
  expect(huecos()).toBe(0);
  clic(boton("+ Agregar requisito"));
  expect(huecos()).toBe(1);
}

describe("ida y vuelta entre Restricciones y Cálculos", () => {
  test("Abrir en Cálculos y volver conserva el requisito a medio armar y no toca la fila", () => {
    montar();
    armarAMedias();
    expect(constraint()).toBe(". <= ${total_hijos}");
    clic(document.querySelector("[data-marca-calculo]")!);
    clic(document.querySelector("[data-abrir-calculo]")!);
    // En Cálculos, con el total elegido, su uso en la restricción y el botón de vuelta.
    expect(document.querySelector(".xfp-encabezado__titulo")?.textContent).toBe("total_hijos");
    const usos = Array.from(document.querySelectorAll(".xfp-usos li")).map((li) => li.textContent ?? "");
    expect(usos.some((u) => u.includes("hijos_total") && u.includes("qué acepta"))).toBe(true);
    const volver = boton("Volver a la restricción de");
    expect(volver.textContent).toBe("Volver a la restricción de ¿Cuántos hijos tiene en total?");
    clic(volver);
    // De vuelta: el editor abierto con el requisito vacío, y la fila igual.
    expect(document.querySelector(".xfp-encabezado__titulo")?.textContent).toContain("¿Cuántos hijos tiene en total?");
    expect(huecos()).toBe(1);
    expect(constraint()).toBe(". <= ${total_hijos}");
    expect(useBorradores.getState().origen).toBeNull();
  });

  test("el botón de vuelta solo aparece en el cálculo que se abrió desde la restricción", () => {
    montar();
    armarAMedias();
    clic(document.querySelector("[data-marca-calculo]")!);
    clic(document.querySelector("[data-abrir-calculo]")!);
    expect(() => boton("Volver a la restricción de")).not.toThrow();
    act(() => { useBorradores.setState({ origen: { pregunta: "hijos_total", calculo: "otro" } }); });
    expect(() => boton("Volver a la restricción de")).toThrow();
  });

  test("si la fila cambió por fuera mientras tanto, el borrador se descarta y se lee la fila", () => {
    montar();
    armarAMedias();
    expect(useBorradores.getState().restricciones.hijos_total).toBeDefined();
    // Otra edición (deshacer el libro, el Constructor) cambia la regla: el lienzo vuelve a la fila y el borrador cae.
    act(() => root.unmount());
    root = createRoot(host);
    const otra = HIJOS.survey.rows.map((r, i) => (i === 3 ? r.map((v, j) => (j === 3 ? ". <= 10" : v)) : r));
    montar(otra);
    clic(boton("Editar la regla"));
    expect(huecos()).toBe(0);
    expect(useBorradores.getState().restricciones.hijos_total).toBeUndefined();
  });

  test("deshacer hasta la regla de la fila limpia el borrador", () => {
    montar();
    armarAMedias();
    clic(boton("Deshacer"));
    expect(huecos()).toBe(0);
    expect(useBorradores.getState().restricciones.hijos_total).toBeUndefined();
  });

  test("Cálculos retoma la fórmula a medio armar si la fila sigue igual, con el editor abierto", () => {
    const { structure } = buildXlsformIndex(HIJOS);
    const fila = structure.outline.find((n) => n.name === "total_hijos")!;
    const ctx = contextoDesdeFormulario(structure, fila, [], "calculo");
    const armada = modelo.deXlsform("${hijas} * 2", ctx);
    expect(armada).not.toBeNull();
    useBorradores.getState().guardarCalculo("total_hijos", formularioDe(structure), "${hijas} + ${hijos}", armada);
    montar();
    clic(boton("Editar la regla"));
    clic(document.querySelector("[data-marca-calculo]")!);
    clic(document.querySelector("[data-abrir-calculo]")!);
    expect(document.querySelector(".editor-piezas__codigo code")?.textContent).toBe("(${hijas} * 2)");
    expect(filas[2]?.[4]).toBe("${hijas} + ${hijos}");
  });

  test("un borrador de otro formulario con una pregunta del mismo nombre no se retoma", () => {
    montar();
    armarAMedias();
    const b = useBorradores.getState().restricciones.hijos_total;
    expect(b?.formulario).toBe(formularioDe(buildXlsformIndex(HIJOS).structure));
    // Otro formulario: la misma pregunta con la misma regla, pero otras filas alrededor.
    act(() => root.unmount());
    root = createRoot(host);
    const otro = [["integer", "edad", "Edad", "", ""], ...HIJOS.survey.rows];
    montar(otro);
    // La pestaña puede abrir el editor sola (solo mira nombre y regla); el armador decide con el formulario.
    if (!document.querySelector(".editor-piezas")) clic(boton("Editar la regla"));
    expect(document.querySelector(".editor-piezas")).not.toBeNull();
    expect(huecos()).toBe(0);
    expect(useBorradores.getState().restricciones.hijos_total).toBeUndefined();
  });
});

