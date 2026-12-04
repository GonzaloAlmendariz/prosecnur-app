// @vitest-environment happy-dom
// Punto 2 de Gonzalo (2026-12-04): en "la respuesta es menor o igual que [fx total]" la pieza dice que es un cálculo y
// su marca abre un panel con el nombre, la fórmula leída, la expresión y "Abrir en Cálculos".
import { act, StrictMode, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { buildXlsformIndex } from "../../../parsing/buildIndex";
import { contextoDesdeFormulario } from "../contextoFormulario";
import { modelo } from "../modelo";
import type { Restriccion } from "../tipos";
import { ArmadorPiezas } from "./ArmadorPiezas";
import { CalculosContexto, fichaCalculo, type AccesoCalculos } from "./PanelCalculo";
import { HIJOS } from "./__fixtures__/formularioHijos";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { structure } = buildXlsformIndex(HIJOS);
const nodo = (name: string) => structure.outline.find((n) => n.name === name)!;
const ctx = contextoDesdeFormulario(structure, nodo("hijos_total"), [], "restriccion");
const regla: Restriccion = modelo.leerRestriccion(". <= ${total_hijos}", ctx)!;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; });

let abiertos: string[] = [];
function Arnes({ acceso }: { acceso: AccesoCalculos | null }) {
  const [v, setV] = useState(regla);
  return (
    <CalculosContexto.Provider value={acceso}>
      <ArmadorPiezas modelo={modelo} ctx={ctx} modo="restriccion" valor={v} onCambio={setV} />
    </CalculosContexto.Provider>
  );
}
const acceso: AccesoCalculos = { structure, catalogs: [], abrir: (n) => { abiertos.push(n); } };
const montar = (a: AccesoCalculos | null = acceso) => act(() => root.render(<StrictMode><Arnes acceso={a} /></StrictMode>));
const marca = () => document.querySelector<HTMLElement>("[data-marca-calculo]");
const panel = () => document.querySelector<HTMLElement>("[data-panel-calculo]");
const clic = (el: Element) => act(() => { (el as HTMLElement).click(); });
/** El Popover del kit deja el panel montado durante su salida animada (110 ms). */
const esperarSalida = () => act(() => new Promise((r) => setTimeout(r, 160)));

describe("pieza de cálculo en una restricción", () => {
  beforeEach(() => { abiertos = []; });

  test("la regla se lee como piezas y la pieza del total dice cálculo junto a su fx", () => {
    montar();
    const pieza = document.querySelector<HTMLElement>(".pz--calculo");
    expect(pieza).not.toBeNull();
    expect(pieza!.textContent).toContain("cálculo");
    expect(pieza!.querySelector(".marca-calculo .tipo")?.textContent).toBe("fx");
    expect(marca()?.tagName).toBe("BUTTON");
    expect(marca()?.getAttribute("aria-expanded")).toBe("false");
  });

  test("la marca abre el panel con el nombre, la fórmula leída y la expresión; Abrir en Cálculos lleva al cálculo", async () => {
    montar();
    clic(marca()!);
    const p = panel();
    expect(p).not.toBeNull();
    // La semántica de diálogo la pone la primitiva Popover del kit, no el panel.
    expect(p!.closest("[role=dialog]")?.classList.contains("pulso-popover")).toBe(true);
    expect(p!.getAttribute("role")).toBeNull();
    expect(marca()!.getAttribute("aria-expanded")).toBe("true");
    expect(p!.querySelector("strong")?.textContent).toBe("total_hijos");
    const lectura = p!.querySelector(".panel-calculo__lectura")?.textContent ?? "";
    expect(lectura).toBe(fichaCalculo({ structure, catalogs: [] }, modelo, "total_hijos")!.lectura);
    expect(lectura).toContain("Cuántas hijas tiene");
    expect(p!.querySelector(".panel-calculo__codigo code")?.textContent).toBe("${hijas} + ${hijos}");
    // El foco entra al panel, en su acción principal.
    expect(document.activeElement?.textContent).toContain("Abrir en Cálculos");
    clic(p!.querySelector("[data-abrir-calculo]")!);
    expect(abiertos).toEqual(["total_hijos"]);
    await esperarSalida();
    expect(panel()).toBeNull();
  });

  test("Escape cierra el panel, devuelve el foco a la marca y no suelta la pieza del lienzo", async () => {
    montar();
    clic(document.querySelector(".pz--calculo")!);
    expect(document.querySelector(".pz--calculo.pz--elegida")).not.toBeNull();
    clic(marca()!);
    const boton = panel()!.querySelector<HTMLElement>("[data-abrir-calculo]")!;
    act(() => { boton.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    await esperarSalida();
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(marca());
    expect(document.querySelector(".pz--calculo.pz--elegida")).not.toBeNull();
  });

  test("un clic fuera del panel lo cierra; un clic dentro no elige la pieza", async () => {
    montar();
    clic(marca()!);
    clic(panel()!.querySelector(".panel-calculo__lectura")!);
    expect(document.querySelector(".pz--elegida")).toBeNull();
    expect(panel()).not.toBeNull();
    act(() => { document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); });
    await esperarSalida();
    expect(panel()).toBeNull();
  });

  test("sin el formulario (la ayuda, un armador suelto) la marca se ve pero no es un botón", () => {
    montar(null);
    expect(document.querySelector(".pz--calculo")?.textContent).toContain("cálculo");
    expect(marca()).toBeNull();
  });
});
