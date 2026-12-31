// @vitest-environment happy-dom
/**
 * Avance › Salidas en los cuatro modos (16/11): la fila entera elige su salida y el panel de la derecha trae su
 * acción real, con las mismas llamadas a la API que hacía la mesa anterior ("PDF y cliente"). Un enlace viejo con
 * `panel=herramientas` vuelve a la portada y la mesa anterior no se monta.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MonitoreoConfig } from "../../../../../api/monitoreo";
import { construirCorte } from "../../../corte/corteContract";
import { Salidas } from "../../../profiles/acreditacion/avance/Salidas";
import { SalidasAulas, type ContextoDeSalidas } from "../../../profiles/aulas/avance/SalidasAulas";
import { construirCuotasFaltante } from "../../../profiles/telefonico/avance/cuotasFaltanteModel";
import { SalidasTelefonicas } from "../../../profiles/telefonico/avance/SalidasTelefonicas";
import { TerritorialOutputsPanel } from "../../../profiles/territorial/TerritorialOutputsPanel";

const api = vi.hoisted(() => ({
  pdf: vi.fn(),
  produccion: vi.fn(),
  paquete: vi.fn(),
  revisar: vi.fn(),
}));

vi.mock("../../../../../api/monitoreo", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../../api/monitoreo")>()),
  apiMonitoreoClientReportPdf: api.pdf,
  apiMonitoreoProductionReportPdf: api.produccion,
  apiMonitoreoProcessingHandoffExport: api.paquete,
}));

vi.mock("../../../../../api/monitoreoPublicarEnsayo", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../../api/monitoreoPublicarEnsayo")>()),
  apiMonitoreoPublicationSheetsRevisar: api.revisar,
}));

// La vista previa de cursos-horario pide sus tablas al montar: aquí llegan vacías.
vi.mock("../../../profiles/aulas/useTablasDeAvance", () => ({
  useTablasDeAvance: () => ({ tablas: [], titular: "", error: "", sinPlan: "" }),
}));

const LISTO = construirCorte({ ingesta: 10, procesable: 10, oficial: 10, meta: 10, hasSnapshot: true, generationStatus: "complete" });
const CONFIG = { project_label: "Prueba" } as unknown as Partial<MonitoreoConfig>;
const nunca = () => new Promise<never>(() => {});

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  for (const fn of Object.values(api)) fn.mockReset().mockImplementation(nunca);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

function Direccion() {
  return <output data-testid="direccion">{useLocation().search}</output>;
}

function montar(vista: React.ReactNode, search: string) {
  act(() => {
    root.render(
      <MemoryRouter initialEntries={[`/monitoreo${search}`]}>
        {vista}
        <Direccion />
      </MemoryRouter>,
    );
  });
}

const direccion = () => document.querySelector("[data-testid=direccion]")?.textContent ?? "";
const panel = () => host.querySelector(".mon-sal-vista")!;
const accion = () => panel().querySelector<HTMLElement>("[data-salida-accion]")?.dataset.salidaAccion;
const elegir = (titulo: string) => {
  const boton = [...host.querySelectorAll<HTMLButtonElement>("button.mon-sal-elegir")].find((b) => b.textContent === titulo);
  if (!boton) throw new Error(`sin fila ${titulo}`);
  act(() => { boton.click(); });
};
const boton = (texto: string) => {
  const b = [...panel().querySelectorAll<HTMLButtonElement>("button")].find((x) => x.textContent?.trim() === texto);
  if (!b) throw new Error(`sin botón ${texto}`);
  return b;
};
const pulsar = async (b: HTMLElement) => { await act(async () => { b.click(); }); };

const territorial = (search = "?modo=territorial&seccion=avance&pestana=salidas") => montar(
  <TerritorialOutputsPanel
    corte={LISTO}
    config={CONFIG}
    syncedAt="2026-11-16T15:00:00Z"
    clientSheets={{ spreadsheet_id: "abc", tabs: ["Cliente - Avance"], updated_at: "2026-11-15T10:00:00Z" }}
    internalSheets={null}
  />,
  search,
);

describe("territorial", () => {
  it("cada fila trae su acción en el panel, con las llamadas de siempre", async () => {
    territorial();
    expect(accion()).toBe("pdf-cliente");
    // Sus reportes llevan siempre las cuotas del diseño: no se ofrece un interruptor que no cambia nada.
    expect(panel().querySelector('[role="switch"]')).toBeNull();
    await pulsar(boton("Generar PDF"));
    expect(api.pdf).toHaveBeenCalledTimes(1);
    expect(api.pdf).toHaveBeenCalledWith({ includeTargets: false, config: CONFIG });

    elegir("Producción");
    expect(accion()).toBe("pdf-produccion");
    expect(panel().querySelector<HTMLInputElement>("input")?.value).toBe("Producción - monitoreo territorial");
    await pulsar(boton("Generar PDF de producción"));
    expect(api.produccion).toHaveBeenCalledWith({ includeTargets: false, title: "Producción - monitoreo territorial", config: CONFIG });

    elegir("Base final");
    expect(accion()).toBe("base-final");
    await pulsar(boton("Descargar paquete"));
    expect(api.paquete).toHaveBeenCalledWith({ universe: "processable", config: CONFIG });
  });

  it("el job sigue al mirar otra salida y un error se dice con su causa dentro del panel", async () => {
    api.produccion.mockImplementation(() => Promise.reject(new Error("El corte no trae responsables.")));
    territorial("?modo=territorial&seccion=avance&pestana=salidas&foco=pdf-produccion");
    await pulsar(boton("Generar PDF de producción"));
    expect(panel().textContent).toContain("El corte no trae responsables.");
    elegir("Base final");
    elegir("Producción");
    expect(panel().textContent).toContain("El corte no trae responsables.");
  });

  it("el Sheets del cliente abre la revisión de siempre, con el destino publicado y la audiencia del cliente", async () => {
    territorial("?modo=territorial&seccion=avance&pestana=salidas&foco=sheets-cliente");
    expect(accion()).toBe("sheets-cliente");
    await pulsar(boton("Revisar y actualizar Sheets cliente"));
    expect(direccion()).toContain("panel=revisar-publicacion");
    expect(direccion()).toContain("foco=sheets-cliente");
    expect(api.revisar).toHaveBeenCalledWith("abc", { audience: "client", includeTargets: false, confirmedFullData: undefined, config: CONFIG });
    expect(document.body.textContent).toContain("Revisar la publicación cliente");
  });

  it("el Sheets interno pide la confirmación y trae la referencia y el paquete operativo", () => {
    territorial("?modo=territorial&seccion=avance&pestana=salidas&foco=sheets-interno");
    expect(accion()).toBe("sheets-interno");
    expect(panel().textContent).toContain("Puede incluir datos personales, GPS, IDs y auditoría");
    expect(panel().textContent).toContain("Cargar referencia");
    expect(boton("Revisar y publicar Sheets interno").disabled).toBe(true);
  });

  it("panel=herramientas se reescribe a la portada y no monta la mesa anterior", () => {
    territorial("?modo=territorial&seccion=avance&pestana=salidas&panel=herramientas&foco=pdf-produccion");
    expect(direccion()).not.toContain("panel=");
    expect(direccion()).not.toContain("foco=");
    expect(host.querySelector(".mon-outputs-workbench")).toBeNull();
    expect(accion()).toBe("pdf-cliente");
  });
});

describe("telefónico", () => {
  const motor = { family: "telefonico" as const, routeLabel: "Monitoreo telefónico", corte: LISTO, config: CONFIG, variante: "ficha" as const };
  const telefonico = (search: string) => montar(<SalidasTelefonicas motor={motor} modelo={null} corte="" dias={[]} />, search);

  it("el PDF lleva su portada y Generar PDF; la producción, el suyo; la mesa anterior no vuelve", async () => {
    telefonico("?modo=telefonico&seccion=avance&pestana=entregas&panel=herramientas");
    expect(direccion()).not.toContain("panel=");
    expect(host.querySelector(".mon-outputs-workbench")).toBeNull();
    expect(accion()).toBe("pdf-cliente");
    expect(panel().textContent).toContain("Portada del PDF");
    await pulsar(boton("Generar PDF"));
    expect(api.pdf).toHaveBeenCalledWith({ includeTargets: false, config: CONFIG, portada: {} });
    elegir("Producción");
    expect(accion()).toBe("pdf-produccion");
    await pulsar(boton("Generar PDF de producción telefónica"));
    expect(api.produccion).toHaveBeenCalledWith({ includeTargets: false, title: "Producción telefónica", config: CONFIG });
  });
});

describe("vista previa según Incluir metas", () => {
  it("la hoja quita las columnas de metas al apagarlo y las devuelve al encenderlo", async () => {
    const cuota = (id: string, meta: number, effective: number) => ({
      id, actor: id, universe: 300, effective, partial: 0, refusals: 0, pending: 0, meta, dailyPoints: [],
    });
    const modelo = construirCuotasFaltante({ cuotas: [cuota("Ate", 143, 82), cuota("Comas", 100, 41)], segmento: "Distrito", sinAsignar: null });
    montar(
      <SalidasTelefonicas motor={{ family: "telefonico", routeLabel: "Monitoreo telefónico", corte: LISTO, config: CONFIG }} modelo={modelo} corte="" dias={[]} />,
      "?modo=telefonico&seccion=avance&pestana=entregas",
    );
    const columnas = () => [...panel().querySelectorAll(".mon-sal-hoja-tabla thead th")].map((th) => th.textContent);
    expect(columnas()).toEqual(["Distrito", "Efectivas", "Participación en el total"]);
    expect(panel().querySelector(".mon-sal-hoja-tabla tbody tr")?.textContent).toBe("Ate8266.7 %");
    await pulsar(panel().querySelector<HTMLButtonElement>('[role="switch"]')!);
    expect(columnas()).toEqual(["Distrito", "Meta", "Efectivas", "Faltan", "Avance"]);
    expect(panel().querySelector(".mon-sal-hoja-tabla tbody tr")?.textContent).toBe("Ate143826157.3 %");
  });
});

describe("acreditación", () => {
  const motor = { family: "acreditacion" as const, routeLabel: "Acreditación", corte: LISTO, config: CONFIG };
  const acreditacion = (search: string) => montar(
    <Salidas
      corte="2026-11-16T15:00:00Z"
      clienteSheets={null}
      internoSheets={null}
      acreditacion={null}
      guardando={false}
      onCerrarCampo={async () => {}}
      motor={motor}
      encabezado="Estudio"
    />,
    search,
  );

  it("el cierre del campo es la primera salida y su panel abre el diálogo; el PDF ejecutivo llama al de siempre", async () => {
    acreditacion("?modo=acreditacion&seccion=avance&pestana=salidas&panel=herramientas");
    expect(direccion()).not.toContain("panel=herramientas");
    expect(host.querySelector(".mon-outputs-workbench")).toBeNull();
    expect(accion()).toBe("cierre");
    await pulsar(boton("Cerrar campo"));
    expect(direccion()).toContain("panel=cerrar-campo");
    elegir("PDF ejecutivo");
    expect(accion()).toBe("pdf-cliente");
    expect(panel().textContent).not.toContain("Portada del PDF");
    await pulsar(boton("Generar PDF"));
    expect(api.pdf).toHaveBeenCalledWith({ includeTargets: true, config: CONFIG });
  });
});

describe("cursos-horario", () => {
  const contexto: ContextoDeSalidas = {
    config: null,
    corte: "",
    clientSheets: null,
    ocupado: false,
    irAMaterial: () => {},
    generarLibro: nunca,
    motor: { family: "aulas", routeLabel: "Cursos-horario", corte: LISTO, config: CONFIG },
  };

  it("el PDF de avance y el Sheets del cliente llaman al motor de siempre desde su panel", async () => {
    montar(<SalidasAulas contexto={contexto} />, "?modo=aulas&seccion=avance&pestana=salidas&panel=herramientas");
    expect(direccion()).not.toContain("panel=");
    expect(accion()).toBe("libro");
    elegir("PDF de avance");
    expect(accion()).toBe("pdf-cliente");
    expect(panel().querySelector('[role="switch"]')).toBeNull();
    await pulsar(boton("Generar PDF"));
    expect(api.pdf).toHaveBeenCalledWith({ includeTargets: false, config: CONFIG, portada: {} });
    elegir("Sheets del cliente");
    expect(accion()).toBe("sheets-cliente");
    expect(boton("Revisar y publicar Sheets cliente").disabled).toBe(true);
  });
});
