// @vitest-environment happy-dom
// Vista previa del correo guardado (Revisión > Lista de prueba y Aprobación): pinta el envío pedido, no siempre la
// invitación, y con dos envíos o más deja elegir cuál se ve.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PreviaDelCorreoGuardado } from "./PreviaDelCorreoGuardado";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const api = vi.hoisted(() => ({ apiMailPreview: vi.fn() }));
vi.mock("../../../api/materialMail", () => api);

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  api.apiMailPreview.mockReset();
  api.apiMailPreview.mockResolvedValue({ subject: "Asunto", preheader: "", html: "<p>Correo</p>" });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const ENVIOS = [
  { send_id: "invitacion", label: "Invitación" },
  { send_id: "recordatorio-1", label: "Recordatorio 1" },
];

async function montar(props: Partial<Parameters<typeof PreviaDelCorreoGuardado>[0]> = {}) {
  await act(async () => { root.render(<PreviaDelCorreoGuardado campaignId="c1" {...props} />); });
  await act(async () => { await Promise.resolve(); });
}

describe("PreviaDelCorreoGuardado", () => {
  it("sin envío pide la invitación, como antes", async () => {
    await montar();
    expect(api.apiMailPreview).toHaveBeenCalledWith(expect.objectContaining({ campaign_id: "c1", envio: null }));
    expect(host.querySelector('[aria-label="Envío de la vista previa"]')).toBeNull();
  });

  it("pinta el envío pedido: un recordatorio llega con su asunto y su apertura", async () => {
    await montar({ sendId: "recordatorio-1" });
    expect(api.apiMailPreview).toHaveBeenLastCalledWith(expect.objectContaining({ envio: { send_id: "recordatorio-1" } }));
  });

  it("vuelve a pintar al cambiar de envío", async () => {
    await montar({ sendId: "invitacion" });
    await montar({ sendId: "recordatorio-1" });
    expect(api.apiMailPreview).toHaveBeenCalledTimes(2);
    expect(api.apiMailPreview).toHaveBeenLastCalledWith(expect.objectContaining({ envio: { send_id: "recordatorio-1" } }));
  });

  it("con dos envíos y quien lo escuche, ofrece elegir cuál se ve", async () => {
    await montar({ envios: ENVIOS, sendId: null, onSendId: () => undefined });
    expect(host.querySelector('[aria-label="Envío de la vista previa"]')).not.toBeNull();
  });

  it("con un solo envío no ofrece selector", async () => {
    await montar({ envios: ENVIOS.slice(0, 1), onSendId: () => undefined });
    expect(host.querySelector('[aria-label="Envío de la vista previa"]')).toBeNull();
  });
});
