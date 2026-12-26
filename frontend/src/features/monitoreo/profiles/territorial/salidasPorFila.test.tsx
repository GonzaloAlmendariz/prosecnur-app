// @vitest-environment happy-dom
/**
 * M15 (16/11): en Avance › Salidas solo respondía el botón "Abrir"/"Revisar" y la derecha mostraba siempre la hoja
 * del cliente. La fila entera elige su salida (`foco=<salida>`, una sola acción estirada sobre la fila) y "Así se
 * verá" cambia con ella, con un fundido que reinicia su `key`.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../api/client";
import { construirCorte } from "../../corte/corteContract";
import { filaElegida } from "../../salidas/estandar/filasDeSalidas";
import {
  bajadaDeSalida,
  pestanasPublicadas,
  tablaTerritorialDeProduccion,
  TerritorialOutputsPanel,
} from "./TerritorialOutputsPanel";

const CORTE = construirCorte({ ingesta: 10, procesable: 10, oficial: 10, meta: 10, hasSnapshot: true, generationStatus: "complete" });

const REPORTS = {
  production_annulments: {
    responsibles: [
      { key: "p316", label: "P316 · Huanca Criollo Daniel", pulso_code: "P316", responses: 42, advance_valid_responses: 38, umps: 6, umps_con_casos: 3, districts: "Cercado", status: "activo", latest_activity: "2026-11-15" },
      { key: "p402", label: "P402 · Quispe Mamani Rosa", pulso_code: "P402", responses: 7, advance_valid_responses: null, umps: 1, districts: "", status: "activo", latest_activity: "" },
    ],
  },
} as unknown as MonitoreoTerritorialDashboard;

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
});

function Direccion() {
  return <output data-testid="direccion">{useLocation().search}</output>;
}

function montar(search = "?modo=territorial&seccion=avance&pestana=salidas") {
  act(() => {
    root.render(
      <MemoryRouter initialEntries={[`/monitoreo${search}`]}>
        <TerritorialOutputsPanel
          corte={CORTE}
          syncedAt="2026-11-16T15:00:00Z"
          reports={REPORTS}
          clientSheets={{ spreadsheet_id: "abc", tabs: ["Cliente - Avance distrito", "Cliente - Portada"], updated_at: "2026-11-15T10:00:00Z" }}
          internalSheets={null}
        />
        <Direccion />
      </MemoryRouter>,
    );
  });
}

const elegir = (titulo: string) => {
  const boton = [...host.querySelectorAll<HTMLButtonElement>("button.mon-sal-elegir")].find((b) => b.textContent === titulo);
  if (!boton) throw new Error(`sin fila ${titulo}`);
  act(() => { boton.click(); });
};
const vista = () => host.querySelector(".mon-sal-vista")!;
const tituloDeLaHoja = () => vista().querySelector(".mon-sal-hoja h3")?.textContent;

describe("Avance › Salidas: la fila entera elige su vista previa (M15)", () => {
  it("cada fila es una tarjeta con una sola acción estirada, que elige; sin Abrir ni Revisar en la fila (16/11)", () => {
    montar();
    const filas = [...host.querySelectorAll("li.mon-sal-fila")];
    expect(filas).toHaveLength(5);
    for (const fila of filas) {
      expect(fila.classList.contains("pulso-tarjeta-accionable")).toBe(true);
      const principal = fila.querySelector("button.pulso-tarjeta-accionable__principal");
      expect(principal?.getAttribute("aria-controls")).toBe("mon-sal-vista");
      expect(fila.querySelectorAll("button")).toHaveLength(1);
      expect(fila.querySelector(".mon-sal-accion")).toBeNull();
    }
  });

  it("sin foco elige la primera; al elegir otra escribe el foco y la derecha cambia de hoja y de bajada", () => {
    montar();
    const pulsada = () => [...host.querySelectorAll("button.mon-sal-elegir")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.textContent);
    expect(pulsada()).toEqual(["PDF de avance territorial"]);
    expect(tituloDeLaHoja()).toBe("Avance por distrito");
    expect(vista().textContent).toContain("Destino: cliente");
    expect(vista().querySelector(".pulso-panel-title")?.textContent).toContain("PDF de avance territorial");
    const cuerpoAntes = vista().querySelector(".mon-sal-vista-cuerpo");
    expect(cuerpoAntes?.getAttribute("data-entra")).toBe("aparece");

    elegir("Producción");
    expect(pulsada()).toEqual(["Producción"]);
    expect(host.querySelector("[data-testid=direccion]")?.textContent).toContain("foco=pdf-produccion");
    expect(tituloDeLaHoja()).toBe("Producción por encuestador");
    expect(vista().textContent).toContain("Destino: equipo");
    expect(vista().textContent).toContain("Huanca Criollo Daniel");
    // El cuerpo es otro nodo: la `key` reinició el fundido.
    expect(vista().querySelector(".mon-sal-vista-cuerpo")).not.toBe(cuerpoAntes);
    expect(host.querySelector("li.mon-sal-fila.is-seleccionada .mon-sal-elegir")?.textContent).toBe("Producción");
  });

  it("los Sheets muestran las pestañas de su última publicación o dicen que no se publican", () => {
    montar();
    elegir("Sheets del cliente");
    expect([...vista().querySelectorAll(".mon-sal-hoja-pestanas li")].map((li) => li.textContent)).toEqual(["Cliente - Avance distrito", "Cliente - Portada"]);
    elegir("Sheets interno");
    expect(vista().textContent).toContain("Todavía no se publica.");
    expect(tituloDeLaHoja()).toBe("Producción por encuestador");
  });

  it("un enlace con foco abre en esa salida; un foco ajeno cae en la primera", () => {
    montar("?modo=territorial&seccion=avance&pestana=salidas&foco=base-final");
    expect(tituloDeLaHoja()).toBe("Paquete para Procesamiento");
    expect(vista().textContent).toContain("Destino: Procesamiento");
    expect(filaElegida(["a", "b"], "P316")).toBe("a");
    expect(filaElegida([], "a")).toBeNull();
  });
});

describe("modelos de la vista por salida", () => {
  it("producción por encuestador: código y nombre aparte, sin cero inventado y sin total", () => {
    const tabla = tablaTerritorialDeProduccion(REPORTS);
    expect(tabla?.cabecera).toEqual(["Código", "Encuestador", "Recibidas", "Efectivas", "UMP asignadas", "UMP con entrevistas"]);
    expect(tabla?.total).toBeUndefined();
    const celdas = tabla?.filas.map((fila) => fila.celdas);
    expect(celdas).toContainEqual(["P402", "Quispe Mamani Rosa", "7", "—", "1", "—"]);
    // UMP asignadas y UMP con entrevistas no son la misma cifra: 6 a cargo, 3 trabajadas.
    expect(celdas).toContainEqual(["P316", "Huanca Criollo Daniel", "42", "38", "6", "3"]);
    expect(tablaTerritorialDeProduccion(null)).toBeNull();
  });

  it("pestañas publicadas sin repetir y nada sin publicación", () => {
    expect(pestanasPublicadas({ spreadsheet_id: "x", tabs: ["A", "B"], controlled_tabs: ["B", " C "] })).toEqual(["A", "B", "C"]);
    expect(pestanasPublicadas({ spreadsheet_id: "", tabs: ["A"] })).toEqual([]);
    expect(pestanasPublicadas(null)).toEqual([]);
  });

  it("a quién llega cada salida", () => {
    expect(bajadaDeSalida("sheets-cliente")).toBe("Destino: cliente");
    expect(bajadaDeSalida("sheets-interno")).toBe("Destino: equipo");
    expect(bajadaDeSalida("base-final")).toBe("Destino: Procesamiento");
  });
});
