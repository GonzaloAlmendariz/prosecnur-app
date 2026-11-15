// @vitest-environment happy-dom
/**
 * Codificación, Aplicar (segunda pasada, H24): los archivos para entregar a la vista y "Ver qué cambia".
 *
 * - Los archivos van en un menú de la cabecera de la pestaña: al pie de la lista quedaban detrás de todas
 *   las preguntas (15 con RMS) y no se veían sin recorrerla entera.
 * - "Ver qué cambia" abre las respuestas de la pregunta elegida con el código que se les agrega y lleva el
 *   foco a esa tabla: antes solo cambiaba el conmutador y, a 1024, la tabla quedaba bajo el pliegue.
 * - La cabecera de los paneles es de una línea: el título cede con elipsis y las acciones no bajan.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PlanAdaptacion, PlanPregunta } from "../../../api/dashboard";

const espia = vi.hoisted(() => ({ plan: vi.fn(), respuestas: vi.fn() }));

vi.mock("../../../lib/SessionContext", () => ({
  useSession: () => ({ sessionId: "sid-1", refresh: async () => {} }),
}));
vi.mock("../../../api/dashboard", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/dashboard")>()),
  apiCodifPlanAdaptacion: espia.plan,
}));
vi.mock("../../../api/codificacion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/codificacion")>()),
  apiCodifPreguntasAbiertas: () => Promise.reject(new Error("sin lectura de avance en la prueba")),
  apiCodifRespuestas: espia.respuestas,
}));
vi.mock("../useBaseYaCodificada", () => ({ useBaseYaCodificada: () => false }));
vi.mock("../../../hooks/useJob", () => ({ iniciarJobPoll: () => () => undefined }));

const { AdaptarPane } = await import("../AdaptarPane");
const { useAplicarAvisosStore } = await import("../aplicarAvisosStore");

function pregunta(parcial: Partial<PlanPregunta> & Pick<PlanPregunta, "parent">): PlanPregunta {
  return {
    parent_label: "", tipo: "text", modo_so: "", text_col: "", nueva_variable: `${parcial.parent}_recod`,
    n_grupos: 1, n_codigos_nuevos: 1, n_codigos_reutilizados: 0, n_respuestas_afectadas: 3,
    codigos_nuevos: [{ codigo: "1", etiqueta: "Menor de 25", n_respuestas: 3 }], codigos_reutilizados: [], bridge_soportado: true, ...parcial,
  };
}

// Quince preguntas, como RMS: los archivos no pueden depender de recorrer la lista.
const PLAN: PlanAdaptacion = {
  ok: true,
  preguntas: Array.from({ length: 15 }, (_, i) => pregunta({ parent: `p${i + 1}`, parent_label: `Pregunta ${i + 1}` })),
  totales: { n_preguntas: 15, n_variables_nuevas: 15, n_codigos_nuevos: 15, n_codigos_reutilizados: 0 },
  respuestas_cambiaron: false,
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  espia.plan.mockReset();
  espia.respuestas.mockReset();
  useAplicarAvisosStore.getState().reset();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

async function montar() {
  await act(async () => {
    root.render(<AdaptarPane base="egresados" onBackToCodificar={() => undefined} />);
  });
}

const boton = (rotulo: string) =>
  Array.from(host.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent?.trim() === rotulo) ?? null;
const detalle = () => host.querySelector<HTMLElement>("section.pulso-aplicar-panel--detalle");

describe("Aplicar: archivos para entregar", () => {
  it("van en un menú de la cabecera de la pestaña, no al pie de la lista de preguntas", async () => {
    espia.plan.mockResolvedValue(PLAN);
    await montar();
    const menu = host.querySelector('[data-testid="codificacion-aplicar-archivos-menu"]');
    expect(menu?.closest(".pulso-cabecera-pestana")).not.toBeNull();
    const disparador = menu?.querySelector("button");
    expect(disparador?.getAttribute("aria-label")).toBe("Archivos para entregar");
    expect(disparador?.textContent?.trim()).toBe("Archivos");
    // Nada de archivos en el cuerpo del panel de preguntas.
    expect(host.querySelector(".pulso-aplicar-cuerpo")?.textContent).not.toContain("Archivos para entregar");
    expect(host.querySelector(".pulso-aplicar-salidas")).toBeNull();

    await act(async () => { disparador?.click(); });
    const items = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menu"] [role="menuitem"]'));
    expect(items.map((b) => b.textContent)).toEqual(["Matriz de codificaciónExcel", "Registro de codificaciónExcel", "RespaldoJSON"]);
    expect(items.every((b) => !b.disabled)).toBe(true);
  });

  it("se usa con teclado: el foco entra al primer ítem, las flechas, Inicio y Fin recorren y Esc vuelve al disparador (QA 5, H2)", async () => {
    espia.plan.mockResolvedValue(PLAN);
    await montar();
    const disparador = host.querySelector<HTMLButtonElement>('[data-testid="codificacion-aplicar-archivos-menu"] button');
    disparador?.focus();
    await act(async () => { disparador?.click(); });
    const items = () => Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menu"] [role="menuitem"]'));
    const tecla = async (key: string) => {
      await act(async () => {
        (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      });
    };
    expect(document.activeElement).toBe(items()[0]);
    await tecla("ArrowDown");
    expect(document.activeElement).toBe(items()[1]);
    await tecla("End");
    expect(document.activeElement).toBe(items()[2]);
    await tecla("ArrowDown");
    expect(document.activeElement).toBe(items()[0]);
    await tecla("ArrowUp");
    expect(document.activeElement).toBe(items()[2]);
    await tecla("Home");
    expect(document.activeElement).toBe(items()[0]);
    await tecla("Escape");
    expect(document.activeElement).toBe(disparador);
  });

  it("también está mientras se lee el plan: no depende de él", async () => {
    espia.plan.mockImplementation(() => new Promise(() => undefined));
    await montar();
    expect(host.querySelector('.pulso-cabecera-pestana [data-testid="codificacion-aplicar-archivos-menu"]')).not.toBeNull();
  });
});

describe('Aplicar: "Ver qué cambia"', () => {
  it("abre las respuestas de la pregunta elegida con lo que hoy tiene la base y lo que se agrega, y lleva el foco a la tabla", async () => {
    espia.plan.mockResolvedValue(PLAN);
    espia.respuestas.mockResolvedValue({
      ok: true,
      parent: "p1",
      respuestas: [{ texto_normalizado: "22", texto: "22", variantes: 1, frecuencia: 3, uuids: [] }],
      grupos: [{ id: "g1", codigo: "1", etiqueta: "Menor de 25", respuestas: ["22"] }],
    });
    await montar();
    await act(async () => { boton("Ver qué cambia")?.click(); });
    await act(async () => { await Promise.resolve(); });

    const tabla = detalle()?.querySelector<HTMLElement>(".pulso-aplicar-respuestas-tabla");
    expect(tabla).not.toBeNull();
    expect(Array.from(tabla?.querySelectorAll('[role="columnheader"]') ?? []).map((c) => c.textContent)).toEqual(["Hoy en la base", "Veces", "Se agrega"]);
    const fila = tabla?.querySelector('.pulso-aplicar-codigos-cuerpo > [role="row"]');
    expect(fila?.classList.contains("pulso-aplicar-respuesta")).toBe(true);
    expect(document.activeElement).toBe(tabla);

    // Volver a Códigos a mano y otra vez a Respuestas no roba el foco: el pedido ya se atendió.
    const radios = Array.from(detalle()?.querySelectorAll<HTMLElement>('[role="radio"]') ?? []);
    await act(async () => { radios[0]?.click(); });
    (document.body as HTMLElement).focus();
    await act(async () => { radios[1]?.click(); });
    await act(async () => { await Promise.resolve(); });
    expect(document.activeElement).not.toBe(detalle()?.querySelector(".pulso-aplicar-respuestas-tabla"));
  });
});

describe("Aplicar: cabecera de los paneles", () => {
  it("el título lleva su elipsis y su title; la hoja impide que las acciones bajen a otra línea", async () => {
    espia.plan.mockResolvedValue(PLAN);
    await montar();
    const titulo = detalle()?.querySelector(".pulso-panel-title .pulso-aplicar-panel-titulo");
    expect(titulo?.getAttribute("title")).toBe("Pregunta 1");
    const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "aplicar.css"), "utf8");
    const regla = (selector: string) => hoja.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
    expect(regla(".pulso-aplicar-panel > .pulso-panel-header")).toMatch(/flex-wrap:\s*nowrap/);
    expect(regla(".pulso-aplicar-panel > .pulso-panel-header > .pulso-panel-actions")).toMatch(/flex:\s*none/);
    expect(regla(".pulso-aplicar-panel-titulo")).toMatch(/text-overflow:\s*ellipsis/);
  });
});

describe("Aplicar con la ventana baja: un solo dueño de scroll (QA 5, H4)", () => {
  it("la pantalla desplaza, los paneles toman su alto natural y la cabecera con Aplicar queda pegada arriba", () => {
    const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "aplicar.css"), "utf8");
    const inicio = hoja.indexOf("@media (max-height: 680px)");
    expect(inicio).toBeGreaterThan(-1);
    const bloque = hoja.slice(inicio, hoja.indexOf("\n}\n", inicio));
    expect(bloque).toMatch(/\.pulso-aplicar > \.pulso-cabecera-pestana\s*\{[^}]*position:\s*sticky/);
    expect(bloque).toMatch(/\.pulso-aplicar \.pulso-aplicar-cuerpo,[^{]*\{[^}]*max-block-size:\s*none;[^}]*overflow:\s*visible/);
    expect(bloque).toMatch(/scroll-margin-block-start/);
  });
});
