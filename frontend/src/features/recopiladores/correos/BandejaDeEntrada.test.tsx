// @vitest-environment happy-dom
// En la bandeja de entrada: asunto y texto de vista previa del envío pedido, remitente del panel Envíos o el aviso
// de que falta, y el error del backend dentro de la tarjeta.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BandejaDeEntrada } from "./BandejaDeEntrada";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const api = vi.hoisted(() => ({ apiMailPreview: vi.fn() }));
vi.mock("../../../api/materialMail", () => api);

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  window.localStorage.clear();
  api.apiMailPreview.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function montar(sendId: string | null = null) {
  await act(async () => { root.render(<BandejaDeEntrada campaignId="c1" sendId={sendId} />); });
  await act(async () => { await Promise.resolve(); });
}

describe("BandejaDeEntrada", () => {
  it("muestra asunto y vista previa del envío pedido, y avisa si falta el remitente", async () => {
    api.apiMailPreview.mockResolvedValue({ subject: "Encuesta 2026", preheader: "Toma 10 minutos", html: "" });
    await montar("recordatorio-1");
    expect(api.apiMailPreview).toHaveBeenCalledWith(expect.objectContaining({ campaign_id: "c1", envio: { send_id: "recordatorio-1" } }));
    expect(host.textContent).toContain("Encuesta 2026");
    expect(host.textContent).toContain("Toma 10 minutos");
    expect(host.textContent).toContain("Remitente sin definir");
    expect(host.textContent).toContain("panel Envíos");
  });

  it("usa el remitente guardado en el equipo", async () => {
    window.localStorage.setItem("pulso.correos.mailchimp.remitente", JSON.stringify({ from_name: "Equipo de encuestas", reply_to: "a@b.pe" }));
    api.apiMailPreview.mockResolvedValue({ subject: "S", preheader: "P", html: "" });
    await montar();
    expect(host.textContent).toContain("Equipo de encuestas");
    expect(host.textContent).not.toContain("Remitente sin definir");
  });

  it("deja el error dentro de la tarjeta", async () => {
    api.apiMailPreview.mockRejectedValue(new Error("Sin plantilla"));
    await montar();
    expect(host.querySelector("[role=alert]")?.textContent).toBe("Sin plantilla");
  });
});
