// @vitest-environment happy-dom
/**
 * La barra de la campaña abierta (ADR 0155 §1): una sola barra para aulas, territorial, telefónica y
 * supervisión. Migas y origen a la izquierda, secciones al centro, estado y Actualizar a la derecha; dos
 * filas solo cuando la fila no alcanza.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SectionPillbar } from "../../../components/SectionPillbar";
import { BarraDeCampana, type BarraDeCampanaProps } from "./BarraDeCampana";
import { necesitaDosFilas } from "./filasDeLaBarra";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

const SECCIONES = (
  <SectionPillbar
    modulo="material-campo"
    ariaLabel="Secciones de la campaña territorial"
    seccionActiva="unidades"
    className="rec-section-selector"
    items={[
      { id: "unidades", label: "Zonas", href: "/material-campo?modo=territorial&seccion=unidades" },
      { id: "entrega", label: "Entrega", href: "/material-campo?modo=territorial&seccion=entrega", pendientes: 4 },
    ]}
  />
);

function pintar(props: Partial<BarraDeCampanaProps> = {}) {
  act(() => {
    root.render(
      <MemoryRouter>
        <BarraDeCampana
          cabecera={<nav aria-label="Campaña abierta"><a href="/material-campo">Campañas</a></nav>}
          origen={{ origen: "hojas", dato: "15/11/2026", detalle: "4 zonas y 800 entrevistas" }}
          secciones={SECCIONES}
          estado={[{ id: "territorial-entrega", label: "Fichas asignadas 96 de 100", tone: "warn" }]}
          onActualizar={() => undefined}
          ariaLabel="Controles de la campaña territorial"
          {...props}
        />
      </MemoryRouter>,
    );
  });
}

const cuadro = () => act(() => new Promise<void>((listo) => { requestAnimationFrame(() => listo()); }));

describe("BarraDeCampana", () => {
  it("es la barra de módulo de la app con migas, origen, secciones, estado y Actualizar", () => {
    pintar();
    const barra = host.querySelector('[role="toolbar"]');
    expect(barra?.getAttribute("aria-label")).toBe("Controles de la campaña territorial");
    expect(barra?.classList.contains("pulso-module-command-bar")).toBe(true);
    expect(barra?.getAttribute("data-modulo")).toBe("material-campo");

    const contexto = barra?.querySelector('[data-zone="contexto"]');
    expect(contexto?.querySelector('nav[aria-label="Campaña abierta"]')).not.toBeNull();
    const chip = contexto?.querySelector(".rec-entrada");
    expect(chip?.getAttribute("aria-label")).toBe("Entra de Hojas de ruta: 4 zonas y 800 entrevistas");
    expect(chip?.textContent).toContain("15/11/2026");

    const secciones = barra?.querySelector('[data-zone="secciones"] nav');
    expect(secciones?.getAttribute("aria-label")).toBe("Secciones de la campaña territorial");
    expect(secciones?.querySelector('[aria-current="page"]')?.textContent).toContain("Zonas");

    const acciones = barra?.querySelector('[data-zone="acciones"]');
    expect(acciones?.querySelector('[role="group"][aria-label="Estado"]')?.textContent).toContain("Fichas asignadas 96 de 100");
    // Con ancho compacto queda solo el ícono; el nombre accesible se conserva.
    const actualizar = acciones?.querySelector("button");
    expect(actualizar?.getAttribute("aria-label") ?? actualizar?.textContent).toContain("Actualizar");
  });

  it("Actualizar llama al shell y se desactiva mientras lee", () => {
    const onActualizar = vi.fn();
    pintar({ onActualizar });
    const boton = () => host.querySelector<HTMLButtonElement>('[data-zone="acciones"] button');
    act(() => { boton()?.click(); });
    expect(onActualizar).toHaveBeenCalledTimes(1);

    pintar({ onActualizar, actualizando: true });
    expect(boton()?.disabled).toBe(true);
  });

  it("sin origen ni estado no reserva su sitio", () => {
    pintar({ origen: null, estado: [] });
    expect(host.querySelector(".rec-entrada")).toBeNull();
    expect(host.querySelector('[role="group"][aria-label="Estado"]')).toBeNull();
  });

  it("pasa a dos filas solo cuando las secciones no caben en una", async () => {
    pintar();
    const envoltura = host.querySelector(".rec-barra-campana");
    expect(envoltura?.getAttribute("data-filas")).toBe("1");

    // Las píldoras tendrían que desplazarse: la fila no alcanza.
    const pildoras = host.querySelector<HTMLElement>(".pulso-phase-pillbar");
    expect(pildoras).not.toBeNull();
    Object.defineProperty(pildoras, "scrollWidth", { configurable: true, value: 480 });
    Object.defineProperty(pildoras, "clientWidth", { configurable: true, value: 320 });
    pintar({ estado: [{ id: "territorial-entrega", label: "Fichas asignadas 97 de 100", tone: "warn" }] });
    await cuadro();
    expect(envoltura?.getAttribute("data-filas")).toBe("2");

    // Vuelve a caber: regresa a una fila.
    Object.defineProperty(pildoras, "scrollWidth", { configurable: true, value: 320 });
    pintar({ estado: [{ id: "territorial-entrega", label: "Fichas asignadas 98 de 100", tone: "warn" }] });
    await cuadro();
    expect(envoltura?.getAttribute("data-filas")).toBe("1");
  });
});

describe("necesitaDosFilas", () => {
  const cabe = { scrollWidth: 300, clientWidth: 300 };

  it("una fila cuando todo cabe", () => {
    expect(necesitaDosFilas({ barra: cabe, secciones: cabe, contexto: cabe, acciones: cabe })).toBe(false);
  });

  it("tolera el redondeo de subpíxel", () => {
    expect(necesitaDosFilas({ barra: cabe, secciones: { scrollWidth: 301, clientWidth: 300 }, contexto: null, acciones: null })).toBe(false);
  });

  it("dos filas cuando las secciones se desplazarían", () => {
    expect(necesitaDosFilas({ barra: cabe, secciones: { scrollWidth: 420, clientWidth: 300 }, contexto: cabe, acciones: cabe })).toBe(true);
  });

  it("dos filas cuando la barra o un lado se sale de su caja", () => {
    expect(necesitaDosFilas({ barra: { scrollWidth: 1100, clientWidth: 1000 }, secciones: cabe, contexto: cabe, acciones: cabe })).toBe(true);
    expect(necesitaDosFilas({ barra: cabe, secciones: cabe, contexto: { scrollWidth: 340, clientWidth: 300 }, acciones: cabe })).toBe(true);
    expect(necesitaDosFilas({ barra: cabe, secciones: cabe, contexto: cabe, acciones: { scrollWidth: 340, clientWidth: 300 } })).toBe(true);
  });
});
