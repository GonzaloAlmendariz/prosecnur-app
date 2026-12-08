// @vitest-environment happy-dom
// Zona "Opciones que se muestran" del rediseño de Filtros de opciones. Mata, por forma:
//   cascada: el interruptor que asigna a una respuesta distinta de la elegida, y la respuesta que deja la lista vacía
//            sin decirlo ("sin opciones");
//   marcadas: cualquier control que escriba en choices (sólo "Siempre", que va a la expresión);
//   por opción: quitar una respuesta que habilita una opción sin escribir el filtro compacto;
//   fijo: "Mostrar todas" que no cubre la búsqueda; numérica: el número que no llega a su columna;
//   expresión: controles para algo que sólo se lee.
// Y la vista previa: el rojo antes de responder (A3, 2026-11-07, heredado de la vista anterior).
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { frasesDeFiltros } from "./fraseFiltro";
import { analizarFiltro, mapaPorNombre, respuestasIniciales, type Respuestas } from "./modeloFiltros";
import { ZonaEncuestado } from "./ZonaEncuestado";
import type { PreguntaElegible } from "./SelectorPreguntaFiltro";

const wb: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label", "choice_filter"],
    rows: [
      ["select_one dep", "dep", "¿En qué departamento vive?", ""],
      ["select_one prov", "prov", "¿En qué provincia?", "dep = ${dep}"],
      ["select_multiple medios", "usa", "¿Qué medios usa?", ""],
      ["rank medios", "orden", "Ordene los medios que usa", "selected(${usa}, name)"],
      ["integer", "edad", "¿Cuántos años tiene?", ""],
      ["select_one programa", "programa", "¿A qué programa postula?", "edad_min <= ${edad}"],
      ["select_one sino", "trabaja", "¿Trabaja?", ""],
      ["select_one sino", "estudia", "¿Estudia?", ""],
      ["select_multiple apoyo", "apoyo", "¿Qué apoyos le interesan?", "selected(filter_trabaja, ${trabaja}) or selected(filter_estudia, ${estudia}) or name = 'ninguno'"],
      ["select_one pais", "pais", "¿Nacionalidad?", "frecuente = 'si'"],
      ["select_one medios", "medio_lima", "¿Por cuál medio se enteró?", "(${dep} = 'lima' and (name = 'boletin' or name = 'web'))"],
      ["select_one actividad", "actividad", "¿Cuál es su actividad principal?", "name = '1' or (name = '2' and ${trabaja} = '1')"],
    ],
  },
  choices: {
    columns: ["list_name", "name", "label", "dep", "edad_min", "filter_trabaja", "filter_estudia", "frecuente"],
    rows: [
      ["dep", "lima", "Lima", "", "", "", "", ""], ["dep", "cusco", "Cusco", "", "", "", "", ""], ["dep", "piura", "Piura", "", "", "", "", ""],
      ["prov", "lima_p", "Lima", "lima", "", "", "", ""], ["prov", "canete", "Cañete", "lima", "", "", "", ""], ["prov", "cusco_p", "Cusco", "cusco", "", "", "", ""],
      ["medios", "boletin", "Boletín", "", "", "", "", ""], ["medios", "web", "Web", "", "", "", "", ""], ["medios", "otro", "Otro", "", "", "", "", ""],
      ["programa", "jovenes", "Jóvenes", "", "18", "", "", ""], ["programa", "adultos", "Adultos", "", "30", "", "", ""],
      ["sino", "1", "Sí", "", "", "", "", ""], ["sino", "2", "No", "", "", "", "", ""],
      ["apoyo", "horario", "Horario", "", "", "1", "", ""], ["apoyo", "beca", "Beca", "", "", "", "1", ""], ["apoyo", "ninguno", "Ninguno", "", "", "", "", ""],
      ["pais", "per", "Perú", "", "", "", "", "si"], ["pais", "ven", "Venezuela", "", "", "", "", "si"], ["pais", "chl", "Chile", "", "", "", "", ""],
      ["actividad", "1", "Ninguna", "", "", "", "", ""], ["actividad", "2", "Trabajo", "", "", "", "", ""],
    ],
  },
  settings: { columns: [], rows: [] },
};
const structure = parseBuilderStructure(wb.survey);
const porNombre = mapaPorNombre(structure);
const frases = frasesDeFiltros(structure, wb.choices.columns, wb.choices.rows);
const filaDe = (n: string) => structure.outline.find((x) => x.name === n)!.rowIndex;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

