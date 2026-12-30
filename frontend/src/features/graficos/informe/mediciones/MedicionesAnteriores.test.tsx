// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mediciones, VistaMediciones } from "../../../../api/graficosMediciones";

const api = vi.hoisted(() => ({ get: vi.fn(), guardar: vi.fn() }));
vi.mock("../../../../api/graficosMediciones", async (original) => ({ ...(await original<object>()), getMediciones: api.get, guardarMediciones: api.guardar }));

import { MedicionesAnteriores } from "./MedicionesAnteriores";
import { usePlanStore } from "../../store";
import { useToasterStore } from "../../../../components/toasterStore";

const base = (): VistaMediciones => ({
  rotulo_actual: "2026",
  publicos: [{ clave: "b|p=1", rotulo: "Estudiantes", total: false, casos: 100, visible: true }],
  preguntas: [{ id: "q1", variable: "p1", corte: "4", indicador: "", rotulo: "", existe: true, actuales: [{ publico: "b|p=1", valor: 61, n: 98 }] }],
  anteriores: [{ id: "m1", rotulo: "2025", origen: "escrita", fuente: "", detalles: { q1: { opciones: 5 } }, cifras: [{ pregunta: "q1", publico: "b|p=1", valor: 70, n: null, opciones: null }], leidas: [], sin_publico: 0,
    estados: [{ pregunta: "q1", estado: "no_comparable", avisos: ["Escala de 5 opciones en esa medición y de 4 en la actual."], se_dibuja: false }] }],
  candidatas: [{ variable: "p1", rotulo: "Satisfacción", tipo: "una", bases: ["b"], ponderada: false, corte_sugerido: "4", opciones: [{ codigo: "3", rotulo: "Satisfecho", sustantiva: true }, { codigo: "4", rotulo: "Muy satisfecho", sustantiva: true }] }],
  bases_del_estudio: ["b"],
});

let caja: HTMLElement;
let raiz: Root;
const montar = async (v: VistaMediciones) => {
  api.get.mockResolvedValue(v);
  api.guardar.mockImplementation(async () => v);
  await act(async () => { raiz.render(<MemoryRouter initialEntries={["/graficos?pestana=informe&foco=mediciones"]}><MedicionesAnteriores /></MemoryRouter>); });
};
const boton = (t: string) => [...caja.querySelectorAll("button")].find((b) => b.textContent?.includes(t))!;
const enviado = (): Mediciones => api.guardar.mock.calls.at(-1)![0] as Mediciones;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  caja = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(caja);
  vi.clearAllMocks();
  useToasterStore.getState().limpiar();
});
afterEach(() => { act(() => raiz.unmount()); caja.remove(); });

describe("Mediciones anteriores", () => {
  it("sin preguntas ofrece agregarlas", async () => {
    await montar({ ...base(), preguntas: [], anteriores: [] });
    expect(caja.textContent).toContain("Sin preguntas para comparar");
    expect(boton("Agregar pregunta").disabled).toBe(false);
  });

  it("dice por qué no se compara y deja mostrarla", async () => {
    await montar(base());
    expect(caja.textContent).toContain("Escala de 5 opciones en esa medición y de 4 en la actual. Su resultado no se dibuja.");
    const interruptor = caja.querySelector<HTMLButtonElement>(".pulso-mediciones-aviso [role=switch]")!;
    expect(interruptor.getAttribute("aria-checked")).toBe("false");
    await act(async () => { interruptor.click(); });
    expect(enviado().anteriores[0].detalles.q1).toEqual({ opciones: 5, mostrar: true });
  });

  it("muestra con qué texto y con qué respuestas se preguntó en cada medición", async () => {
    const v = base(); v.anteriores[0].detalles.q1 = { opciones: 4, texto: "Satisfacción general", respuestas: { "4": "Totalmente satisfecho" } };
    await montar(v);
    const lista = caja.querySelector(".pulso-mediciones-comparadas")!.textContent!;
    expect(lista).toContain('Satisfacción general4 opciones, respuesta: "Totalmente satisfecho"');
    expect(lista).toContain('2026Satisfacción2 opciones, respuesta: "Muy satisfecho"');
  });

  it("guarda la cifra al salir de la celda y no la guarda si no se entiende", async () => {
    await montar(base());
    const celda = caja.querySelector<HTMLInputElement>('input[aria-label="Estudiantes, 2025"]')!;
    const escribir = async (t: string) => { await act(async () => {
      celda.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(celda, t);
      celda.dispatchEvent(new Event("input", { bubbles: true }));
    }); await act(async () => { celda.blur(); }); };
    await escribir("170");
    expect(api.guardar).not.toHaveBeenCalled();
    expect(celda.getAttribute("aria-invalid")).toBe("true");
    await escribir("72,5");
    expect(enviado().anteriores[0].cifras[0].valor).toBe(72.5);
  });

  it("dos cambios seguidos llegan juntos: el segundo no pisa al primero", async () => {
    await montar(base());
    const [a, b] = [...caja.querySelectorAll<HTMLButtonElement>(".pulso-mediciones-respuestas [role=switch]")];
    await act(async () => { a.click(); b.click(); });
    // Se agregó "Satisfecho" y, sobre lo guardado, se cambió "Muy satisfecho": ninguna petición vuelve a la escala inicial con la cifra escrita.
    expect(api.guardar).toHaveBeenCalledTimes(2);
    expect(enviado().anteriores[0].cifras).toEqual([]);
  });

  it("dos respuestas pulsadas antes de guardar cuentan las dos", async () => {
    await montar(base());
    const [satisfecho, muySatisfecho] = [...caja.querySelectorAll<HTMLButtonElement>(".pulso-mediciones-respuestas [role=switch]")];
    await act(async () => { satisfecho.click(); muySatisfecho.click(); });
    expect(enviado().preguntas[0].corte).toBe("3");
  });

  it("Deshacer deja de ofrecerse cuando hay otro cambio, para no borrarlo", async () => {
    await montar(base());
    const deshacer = () => useToasterStore.getState().toasts.filter((t) => t.accion);
    const respuesta = () => caja.querySelector<HTMLButtonElement>(".pulso-mediciones-respuestas [role=switch]")!;
    await act(async () => { respuesta().click(); });
    expect(deshacer()).toHaveLength(1);
    await act(async () => { caja.querySelector<HTMLButtonElement>(".pulso-mediciones-aviso [role=switch]")!.click(); });
    expect(deshacer()).toHaveLength(0);
  });

  it("crea la lámina con la pregunta y sus respuestas", async () => {
    await montar(base());
    const n = usePlanStore.getState().plan.slides.length;
    await act(async () => { boton("Crear lámina").click(); });
    const slides = usePlanStore.getState().plan.slides;
    expect(slides).toHaveLength(n + 1);
    expect(slides.at(-1)!.payload).toMatchObject({ titulo: "Satisfacción", grafico: { graficador: "p_sintesis_anios", args: { vars: ["p1"], corte: "4" } } });
  });
});
