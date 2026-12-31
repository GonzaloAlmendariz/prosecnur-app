// @vitest-environment happy-dom
/**
 * Piezas del prototipo v42 en aulas, pintadas: la galería de Fichas del lote (una miniatura del motor por unidad,
 * de 8 en 8, con su vacío y su error), el flujo del Origen, el enlace de un aula, la vinculación con código, enlace
 * y QR, el árbol del paquete y Sheets del estudio. C1: cada grupo se declara en el markup.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CollectionDeployment, CollectionPlan, CollectionStatePayload, CollectionUnit } from "../../../api/recopiladores";
import { origenAlDia, origenDe } from "../origen.fixture";
import { EnlaceDeAula } from "./EnlaceDeAula";
import { FichasDelLote } from "./FichasDelLote";
import { FlujoDelOrigen } from "./FlujoDelOrigen";
import { PaquetePorFacultad } from "./PaquetePorFacultad";
import { SheetsDelEstudio } from "./SheetsDelEstudio";
import { filasDeVinculacion } from "./accesosDeVinculacion";
import { CuerpoDeVinculacion, causaComun } from "./TablaDeVinculacion";

const pedidas = vi.hoisted(() => ({ ids: [] as string[], grandes: [] as string[], falla: false }));

vi.mock("../../../api/materialPreview", async (original) => {
  const real = await original<typeof import("../../../api/materialPreview")>();
  return {
    ...real,
    apiMaterialTemplatePreview: async (input: { unit_id?: string | null; dpi?: number }) => {
      // Las miniaturas van a 72 dpi; la ficha elegida en grande, a 150.
      (input.dpi === 72 ? pedidas.ids : pedidas.grandes).push(String(input.unit_id));
      if (pedidas.falla) throw new real.MaterialPreviewError(real.PREVIEW_UNAVAILABLE, "sin png", 503, null);
      return { png_base64: "iVBORw0KGgo=", access: { source: "deployment" } };
    },
  };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const unidad = (i: number, role = "titular"): CollectionUnit => ({
  unit_id: `u${i}`, label: `cur${i}`, role,
  dimensions: { legacy_ref: role === "titular" ? `CH ${i}` : `R ${i}.1`, course_name: `Curso ${i}`, faculty: i % 2 ? "Letras" : "Ciencias", venue: `A${i}` },
});

const plan = (n: number): CollectionPlan => ({
  schema: "collection_plan/v1", plan_id: "p", adapter: { id: "aulas_v1", version: 1 },
  source_ref: { module: "calc-muestra", run_id: "r", fingerprint: "f" }, instrument_ref: { revision_id: "x", sha256: "y" },
  unit_type: "course_section", units: Array.from({ length: n }, (_, i) => unidad(i + 1, i < n - 2 ? "titular" : "chain_reserve")),
  revision: 1, input_fingerprint: "f",
});

const despliegue = (p: CollectionPlan): CollectionDeployment => ({
  schema: "collection_deployment/v1", deployment_id: "d", plan_id: "p", plan_fingerprint: "f",
  target: { provider: "kobo" }, capabilities: {}, status: "prepared",
  bindings: p.units.map((u) => ({
    access_id: `acc-${u.unit_id}`, logical_collector_id: "c", unit_id: u.unit_id, access_kind: "parameterized_link" as const,
    access_ref: "https://ee.kobotoolbox.org/x/Ab3k", prefill: { collectorID: `au${u.unit_id}` }, status: "ready",
  })),
  coverage: { units_total: p.units.length, units_with_access: p.units.length, units_missing_access: 0 },
  sensitivity: { access_urls: "operational" },
});

const payload = (p: CollectionPlan | null): CollectionStatePayload => {
  const state = { schema: "collection_state/v1" as const, state_revision: 3, plan: p, deployment: null };
  return { ok: true, seed_available: false, ...state, state } as CollectionStatePayload;
};

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  pedidas.ids = [];
  pedidas.grandes = [];
  pedidas.falla = false;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const esperar = async () => { for (let i = 0; i < 12; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
const boton = (texto: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.includes(texto) || b.getAttribute("aria-label") === texto);

describe("FichasDelLote", () => {
  it("pinta los 8 marcos de inmediato y luego cada miniatura, de a una", async () => {
    act(() => root.render(<MemoryRouter><FichasDelLote payload={payload(plan(20))} /></MemoryRouter>));
    expect(host.querySelectorAll(".rec-aul-ficha")).toHaveLength(8);
    expect(host.querySelectorAll('.rec-aul-ficha-hoja[data-estado="cargando"]').length).toBeGreaterThan(0);
    expect(host.querySelector(".rec-aul-ficha-rol")?.textContent).toBe("Titular");
    await esperar();
    expect(host.querySelectorAll(".rec-aul-ficha")).toHaveLength(8);
    expect(host.querySelectorAll(".rec-aul-ficha img")).toHaveLength(8);
    expect(pedidas.ids).toEqual(["u1", "u2", "u3", "u4", "u5", "u6", "u7", "u8"]);
    expect(host.textContent).toContain("Mostrando 8 de 20");
    expect(host.textContent).toContain("Página 1 de 3");
    expect(host.querySelector(".rec-aul-fichas-rejilla")?.getAttribute("aria-busy")).toBe("false");
    const grupo = host.querySelector('[data-qa-geometry-group="material-campo/aulas/revision/fichas/miniaturas"]');
    expect(grupo?.getAttribute("data-qa-geometry-contract")).toBe("equal");
  });

  it("la página siguiente pide solo las suyas y volver no las pide otra vez", async () => {
    act(() => root.render(<MemoryRouter><FichasDelLote payload={payload(plan(20))} /></MemoryRouter>));
    await esperar();
    act(() => boton("Página siguiente")!.click());
    await esperar();
    expect(pedidas.ids.slice(8)).toEqual(["u9", "u10", "u11", "u12", "u13", "u14", "u15", "u16"]);
    act(() => boton("Página anterior")!.click());
    await esperar();
    expect(pedidas.ids).toHaveLength(16);
  });

  it("la ficha elegida se ve en grande y siguiente pasa de página al llegar al borde", async () => {
    act(() => root.render(<MemoryRouter><FichasDelLote payload={payload(plan(20))} /></MemoryRouter>));
    await esperar();
    expect(host.querySelector(".rec-aul-elegida img")).not.toBeNull();
    expect(host.querySelector(".rec-aul-elegida")?.textContent).toContain("Ficha 1 de 20");
    expect(pedidas.grandes).toEqual(["u1"]);
    for (let i = 0; i < 8; i += 1) act(() => boton("Ficha siguiente")!.click());
    await esperar();
    expect(host.querySelector(".rec-aul-elegida")?.textContent).toContain("Ficha 9 de 20");
    expect(host.textContent).toContain("Página 2 de 3");
    expect(host.querySelector('.rec-aul-ficha[aria-pressed="true"]')?.getAttribute("aria-label")).toContain("Ficha");
  });

  it("el filtro Reemplazos muestra solo las reservas, con su rol", async () => {
    act(() => root.render(<MemoryRouter><FichasDelLote payload={payload(plan(20))} /></MemoryRouter>));
    await esperar();
    act(() => [...host.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((b) => b.textContent?.startsWith("Reemplazos"))?.click());
    await esperar();
    expect(host.querySelectorAll(".rec-aul-ficha")).toHaveLength(2);
    expect(host.querySelector(".rec-aul-ficha-rol")?.textContent).toBe("Reemplazo");
  });

  it("si el equipo no dibuja PNG lo dice con su causa y conserva el marco", async () => {
    pedidas.falla = true;
    act(() => root.render(<MemoryRouter><FichasDelLote payload={payload(plan(3))} /></MemoryRouter>));
    await esperar();
    expect(host.textContent).toContain("no puede dibujar imágenes PNG");
    expect(host.querySelectorAll('.rec-aul-ficha-hoja[data-estado="error"]')).toHaveLength(3);
  });

  it("sin plan muestra el vacío sin plan, no una galería vacía", () => {
    act(() => root.render(<MemoryRouter><FichasDelLote payload={payload(null)} /></MemoryRouter>));
    expect(host.querySelector(".rec-aul-fichas")).toBeNull();
  });
});

describe("Flujo, enlace, vinculación, paquete y Sheets", () => {
  it("el flujo tiene tres nodos y, con la fuente cambiada, la franja Entran, Salen y Cambian", () => {
    const html = renderToStaticMarkup(<FlujoDelOrigen origen={origenDe()} payload={null} />);
    expect(html.match(/class="rec-aul-nodo"/g)).toHaveLength(3);
    expect(html).toContain("Material de campo");
    expect(html).toContain("Insumos › Fuentes");
    // Las cifras de la diferencia van una sola vez, en el filtro de la lista de abajo.
    expect(html).not.toContain("Entran");
    // La causa la dice el panel Conexión (M44): la cadena sólo marca el desfase, sin repetir la frase.
    expect(html).not.toContain("La lista no está al día con la fuente");
    expect(html).not.toContain("La fuente cambió después de armar la lista");
    expect(html).toContain("rec-aul-nodo-marca");
    const alDia = renderToStaticMarkup(<FlujoDelOrigen origen={origenAlDia()} payload={null} />);
    expect(alDia).not.toContain("Entran");
    expect(alDia).toContain("Al día con la fuente");
  });

  it("el enlace de un aula lleva el código resaltado y el botón para probarlo", () => {
    const p = plan(3);
    const html = renderToStaticMarkup(<EnlaceDeAula plan={p} deployment={despliegue(p)} />);
    expect(html).toContain("Vista previa del enlace de un aula");
    expect(html).toContain("<b>auu1</b>");
    expect(html).toContain("Probar el enlace");
    expect(html).toContain("CH 1, A1");
    const sin = renderToStaticMarkup(<EnlaceDeAula plan={p} deployment={null} />);
    expect(sin).toContain("Ninguna aula del plan tiene acceso todavía");
  });

  it("la vinculación tiene Curso-horario, Código, Enlace y QR", () => {
    const p = plan(4);
    const html = renderToStaticMarkup(<table><CuerpoDeVinculacion filas={filasDeVinculacion(p, despliegue(p))} rotuloDeEstado={(e) => e} onQr={() => undefined} /></table>);
    for (const col of ["Curso-horario", "Código", "Enlace", "QR"]) expect(html).toMatch(new RegExp(`<th>(<span[^>]*>)?${col}<`));
    expect(html).toContain("Descargar el QR de CH 1");
  });

  it("la causa que comparten todas las filas sin enlace va una vez, en el título de la tabla", () => {
    const fila = (accessId: string, url: string | null, causa: string | null) =>
      ({ accessId, url, causa, cursoHorario: accessId, curso: "", codigo: "", estado: "ready" }) as unknown as Parameters<typeof causaComun>[0][number];
    const sin = [fila("a", null, "El acceso no trae la dirección del formulario."), fila("b", null, "El acceso no trae la dirección del formulario.")];
    expect(causaComun(sin)).toBe("El acceso no trae la dirección del formulario.");
    const html = renderToStaticMarkup(<table><CuerpoDeVinculacion filas={sin} rotuloDeEstado={(e) => e} onQr={() => undefined} /></table>);
    expect(html).toContain("<caption");
    expect(html.match(/>Sin enlace</g)).toHaveLength(2);
    expect(causaComun([sin[0], fila("c", "https://x.org/f", null)])).toBeNull();
    expect(causaComun([sin[0], fila("d", null, "Falta el código del aula en el enlace.")])).toBeNull();
  });

  it("el árbol del paquete separa por facultad y abre solo la primera", () => {
    const html = renderToStaticMarkup(<PaquetePorFacultad unidades={plan(6).units} />);
    expect(html).toContain("Paquete por facultad");
    expect(html.match(/<details/g)).toHaveLength(2);
    expect(html.match(/<details open/g)).toHaveLength(1);
    expect(html).toContain("Titulares");
  });

  it("Sheets del estudio separa las hojas del equipo y las de la app", () => {
    const html = renderToStaticMarkup(<SheetsDelEstudio />);
    expect(html).toContain("Del equipo");
    expect(html).toContain("De la app");
    expect(html).toContain("Aulas Aplicadas (Campo)");
  });
});