/** Monta la zona del filtro de `pregunta` con sus respuestas en estado propio, como la monta el detalle. */
function montar(pregunta: string, inicial?: Respuestas, onWorkbook = vi.fn(), candidatas: PreguntaElegible[] = []) {
  const a = analizarFiltro({ structure, choices: wb.choices }, filaDe(pregunta))!;
  let respuestas: Respuestas = inicial ?? respuestasIniciales(a, wb.choices);
  const pintar = () => act(() => root.render(
    <ZonaEncuestado a={a} choices={wb.choices} workbook={wb} porNombre={porNombre} candidatas={candidatas} respuestas={respuestas}
      onRespuesta={(n, v) => { respuestas = { ...respuestas, [n]: v }; pintar(); }}
      resaltadas={new Set()} destello={false} frase={frases.get(a.fila)} onWorkbook={onWorkbook} onAnunciar={() => {}} />,
  ));
  pintar();
  return onWorkbook;
}
const pulsar = (el: Element | null | undefined, que: string) => {
  expect(el, que).toBeTruthy();
  act(() => { (el as HTMLElement).click(); });
};
const respuesta = (t: string) => [...host.querySelectorAll(".xfz-resp")].find((b) => b.querySelector(".xfz-resp__t")?.textContent === t);
const fila = (codigo: string) => host.querySelector(`.xfz-op[data-opcion="${codigo}"]`);
const ven = () => [...host.querySelectorAll(".xfz-op.is-ve")].map((li) => li.getAttribute("data-opcion"));
const celda = (escrito: XlsformEditorWorkbook, codigo: string, columna: string) =>
  escrito.choices.rows.find((r) => r[1] === codigo)![escrito.choices.columns.indexOf(columna)];
const filtroEscrito = (escrito: XlsformEditorWorkbook, pregunta: string) => escrito.survey.rows[filaDe(pregunta)]![3];

describe("cascada", () => {
  it("cada respuesta dice cuántas opciones deja ver, y la que no deja ninguna lo dice", () => {
    montar("prov", { dep: "lima" });
    expect(respuesta("Lima")?.textContent).toContain("2 opciones");
    expect(respuesta("Piura")?.textContent).toContain("sin opciones");
    expect(ven()).toEqual(["lima_p", "canete"]);
    expect(host.textContent).toContain("Con Lima ve estas opciones");
  });
  it("el interruptor asigna la opción a la respuesta elegida", () => {
    const onWorkbook = montar("prov", { dep: "lima" });
    pulsar(respuesta("Cusco"), "Cusco");
    expect(ven()).toEqual(["cusco_p"]);
    expect(fila("canete")?.textContent).toContain("con Lima");
    pulsar(fila("canete")?.querySelector('[role="switch"][aria-label^="Cañete aparece con"]'), "interruptor de Cañete");
    expect(celda(onWorkbook.mock.calls[0]![0], "canete", "dep")).toBe("cusco");
  });
  it("con la respuesta que vacía la lista, avisa; antes de responder, sólo invita", () => {
    montar("prov", { dep: "piura" });
    expect(host.querySelector(".xcf-aviso")?.textContent).toBe("Con estas respuestas el encuestado no ve ninguna opción.");
    act(() => root.unmount());
    root = createRoot(host);
    montar("prov", {});
    expect(host.textContent).toContain('Elige una respuesta en "Si responde" para ver las opciones.');
    expect(host.querySelector(".xcf-aviso")).toBeNull();
  });
  it("asigna en bloque las opciones de la lista a la respuesta elegida", () => {
    const onWorkbook = montar("prov", { dep: "cusco" });
    const boton = [...host.querySelectorAll("button")].find((b) => b.textContent === "Asignar las 3 a Cusco");
    pulsar(boton, "Asignar las 3 a Cusco");
    const escrito = onWorkbook.mock.calls[0]![0] as XlsformEditorWorkbook;
    expect(["lima_p", "canete", "cusco_p"].map((c) => celda(escrito, c, "dep"))).toEqual(["cusco", "cusco", "cusco"]);
  });
  it('"Todas a la vez" abre la matriz completa', () => {
    montar("prov", { dep: "lima" });
    pulsar([...host.querySelectorAll('[role="radio"], [role="tab"], button')].find((b) => b.textContent?.trim() === "Todas a la vez"), "Todas a la vez");
    expect(host.querySelector("table.xcf-mx")).toBeTruthy();
  });
});

