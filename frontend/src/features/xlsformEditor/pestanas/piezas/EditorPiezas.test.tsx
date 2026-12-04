// @vitest-environment happy-dom
// El lienzo sigue a la fila cuando esta cambia por fuera del armador (deshacer o rehacer del libro, otra edición),
// hallazgo del verificador, 2026-12-03: el lienzo mostraba B con la fila en A y la siguiente pieza reescribía B.
// Se monta en StrictMode como la app en desarrollo: el primer arreglo mutaba una ref en el render y fallaba ahí.
import { StrictMode, act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { BuilderNode } from "../../types";
import { EditorCalculoPiezas, EditorRestriccionPiezas } from "./EditorPiezas";
import { modelo } from "./modelo";
import type { ClavePieza, ContextoArmador, Nodo, PreguntaArmador, Restriccion } from "./tipos";
import { ArmadorPiezas } from "./ui/ArmadorPiezas";
import * as op from "./ui/operaciones";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

const pregunta = (campos: Partial<BuilderNode>): BuilderNode =>
  ({ rowIndex: 3, depth: 0, kind: "question", label: "Edad", name: "edad", sectionId: "", typeInfo: { raw: "integer", base: "integer", listName: "" },
    required: false, relevant: "", constraint: "", calculation: "", choiceFilter: "", hint: "", appearance: "", ...campos }) as BuilderNode;
const expresion = () => host.querySelector(".editor-piezas__codigo code")?.textContent ?? "";

describe("el armador sigue a la fila cuando cambia por fuera", () => {
  test("Restricciones: deshacer el libro vuelve a pintar el lienzo con la regla de la fila", () => {
    const escrituras: string[] = [];
    const pintar = (constraint: string) => act(() => root.render(<StrictMode>
      <EditorRestriccionPiezas key="fila-3" node={pregunta({ constraint })} structure={null} catalogs={[]} editorTexto={<p>texto</p>} onCampo={(_c, v) => escrituras.push(v)} />
    </StrictMode>));
    pintar(". > 5");
    expect(expresion()).toBe(". > 5");
    pintar(". > 10");
    expect(expresion()).toBe(". > 10");
    expect(escrituras).toEqual([]);
  });

  test("Restricciones: una regla externa que no se abre como piezas pasa a texto", () => {
    const pintar = (constraint: string) => act(() => root.render(<StrictMode>
      <EditorRestriccionPiezas key="fila-3" node={pregunta({ constraint })} structure={null} catalogs={[]} editorTexto={<p>texto</p>} onCampo={() => undefined} />
    </StrictMode>));
    pintar(". > 5");
    pintar("regex(., '^(10|20)[0-9]{9}$')");
    expect(host.querySelector(".editor-piezas--texto")).not.toBeNull();
  });

  test("Cálculos: deshacer el libro vuelve a pintar el lienzo con la fórmula de la fila", () => {
    const calculo = (calculation: string) => pregunta({ kind: "calculate", name: "total", typeInfo: { raw: "calculate", base: "calculate", listName: "" }, calculation });
    const pintar = (calculation: string) => act(() => root.render(<StrictMode>
      <EditorCalculoPiezas key="fila-3" node={calculo(calculation)} structure={null} catalogs={[]} editorTexto={<p>texto</p>} enTexto={false} onTexto={() => undefined} onBorrador={() => undefined} onCampo={() => undefined} />
    </StrictMode>));
    pintar("round(5, 1)");
    expect(expresion()).toBe("round(5, 1)");
    pintar("round(7, 1)");
    expect(expresion()).toBe("round(7, 1)");
  });
});

const preg = (nombre: string, tipo: string, extra: Partial<PreguntaArmador> = {}): PreguntaArmador =>
  ({ nombre, enunciado: nombre, tipo, repeticion: null, ...extra });
const base = {
  preguntas: [preg("sexo", "select_one", { lista: "sx" }), preg("servicios", "select_multiple", { lista: "sv" }), preg("nacimiento", "date"),
    preg("ingreso", "integer"), preg("gasto", "integer"), preg("edad_m", "integer", { repeticion: "miembros" })],
  opcionesDe: (l: string) => (l === "sx" ? [{ nombre: "1", rotulo: "Mujer" }, { nombre: "2", rotulo: "Hombre" }] : [{ nombre: "agua", rotulo: "Agua" }]),
  repeticiones: { miembros: "Miembros del hogar" },
};
const ctxR: ContextoArmador = { ...base, modo: "restriccion", actual: preg("total", "integer") };
const ctxRVarias: ContextoArmador = { ...base, modo: "restriccion", actual: preg("motivos", "select_multiple", { lista: "sv" }) };
const ctxC: ContextoArmador = { ...base, modo: "calculo", actual: preg("indice", "calculate") };

describe("lo que falta incluye los desplegables y selectores sin elegir", () => {
  // Inventario E1 (2026-12-03): con estas piezas recién puestas la expresión no se escribe y el aviso no aparecía.
  const CALCULO: ClavePieza[] = ["promedio", "sumaP", "equivale", "contar", "opcionN", "textoOp", "sumaV", "cuantasV", "mayorV", "menorV", "enVuelta", "edad"];
  const RESTRICCION: ClavePieza[] = ["distinta", "sumaIgual", "esOpcion", "incluye", "sola"];
  test.each([...CALCULO.map((k) => [k, "calculo"] as const), ...RESTRICCION.map((k) => [k, "restriccion"] as const)])("%s (%s)", (k, modo) => {
    const ctx = modo === "calculo" ? ctxC : k === "incluye" || k === "sola" ? ctxRVarias : ctxR;
    const n = modelo.crear(k, ctx);
    const raices = modo === "calculo" ? { expr: n } : { regla: n };
    const escrita = modo === "calculo" ? modelo.aXlsform(n, ctx) : modelo.escribirRestriccion({ regla: n, cuando: null }, ctx);
    expect(escrita.completa).toBe(false);
    expect(op.faltantes(modelo, raices, modo, false)).toBeGreaterThan(modelo.huecos(n).length);
  });

  test("una pieza completa no cuenta nada", () => {
    const n: Nodo = { k: "contar", pm: "servicios" };
    expect(modelo.aXlsform(n, ctxC).completa).toBe(true);
    expect(op.faltantes(modelo, { expr: n }, "calculo", false)).toBe(0);
  });
});

function Arnes({ inicial, ctx }: { inicial: Nodo; ctx: ContextoArmador }) {
  const [v, setV] = useState<Nodo | null>(inicial);
  const [r, setR] = useState<Restriccion>({ regla: inicial, cuando: null });
  return ctx.modo === "calculo"
    ? <ArmadorPiezas modelo={modelo} ctx={ctx} modo="calculo" valor={v} onCambio={setV} />
    : <ArmadorPiezas modelo={modelo} ctx={ctx} modo="restriccion" valor={r} onCambio={setR} />;
}

describe("campos de las piezas", () => {
  test("los textos vacíos de la tabla externa dicen qué va, sin sugerir un valor", () => {
    act(() => root.render(<StrictMode><Arnes key="tabla" inicial={modelo.crear("tabla", ctxC)} ctx={ctxC} /></StrictMode>));
    const campos = Array.from(host.querySelectorAll<HTMLInputElement>(".pz input.txt"));
    expect(campos.map((c) => [c.placeholder, c.getAttribute("aria-label"), c.value])).toEqual([
      ["columna", "Columna", ""], ["tabla", "Tabla", ""], ["clave", "Clave", ""],
    ]);
    expect(host.querySelector(".chip--aviso")?.textContent).toBe("Faltan 4 por completar, ir al primero");
  });

  test("el separador y un texto suelto también llevan marcador", () => {
    act(() => root.render(<StrictMode><Arnes key="juntarV" inicial={modelo.crear("juntarV", ctxC)} ctx={ctxC} /></StrictMode>));
    expect(host.querySelector<HTMLInputElement>(".pz input.txt")?.placeholder).toBe("separador");
    act(() => root.render(<StrictMode><Arnes key="txt" inicial={modelo.crear("txt", ctxC)} ctx={ctxC} /></StrictMode>));
    expect(host.querySelector<HTMLInputElement>(".pz input.txt")?.placeholder).toBe("texto");
  });

  test("un selector de preguntas vacío dice \"Elegir preguntas\", sin un 0 delante", () => {
    act(() => root.render(<StrictMode><Arnes key="distinta" inicial={modelo.crear("distinta", ctxR)} ctx={ctxR} /></StrictMode>));
    const multi = host.querySelector('[data-multi="regla.ps"]');
    expect(multi?.textContent).toBe("Elegir preguntas");
    expect(host.querySelector('[data-camino="regla"]')?.textContent).not.toMatch(/\b0\b/);
    act(() => root.render(<StrictMode><Arnes key="promedio" inicial={modelo.crear("promedio", ctxC)} ctx={ctxC} /></StrictMode>));
    expect(host.querySelector('[data-multi="expr.ps"]')?.textContent).toBe("Elegir preguntas");
    expect(host.querySelector('[data-multi="expr.eq.0.ops"]')?.textContent).toBe("Elegir opciones");
  });
});

describe("mensaje y avisos de la pestaña", () => {
  const restriccion = (campos: Partial<BuilderNode>, onCampo: (c: string, v: string) => void = () => undefined) =>
    act(() => root.render(<StrictMode>
      <EditorRestriccionPiezas key="fila-3" node={pregunta(campos)} structure={null} catalogs={[]} editorTexto={<p>texto</p>} onCampo={onCampo} />
    </StrictMode>));

  test("el mensaje es un área de texto que crece, sin sugerencia, y conserva lo escrito", () => {
    const escrituras: [string, string][] = [];
    restriccion({ constraint: ". > 5", constraint_message: "La edad debe ser mayor que 5 años; si la persona no recuerda, registrar la edad aproximada." }, (c, v) => escrituras.push([c, v]));
    const area = host.querySelector<HTMLTextAreaElement>(".editor-piezas__mensaje textarea");
    expect(area).not.toBeNull();
    expect(area?.value).toBe("La edad debe ser mayor que 5 años; si la persona no recuerda, registrar la edad aproximada.");
    expect(area?.placeholder).toBe("");
    expect(host.querySelector(".editor-piezas__mensaje input")).toBeNull();
    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
    act(() => { area?.focus(); set?.call(area, "Otro mensaje "); area?.dispatchEvent(new Event("input", { bubbles: true })); });
    act(() => { area?.blur(); });
    expect(escrituras.at(-1)).toEqual(["constraint_message", "Otro mensaje"]);
  });

  test("Restricciones: una regla con comillas tipográficas avisa que se guardará con rectas", () => {
    restriccion({ constraint: ". != \u2018a\u2019" });
    expect(host.querySelector(".editor-piezas--texto")).toBeNull();
    expect(host.querySelector(".xfp-aviso")?.textContent).toBe("La regla guardada tiene comillas tipográficas: al guardarla de nuevo queda con comillas rectas.");
    restriccion({ constraint: ". != 'a'" });
    expect(host.querySelector(".xfp-aviso")).toBeNull();
  });

  test("Cálculos: una fórmula con comillas tipográficas avisa lo mismo", () => {
    const calculo = (calculation: string) => act(() => root.render(<StrictMode>
      <EditorCalculoPiezas key="fila-3" node={pregunta({ kind: "calculate", name: "total", typeInfo: { raw: "calculate", base: "calculate", listName: "" }, calculation })}
        structure={null} catalogs={[]} editorTexto={<p>texto</p>} enTexto={false} onTexto={() => undefined} onBorrador={() => undefined} onCampo={() => undefined} />
    </StrictMode>));
    calculo("concat(\u2018a\u2019, \u2018b\u2019)");
    expect(host.querySelector(".editor-piezas--texto")).toBeNull();
    expect(host.querySelector(".xfp-aviso")?.textContent).toBe("La fórmula guardada tiene comillas tipográficas: al guardarla de nuevo queda con comillas rectas.");
  });
});
