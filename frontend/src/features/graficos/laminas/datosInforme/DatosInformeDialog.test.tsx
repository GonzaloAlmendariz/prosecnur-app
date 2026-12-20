// @vitest-environment happy-dom
// Mata: el diálogo que no siembra lo guardado, que envía cifras inválidas al motor, que no muestra el error del
// servidor por su mensaje, y el menú Exportar que no ofrece las ediciones guardadas o no pasa la edición elegida.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DatosInformeRespuesta } from "../../../../api/graficosDatosInforme";
import { ApiError } from "../../../../api/core";

const api = vi.hoisted(() => ({ get: vi.fn(), guardar: vi.fn() }));
vi.mock("../../../../api/graficosDatosInforme", async (original) => ({
  ...(await original<object>()),
  getDatosInforme: api.get,
  guardarDatosInforme: api.guardar,
}));
vi.mock("../../estilo/ColoresPendientesAviso", () => ({
  ColoresPendientesAviso: () => null,
  ID_COLORES_PENDIENTES: "colores-pendientes",
  useColoresPendientes: () => ({ pendientes: [], completar: () => undefined }),
}));

const { DatosInformeDialog } = await import("./DatosInformeDialog");
const { ExportarInformeMenu } = await import("../../ExportarInformeMenu");
const { useDatosInformeUi } = await import("./store");

const RESPUESTA: DatosInformeRespuesta = {
  informe: {
    medicion_anterior: { rotulo: "2024", cifras: { p1: 52 } },
    ediciones: [{ id: "derecho", rotulo: "Derecho", filtro: { carrera: ["5"] } }],
  },
  variables: [{ base: "estudiantes", variable: "carrera", rotulo: "Carrera", categorias: [{ codigo: "3", rotulo: "Ingeniería civil" }, { codigo: "5", rotulo: "Derecho" }] }],
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  api.get.mockReset().mockResolvedValue(RESPUESTA);
  api.guardar.mockReset();
  useDatosInformeUi.setState({ carga: null, borrador: null, guardando: false, errorGuardar: null, intentado: false, ediciones: [] });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

async function montarDialogo() {
  await act(async () => {
    root.render(<MemoryRouter initialEntries={["/procesamiento?seccion=graficos&panel=datos-informe"]}><DatosInformeDialog /></MemoryRouter>);
  });
  await act(async () => { await Promise.resolve(); });
}

const botonCon = (texto: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent?.trim() === texto || b.getAttribute("aria-label") === texto) ?? null;

function escribir(el: HTMLTextAreaElement | HTMLInputElement, valor: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, valor);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("DatosInformeDialog", () => {
  it("siembra lo guardado en sus tres secciones y publica su readiness", async () => {
    await montarDialogo();
    const dialogo = document.querySelector("[data-qa-surface='graficos/datos-informe']");
    expect(dialogo?.getAttribute("data-audit-ready")).toBe("graficos-datos-informe");
    expect(Array.from(document.querySelectorAll("h3")).map((h) => h.textContent)).toEqual(["Públicos", "Medición anterior", "Ediciones"]);
    expect(document.querySelector<HTMLTextAreaElement>("textarea")?.value).toBe("p1: 52");
    expect(document.querySelector<HTMLInputElement>("input[aria-label='Rótulo de la edición 1']")?.value).toBe("Derecho");
  });

  it("una cifra fuera de 0 a 100 se dice en línea y no se envía", async () => {
    await montarDialogo();
    const area = document.querySelector<HTMLTextAreaElement>("textarea");
    await act(async () => { if (area) escribir(area, "p1: 120"); });
    expect(document.body.textContent).toContain("p1: la cifra va de 0 a 100.");
    await act(async () => { botonCon("Guardar")?.click(); });
    expect(api.guardar).not.toHaveBeenCalled();
  });

  it("guarda el informe armado y muestra el error del servidor por su mensaje", async () => {
    api.guardar.mockRejectedValueOnce(new ApiError("E_INFORME_FILTRO", "La edición \"Derecho\" filtra por carrera, que no está en ninguna base del informe."));
    await montarDialogo();
    await act(async () => { botonCon("Guardar")?.click(); });
    expect(api.guardar).toHaveBeenCalledWith({
      medicion_anterior: { rotulo: "2024", cifras: { p1: 52 } },
      ediciones: [{ id: "derecho", rotulo: "Derecho", filtro: { carrera: ["5"] } }],
    });
    const alerta = document.querySelector(".pulso-sig-error-pie");
    expect(alerta?.textContent).toContain("filtra por carrera");
    expect(alerta?.textContent).not.toContain("E_INFORME_FILTRO");
  });

  it("agregar y quitar ediciones", async () => {
    await montarDialogo();
    await act(async () => { botonCon("Agregar edición")?.click(); });
    expect(document.querySelectorAll(".pulso-datos-informe-fila[role='listitem']")).toHaveLength(2);
    await act(async () => { botonCon("Quitar la edición Derecho")?.click(); });
    expect(document.querySelectorAll(".pulso-datos-informe-fila[role='listitem']")).toHaveLength(1);
  });
});

describe("ExportarInformeMenu con ediciones", () => {
  it("ofrece PowerPoint y Word por edición y abre Datos del informe", async () => {
    const onExportPpt = vi.fn();
    const onExportWord = vi.fn();
    await act(async () => {
      root.render(
        <MemoryRouter>
          <ExportarInformeMenu onExportPpt={onExportPpt} onExportWord={onExportWord} generacion={{ estado: { fase: "inactiva" }, cerrar: vi.fn() }}
            canExportFinal isSharedReport={false} prepBlocked={false} />
        </MemoryRouter>,
      );
    });
    await act(async () => { host.querySelector<HTMLButtonElement>(".pulso-gv2-export-menu-trigger")?.click(); });
    await act(async () => { await Promise.resolve(); });
    expect(api.get).toHaveBeenCalled();
    await act(async () => { botonCon("Word de Derecho")?.click(); });
    expect(onExportWord).toHaveBeenCalledWith(RESPUESTA.informe?.ediciones?.[0]);
    expect(onExportPpt).not.toHaveBeenCalled();

    await act(async () => { host.querySelector<HTMLButtonElement>(".pulso-gv2-export-menu-trigger")?.click(); });
    await act(async () => { host.querySelector<HTMLButtonElement>(".pulso-gv2-export-menu-actions button")?.click(); });
    expect(onExportPpt).toHaveBeenCalledWith();
    await act(async () => { host.querySelector<HTMLButtonElement>(".pulso-gv2-export-menu-trigger")?.click(); });
    expect(botonCon("Datos del informe")).not.toBeNull();
  });

  it("el informe compartido no ofrece ediciones ni Datos del informe", async () => {
    useDatosInformeUi.setState({ ediciones: RESPUESTA.informe?.ediciones ?? [] });
    await act(async () => {
      root.render(
        <MemoryRouter>
          <ExportarInformeMenu onExportPpt={vi.fn()} onExportWord={vi.fn()} generacion={{ estado: { fase: "inactiva" }, cerrar: vi.fn() }}
            canExportFinal isSharedReport prepBlocked={false} />
        </MemoryRouter>,
      );
    });
    await act(async () => { host.querySelector<HTMLButtonElement>(".pulso-gv2-export-menu-trigger")?.click(); });
    expect(botonCon("PowerPoint de Derecho")).toBeNull();
    expect(botonCon("Datos del informe")).toBeNull();
    expect(api.get).not.toHaveBeenCalled();
  });
});