describe("marcadas en otra pregunta", () => {
  it("muestra lo marcado y sólo deja cambiar qué se muestra siempre, en la expresión", () => {
    const onWorkbook = montar("orden", { usa: ["boletin", "otro"] });
    expect(ven()).toEqual(["boletin", "otro"]);
    expect(host.textContent).not.toContain("Todas a la vez");
    pulsar(fila("web")?.querySelector('[aria-label="Web se muestra siempre"]'), "Siempre de Web");
    const escrito = onWorkbook.mock.calls[0]![0] as XlsformEditorWorkbook;
    expect(filtroEscrito(escrito, "orden")).toBe("selected(${usa}, name) or name = 'web'");
    expect(escrito.choices).toBe(wb.choices);
  });
});

describe("por opción", () => {
  const boton = (codigo: string, texto: string) =>
    [...(fila(codigo)?.querySelectorAll<HTMLButtonElement>(".xcf-cond-op__resps button") ?? [])].find((b) => b.textContent === texto);
  const siempre = (codigo: string) => fila(codigo)?.querySelector<HTMLElement>("[role='switch'][aria-label$='se muestra siempre']");

  it("cada opción dice qué pregunta la habilita y con qué respuestas; sumar una escribe el filtro compacto", () => {
    const onWorkbook = montar("apoyo", { trabaja: "1", estudia: "2" });
    expect(fila("horario")?.querySelector("select")?.value).toBe("trabaja");
    expect(boton("horario", "Sí")?.getAttribute("aria-pressed")).toBe("true");
    expect(boton("horario", "Sí")?.classList.contains("is-cumple")).toBe(true);
    expect(ven()).toEqual(["horario", "ninguno"]);
    pulsar(boton("horario", "No"), "sumar Trabaja: No");
    expect(celda(onWorkbook.mock.calls[0]![0] as XlsformEditorWorkbook, "horario", "filter_trabaja")).toBe("1 2");
  });

  it("la única respuesta de una opción no se quita: el filtro no deja de depender de ella", () => {
    const onWorkbook = montar("apoyo", { trabaja: "1", estudia: "2" });
    pulsar(boton("horario", "Sí"), "quitar la única");
    expect(onWorkbook).not.toHaveBeenCalled();
  });

  it("apagar Siempre pone la opción con una condición y el filtro sigue dependiendo de las respuestas (H3)", () => {
    const onWorkbook = montar("apoyo", { trabaja: "1", estudia: "2" });
    pulsar(siempre("ninguno"), "Siempre de Ninguno");
    const escrito = onWorkbook.mock.calls[0]![0] as XlsformEditorWorkbook;
    expect(celda(escrito, "ninguno", "filter_trabaja")).toBe("1");
    expect(filtroEscrito(escrito, "apoyo")).toBe("selected(filter_trabaja, ${trabaja}) or selected(filter_estudia, ${estudia})");
  });

  it("en la forma directa apagar Siempre y cambiar de pregunta reescriben la expresión, sin columnas (H3)", () => {
    const candidatas: PreguntaElegible[] = [
      { name: "trabaja", titulo: "¿Trabaja?", baseType: "select_one", lista: "sino" },
      { name: "estudia", titulo: "¿Estudia?", baseType: "select_one", lista: "sino" },
    ];
    const onWorkbook = montar("actividad", { trabaja: "1" }, vi.fn(), candidatas);
    pulsar(siempre("1"), "Siempre de Ninguna");
    const apagado = onWorkbook.mock.calls[0]![0] as XlsformEditorWorkbook;
    expect(filtroEscrito(apagado, "actividad")).toBe("(name = '1' and ${trabaja} = '1') or (name = '2' and ${trabaja} = '1')");
    expect(apagado.choices).toBe(wb.choices);
    const select = fila("2")?.querySelector<HTMLSelectElement>("select");
    expect([...(select?.options ?? [])].map((o) => o.value)).toEqual(["trabaja", "estudia"]);
    act(() => { select!.value = "estudia"; select!.dispatchEvent(new Event("change", { bubbles: true })); });
    const cambiado = onWorkbook.mock.calls[1]![0] as XlsformEditorWorkbook;
    expect(filtroEscrito(cambiado, "actividad")).toBe("name = '1' or (name = '2' and ${estudia} = '1')");
    const relectura = analizarFiltro({ structure: parseBuilderStructure(cambiado.survey), choices: cambiado.choices }, filaDe("actividad"))!;
    expect(relectura.tipo).toBe("opcion");
  });
});

