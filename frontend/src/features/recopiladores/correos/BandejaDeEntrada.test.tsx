// @vitest-environment happy-dom
// En la bandeja de entrada: asunto y texto de vista previa del envío pedido, remitente del estudio (Entrega, paso
// Remitente) o el aviso de que falta, y el error del backend dentro de la tarjeta.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BandejaDeEntrada } from "./BandejaDeEntrada";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const api = vi.hoisted(() => ({ apiMailPreview: vi.fn() }));
vi.mock("../../../api/materialMail", () => api);
const ruta = vi.hoisted(() => ({ apiEstadoDeLaRuta: vi.fn() }));
vi.mock("../../../api/mailchimpRuta", () => ruta);

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  window.localStorage.clear();
  api.apiMailPreview.mockReset();
  ruta.apiEstadoDeLaRuta.mockReset();
  ruta.apiEstadoDeLaRuta.mockResolvedValue({ remitente: { from_name: "", reply_to: "" } });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function montar(sendId: string | null = null, remitente?: string | null) {
  await act(async () => { root.render(<MemoryRouter><BandejaDeEntrada campaignId="c1" sendId={sendId} remitente={remitente} /></MemoryRouter>); });
  await act(async () => { await Promise.resolve(); });
}

describe("BandejaDeEntrada", () => {
  it("muestra asunto y vista previa del envío pedido, y avisa si falta el remitente", async () => {
    api.apiMailPreview.mockResolvedValue({ subject: "Encuesta 2026", preheader: "Toma 10 minutos", html: "" });
    await montar("recordatorio-1");
    expect(api.apiMailPreview).toHaveBeenCalledWith(expect.objectContaining({ campaign_id: "c1", envio: { send_id: "recordatorio-1" } }));
    expect(host.textContent).toContain("Encuesta 2026");
    expect(host.textContent).toContain("Toma 10 minutos");
    expect(host.textContent).toContain("Falta el remitente");
    expect(host.textContent).toContain("Completar el remitente");
    expect(host.textContent).toContain("Salida a campo, Envío por Mailchimp, paso Remitente");
  });

  it("usa el remitente del estudio, no el que quedó en el navegador", async () => {
    window.localStorage.setItem("pulso.correos.mailchimp.remitente", JSON.stringify({ from_name: "Otro equipo", reply_to: "a@b.pe" }));
    ruta.apiEstadoDeLaRuta.mockResolvedValue({ remitente: { from_name: "Equipo de encuestas", reply_to: "a@b.pe" } });
    api.apiMailPreview.mockResolvedValue({ subject: "S", preheader: "P", html: "" });
    await montar();
    expect(ruta.apiEstadoDeLaRuta).toHaveBeenCalledWith("c1", expect.anything());
    expect(host.textContent).toContain("Equipo de encuestas");
    expect(host.textContent).not.toContain("Otro equipo");
    expect(host.textContent).not.toContain("Falta el remitente");
  });

  it("con el remitente dado no vuelve a leer la campaña", async () => {
    api.apiMailPreview.mockResolvedValue({ subject: "S", preheader: "P", html: "" });
    await montar(null, "Calidad académica");
    expect(ruta.apiEstadoDeLaRuta).not.toHaveBeenCalled();
    expect(host.textContent).toContain("Calidad académica");
  });

  it("deja el error dentro de la tarjeta", async () => {
    api.apiMailPreview.mockRejectedValue(new Error("Sin plantilla"));
    await montar();
    expect(host.querySelector("[role=alert]")?.textContent).toBe("Sin plantilla");
  });
});
