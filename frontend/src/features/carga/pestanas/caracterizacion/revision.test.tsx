// @vitest-environment happy-dom
/** Caracterización de Carga: grupo "revision". Ver arnes.tsx. */
import { describe, expect, it, vi } from "vitest";
import {
  UNA_BASE_COMPLETA,
  VARIAS_SEPARADAS,
  base,
  escenario,
  escenariosDeMatriz,
  estado,
  fijar,
  montar,
  prepararGrupo,
  pedidosHechos,
  pulsar,
  revision,
  rutasDeRevision,
} from "./arnes";

prepararGrupo("revision");

escenariosDeMatriz("revision");

describe("CargaPage, una base: Revisión leída", () => {
  escenario("una-base_revision_lista", "sin pendientes: ofrece continuar", async () => {
    await montar({ estado: UNA_BASE_COMPLETA, pestana: "revision", rutas: rutasDeRevision(false) });
    fijar("una-base_revision_lista");
  });

  escenario("una-base_revision_con-pendientes", "con mapeo y variables extra pendientes", async () => {
    await montar({ estado: UNA_BASE_COMPLETA, pestana: "revision", rutas: rutasDeRevision(true) });
    fijar("una-base_revision_con-pendientes");
  });

  escenario("una-base_revision_dialogo-de-mapeo", "con pendientes: diálogo de mapeo abierto desde su comprobación", async () => {
    await montar({ estado: UNA_BASE_COMPLETA, pestana: "revision", rutas: rutasDeRevision(true) });
    await pulsar("button.pulso-revision-item", "Códigos de las opciones");
    await pulsar("button.pulso-revision-revisar-mapeo");
    fijar("una-base_revision_dialogo-de-mapeo");
  });

  // Un solo criterio, la declaración (ADR 0106; decisión de Gonzalo del 2026-12-08): la mesa incorpora con el
  // mismo POST que Carga › Variables y la propuesta de la columna; ya no guarda la reconciliación legada.
  escenario("una-base_revision_columnas-incorporar", "con pendientes: incorpora en la mesa con la declaración de Variables", async () => {
    await montar({
      estado: UNA_BASE_COMPLETA,
      pestana: "revision",
      rutas: [
        ["GET", "/api/carga/review", revision("principal", true)],
        ...rutasDeRevision(true),
        ["POST", "/api/carga/base-variables/declarar", { base: "principal", ya_codificada: false, extras: [], calculadas: [], retiradas: [] }],
      ],
    });
    const cuerpos: unknown[] = [];
    const delArnes = globalThis.fetch;
    vi.stubGlobal("fetch", (entrada: RequestInfo | URL, init?: RequestInit) => {
      if (String(init?.method).toUpperCase() === "POST") cuerpos.push(JSON.parse(String(init?.body)));
      return delArnes(entrada, init);
    });
    expect(document.body.textContent).toContain("1 por incorporar");
    await pulsar('button[role="switch"][aria-label="Incorporar obs_campo"]');
    await pulsar("button.pulso-button--primary", "Incorporar");
    expect(cuerpos).toEqual([{ base: "principal", declarar: [{ name: "obs_campo", label: "obs_campo", tipo: "text" }] }]);
    expect(pedidosHechos()).toContain("POST /api/carga/base-variables/declarar");
    expect(pedidosHechos()).not.toContain("POST /api/carga/review/reconciliation");
    fijar("una-base_revision_columnas-incorporar");
  });
});

describe("CargaPage, varias bases: Revisión leída", () => {
  escenario("varias_separadas_revision_lista", "todas las bases listas: ofrece continuar", async () => {
    await montar({ ...VARIAS_SEPARADAS, pestana: "revision", rutas: rutasDeRevision(false) });
    fijar("varias_separadas_revision_lista");
  });

  escenario("varias_separadas_revision_con-pendientes", "con mapeo y variables extra pendientes en la base revisada", async () => {
    await montar({ ...VARIAS_SEPARADAS, pestana: "revision", rutas: rutasDeRevision(true) });
    fijar("varias_separadas_revision_con-pendientes");
  });
});

// C-12 (segunda pasada): con todo conforme hay un solo estado al centro, con lo comprobado y sus cifras, y sin
// columna Decisión; con algo por decidir la mesa conserva sus tres columnas.
describe("CargaPage, una base: Revisión conforme", () => {
  // La ficha con filas (el estudio las publica) se prueba en revision/MesaDeRevision.conforme.test.tsx: este
  // arnés no carga el estudio en Revisión, así que aquí la base llega sin conteo de filas.
  it("sin el conteo de filas: estado conforme con las preguntas contadas, sin inventar filas ni columna Decisión", async () => {
    await montar({ estado: UNA_BASE_COMPLETA, pestana: "revision", rutas: rutasDeRevision(false) });
    expect(document.querySelectorAll("[data-revision-conforme]")).toHaveLength(1);
    const ficha = Array.from(document.querySelectorAll(".pulso-revision-conforme-fila")).map((f) => f.textContent);
    expect(ficha).toContain("RespuestasCargadas");
    expect(ficha).toContain("Preguntas con su columna34 de 34");
    expect(document.body.textContent).not.toContain("Nada por decidir en esta base");
    expect(document.querySelector(".pulso-panel-de-mesa--decision")).toBeNull();
  });

  it("con algo por decidir no hay estado conforme y la columna Decisión sigue", async () => {
    await montar({ estado: UNA_BASE_COMPLETA, pestana: "revision", rutas: rutasDeRevision(true) });
    expect(document.querySelector("[data-revision-conforme]")).toBeNull();
    expect(document.querySelector('.pulso-mesa-pestana[data-columnas="3"]')).not.toBeNull();
    expect(document.querySelector(".pulso-panel-de-mesa--decision")).not.toBeNull();
  });
});
