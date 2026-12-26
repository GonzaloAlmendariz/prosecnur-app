// @vitest-environment happy-dom
/** Hojas de conteo: las pendientes del corte de Monitoreo junto a todas, y el aviso cuando el corte es anterior. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ConteoPendiente } from "../../../api/materialTerritorialPendientes";
import { normalizarConteoPendiente } from "../../../api/materialTerritorialPendientes";

const papel = vi.hoisted(() => vi.fn(async () => ({ file_id: "f", filename: "Conteo.pdf", umps: 1, paginas: 1 })));
vi.mock("../../../api/materialTerritorial", async (original) => ({ ...(await original<typeof import("../../../api/materialTerritorial")>()), apiMaterialTerritorialPapel: papel }));
const pendiente = vi.hoisted(() => vi.fn());
vi.mock("../../../api/materialTerritorialPendientes", async (original) => ({ ...(await original<typeof import("../../../api/materialTerritorialPendientes")>()), apiConteoPendiente: pendiente }));

const { useHojasDeConteo } = await import("./useHojasDeConteo");
const { corteAnterior, notaDelCorte, rotuloDeTodas } = await import("./modeloConteoPendiente");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const AVANCE: ConteoPendiente = { disponible: true, motivo: "", corte: "2026-10-25T12:00:00Z", total: 100, pendientes: ["F002", "F098"], falta: 7 };

function Vista() {
  const h = useHojasDeConteo({ campaignId: "c", bloqueada: false, rotuloTodas: "Hojas de conteo de todas", rotuloTodasCorto: "Todas (100)" });
  return <div>{h.botones}{h.detalle}</div>;
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); papel.mockClear(); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const botones = () => [...host.querySelectorAll("button")].map((b) => b.textContent?.trim());

describe("hojas de conteo", () => {
  it("ofrece las pendientes y todas, y pide cada una con su alcance", async () => {
    pendiente.mockResolvedValue(AVANCE);
    await act(async () => root.render(<Vista />));
    expect(botones()).toEqual(["Todas (100)", "Pendientes (2)"]);
    await act(async () => { host.querySelectorAll("button")[1].click(); });
    expect(papel).toHaveBeenLastCalledWith("c", "conteo", { alcance: "pendientes" });
    expect(host.querySelector(".pulso-alert-warn")?.textContent).toContain("Faltan 7 entrevistas en el corte de Monitoreo del");
  });

  it("sin avance por cuota, o con la lectura fallida, queda solo el botón de siempre", async () => {
    pendiente.mockResolvedValueOnce({ ...AVANCE, disponible: false, pendientes: [], motivo: "sin_corte" });
    await act(async () => root.render(<Vista />));
    expect(botones()).toEqual(["Hojas de conteo de todas"]);
    expect(host.textContent).not.toContain("corte");
    act(() => root.unmount());
    root = createRoot(host);
    pendiente.mockRejectedValueOnce(new Error("x"));
    await act(async () => root.render(<Vista />));
    expect(botones()).toEqual(["Hojas de conteo de todas"]);
  });
});

describe("modelo", () => {
  it("compara el corte con hoy en hora de Lima", () => {
    // 03:00 UTC del 26 son las 22:00 del 25 en Lima.
    expect(corteAnterior("2026-10-25T12:00:00Z", new Date("2026-10-26T03:00:00Z"))).toBe(false);
    expect(corteAnterior("2026-10-25T12:00:00Z", new Date("2026-10-26T12:00:00Z"))).toBe(true);
    expect(corteAnterior("", new Date())).toBe(false);
  });

  it("dice lo que falta, y el posterior solo si el corte es de otro día", () => {
    const mismo = notaDelCorte({ ...AVANCE, falta: 1 }, new Date("2026-10-25T18:00:00Z"));
    expect(mismo).toMatch(/^Falta 1 entrevista en el corte/);
    expect(mismo).not.toContain("posterior");
    expect(notaDelCorte(AVANCE, new Date("2026-10-27T18:00:00Z"))).toContain("El trabajo de campo posterior no está descontado");
    expect(notaDelCorte({ ...AVANCE, pendientes: [], falta: 0 })).toMatch(/^Todas las cuotas están completas/);
  });

  it("cuenta las hojas que salen y conserva las unidades pendientes", () => {
    expect(rotuloDeTodas({ fichas: [], unidades_cuota: [], zonas: [1, 2, 3] })).toBe("Todas (3)");
    expect(normalizarConteoPendiente({ disponible: false, motivo: "otro", total: 1, pendientes: ["F002"] })).toMatchObject({ motivo: "", pendientes: ["F002"] });
  });
});