describe("subconjunto fijo y comparación numérica", () => {
  it("el interruptor de una opción fija la muestra u oculta", () => {
    const onWorkbook = montar("pais");
    expect(ven()).toEqual(["per", "ven"]);
    pulsar(fila("chl")?.querySelector('[aria-label="Chile se muestra"]'), "Chile");
    expect(celda(onWorkbook.mock.calls[0]![0], "chl", "frecuente")).toBe("si");
  });
  it("el número de cada opción se escribe en su columna", () => {
    const onWorkbook = montar("programa", { edad: "25" });
    expect(ven()).toEqual(["jovenes"]);
    const input = fila("adultos")?.querySelector<HTMLInputElement>("input");
    expect(input?.value).toBe("30");
    act(() => {
      const fijar = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      fijar.call(input, "21");
      input!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(celda(onWorkbook.mock.calls.at(-1)![0], "adultos", "edad_min")).toBe("21");
  });
});

describe("expresión escrita a mano", () => {
  it("se lee, con su frase y la expresión, y no tiene controles", () => {
    montar("medio_lima", { dep: "lima" });
    expect(host.querySelector(".xfz-expr")?.textContent).toBe("(${dep} = 'lima' and (name = 'boletin' or name = 'web'))");
    expect(ven()).toEqual(["boletin", "web"]);
    expect(host.querySelectorAll('.xfz-ops [role="switch"]').length).toBe(0);
  });
});

describe("cascada cuya pregunta anterior es de opción múltiple", () => {
  const wbM: XlsformEditorWorkbook = {
    survey: {
      columns: ["type", "name", "label", "choice_filter"],
      rows: [
        ["select_multiple region", "regiones", "¿En qué regiones trabaja?", ""],
        ["select_one ciudad", "ciudad", "¿En qué ciudad vive?", "selected(${regiones}, region)"],
      ],
    },
    choices: {
      columns: ["list_name", "name", "label", "region"],
      rows: [
        ["region", "norte", "Norte", ""], ["region", "sur", "Sur", ""],
        ["ciudad", "piura", "Piura", "norte"], ["ciudad", "arequipa", "Arequipa", ""],
      ],
    },
    settings: { columns: [], rows: [] },
  };
  const sM = parseBuilderStructure(wbM.survey);
  const aM = analizarFiltro({ structure: sM, choices: wbM.choices }, sM.outline.find((x) => x.name === "ciudad")!.rowIndex)!;
  function montarM(onWorkbook: (w: XlsformEditorWorkbook) => void) {
    let respuestas: Respuestas = { regiones: ["norte"] };
    const pintar = () => act(() => root.render(
      <ZonaEncuestado a={aM} choices={wbM.choices} workbook={wbM} porNombre={mapaPorNombre(sM)} candidatas={[]} respuestas={respuestas}
        onRespuesta={(n, v) => { respuestas = { ...respuestas, [n]: v }; pintar(); }}
        resaltadas={new Set()} destello={false} frase={undefined} onWorkbook={onWorkbook} onAnunciar={() => {}} />,
    ));
    pintar();
  }
  const interruptor = () => fila("arequipa")?.querySelector<HTMLElement>('[role="switch"][aria-label^="Arequipa aparece con"]');

  it("el interruptor asigna a la última respuesta marcada y, si se desmarca, vuelve a la anterior", () => {
    const onWorkbook = vi.fn();
    montarM(onWorkbook);
    expect(interruptor()?.getAttribute("aria-label")).toBe("Arequipa aparece con Norte");
    pulsar(respuesta("Sur"), "marcar Sur");
    expect(interruptor()?.getAttribute("aria-label")).toBe("Arequipa aparece con Sur");
    pulsar(interruptor(), "interruptor de Arequipa");
    expect(celda(onWorkbook.mock.calls[0]![0], "arequipa", "region")).toBe("sur");
    pulsar(respuesta("Sur"), "desmarcar Sur");
    expect(interruptor()?.getAttribute("aria-label")).toBe("Arequipa aparece con Norte");
  });

  it("sin respuestas marcadas los interruptores quedan deshabilitados", () => {
    montarM(vi.fn());
    pulsar(respuesta("Norte"), "desmarcar Norte");
    expect(interruptor()?.hasAttribute("disabled")).toBe(true);
  });
});
