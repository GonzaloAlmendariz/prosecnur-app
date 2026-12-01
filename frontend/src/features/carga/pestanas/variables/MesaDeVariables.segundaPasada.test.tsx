// @vitest-environment happy-dom
// Segunda pasada de Procesamiento, C-02 y C-13: Anexar columnas es un panel
// lateral direccionable, las calculadas se crean y se editan en Analítica,
// Indicadores (ADR 0153 §3), las columnas vacías llevan "Sin datos" y quedan fuera
// por defecto, el origen va en una columna y sin variables hay un solo vacío.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { BaseVariables } from "../../../../api/baseVariables";
import type { ControlVariablesBase } from "../../variablesBase/useVariablesBase";
import { MesaDeVariables } from "./MesaDeVariables";

vi.mock("../../../../api/codigosObservados", async (original) => ({
  ...(await original<typeof import("../../../../api/codigosObservados")>()),
  getCodigosObservados: async (base: string, variable: string) => ({
    base, variable, tipo: "numerica", n_validos: 120, n_sin_dato: 0, truncado: false,
    codigos: [{ codigo: "18", etiqueta: "", n: 70 }, { codigo: "19", etiqueta: "", n: 50 }],
  }),
}));

const columna = (name: string, n_validos: number) => ({ name, label: name, tipo: "decimal" as const, opciones: [], n_validos, declarada: false });

function datos(extras: BaseVariables["extras"]): BaseVariables {
  return { base: "default", ya_codificada: false, extras, calculadas: [], retiradas: [], retiradas_pendientes: [], avisos: [] };
}

function control(d: BaseVariables): ControlVariablesBase {
  return {
    estado: {
      carga: { tipo: "listo", datos: d },
      catalogo: { tipo: "listo", variables: [{ name: "P1", label: "Pregunta uno", seccion: "" }] },
      resumenes: {},
      ocupado: "",
      mensaje: null,
    },
    declarar: async () => true,
    guardarCalculada: async () => true,
    quitarCalculada: async () => undefined,
    marcarCodificada: async () => undefined,
    recargar: async () => undefined,
  };
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function pintar(d: BaseVariables, entrada = "/carga?pestana=variables") {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[entrada]}>
        <MesaDeVariables control={control(d)} base="default" bases={[]} onCambiarBase={() => undefined} cambiandoBase={false} />
      </MemoryRouter>,
    );
  });
}

const CON_VACIAS = datos([columna("A1_rec", 0), columna("A2_rec", 0), columna("edad", 120)]);

describe("Variables, segunda pasada", () => {
  test("ADR 0153: Carga no crea calculadas; Nuevo indicador enlaza a Analítica, Indicadores", async () => {
    await pintar(CON_VACIAS, "/carga?pestana=variables&panel=calculada");
    expect(document.querySelector('[data-pulso-panel="calculada"]')).toBeNull();
    expect([...host.querySelectorAll("button")].some((b) => b.textContent?.includes("Nueva variable calculada"))).toBe(false);
    const nuevo = [...host.querySelectorAll("a")].find((a) => a.textContent?.includes("Nuevo indicador"));
    expect(nuevo?.getAttribute("href")).toBe("/analitica?pestana=indicadores&panel=nuevo-indicador");
  });

  test("ADR 0153: la calculada de un indicador se edita en su constructor y no se quita desde Carga", async () => {
    const calculada = (nombre: string, indicador?: string) => ({
      nombre, etiqueta: nombre, regla: indicador ? "indicador" as const : "alguna" as const, indicador,
      variables: ["P1"], codigos: ["1"], mapa: {}, escala: [],
    });
    await pintar({ ...datos([]), calculadas: [calculada("ind_satisfaccion", "satisfaccion")] });
    const pie = host.querySelector(".pulso-panel-de-mesa--inspector");
    const editar = [...(pie?.querySelectorAll("a") ?? [])].find((a) => a.textContent?.includes("Editar en Indicadores"));
    expect(editar?.getAttribute("href")).toBe("/analitica?pestana=indicadores&panel=constructor-indicador&foco=satisfaccion");
    expect([...(pie?.querySelectorAll("button") ?? [])].some((b) => b.textContent?.includes("Quitar"))).toBe(false);
    expect(pie?.textContent).toContain("Numérica");
    act(() => root.unmount());
    root = createRoot(host);
    // Sin indicador dueño todavía (proyecto sin migrar): la pestaña Indicadores, y Quitar sigue.
    await pintar({ ...datos([]), calculadas: [calculada("recurrio")] });
    const pie2 = host.querySelector(".pulso-panel-de-mesa--inspector");
    const editar2 = [...(pie2?.querySelectorAll("a") ?? [])].find((a) => a.textContent?.includes("Editar en Indicadores"));
    expect(editar2?.getAttribute("href")).toBe("/analitica?pestana=indicadores");
    expect([...(pie2?.querySelectorAll("button") ?? [])].some((b) => b.textContent?.includes("Quitar"))).toBe(true);
  });

  test("C-02: ?panel=anexar-columnas abre Anexar columnas con zona de arrastre y Anexar deshabilitado con su motivo", async () => {
    await pintar(CON_VACIAS, "/carga?pestana=variables&panel=anexar-columnas");
    const panel = document.querySelector<HTMLElement>('[data-pulso-panel="anexar-columnas"]');
    expect(panel?.classList.contains("pulso-sideover")).toBe(true);
    expect(panel?.querySelector("h2")?.textContent).toBe("Anexar columnas");
    expect(panel?.querySelector(".pulso-vb-zona")?.textContent).toContain("Arrástralo aquí");
    expect([...(panel?.querySelectorAll("button") ?? [])].some((b) => b.textContent === "Elegir archivo")).toBe(true);
    const anexar = [...(panel?.querySelectorAll("button") ?? [])].find((b) => b.textContent?.startsWith("Anexar"));
    expect(anexar?.disabled).toBe(true);
    expect(panel?.querySelector("[data-motivo-anexar]")?.textContent).toBe("Elige el archivo con las columnas.");
  });

  test("C-02: Anexar columnas abre su panel por dirección", async () => {
    await pintar(CON_VACIAS);
    expect(document.querySelector('[data-pulso-panel="anexar-columnas"]')).toBeNull();
    const anexar = [...host.querySelectorAll("button")].find((b) => b.textContent?.includes("Anexar columnas"));
    await act(async () => { anexar?.click(); });
    expect(document.querySelector('[data-pulso-panel="anexar-columnas"]')).not.toBeNull();
  });

  test("C-13: las vacías quedan fuera por defecto; al mostrarlas llevan Sin datos y no se incorporan con un cero", async () => {
    await pintar(CON_VACIAS);
    const tabla = host.querySelector('[role="table"]');
    expect(tabla?.textContent).not.toContain("De dónde sale");
    expect(tabla?.textContent).not.toContain("Venía en las respuestas");
    expect(tabla?.querySelectorAll("[data-clave]")).toHaveLength(1);
    expect(tabla?.textContent).toContain("Incorporar la columna");
    expect(tabla?.textContent).not.toContain("Incorporar las 3");
    const filtro = tabla?.querySelector<HTMLButtonElement>('[role="switch"][aria-label="Dejar fuera las vacías"]');
    expect(filtro?.getAttribute("aria-checked")).toBe("true");
    await act(async () => { filtro?.click(); });
    expect(tabla?.querySelectorAll("[data-clave]")).toHaveLength(3);
    expect(tabla?.querySelectorAll(".pulso-variables-sin-datos")).toHaveLength(2);
    expect(tabla?.textContent).toContain("Incorporar las 3");
  });

  test("C-13: el inspector muestra los valores de la columna elegida con conteo y porcentaje", async () => {
    await pintar(CON_VACIAS);
    await act(async () => { await Promise.resolve(); });
    const valores = host.querySelector(".pulso-panel-de-mesa--inspector .pulso-variables-valores");
    expect(valores?.textContent).toContain("70 (58.3 %)");
  });

  test("C-13: si todas están vacías, una fila dice la causa y no hay ficha vacía al lado", async () => {
    await pintar(datos([columna("A1_rec", 0), columna("A2_rec", 0)]));
    expect(host.textContent).toContain("Las 2 columnas por incorporar no tienen datos.");
    expect(host.textContent).not.toContain("Sin variable que mostrar");
    expect(host.textContent).not.toContain("Columnas por incorporar");
  });

  test("C-13: sin variables hay un solo vacío y la ficha no se pinta", async () => {
    await pintar(datos([]));
    expect(host.querySelectorAll("[data-estado-vacio]")).toHaveLength(1);
    expect(host.textContent).not.toContain("Sin variable que mostrar");
    expect(host.textContent).toContain("Codificación de la base");
  });
});
