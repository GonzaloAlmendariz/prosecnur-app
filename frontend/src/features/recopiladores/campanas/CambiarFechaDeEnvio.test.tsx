import { beforeEach, describe, expect, it, vi } from "vitest";

const leer = vi.fn();
const guardar = vi.fn();
vi.mock("../../../api/materialMail", () => ({
  apiMailTemplate: (...a: unknown[]) => leer(...a),
  apiMailTemplatePut: (...a: unknown[]) => guardar(...a),
}));

import { guardarFechaDeEnvio } from "./CambiarFechaDeEnvio";

const plantilla = { subject: "Encuesta" };
const envios = [
  { send_id: "invitacion", label: "Invitación", date: "2026-11-30" },
  { send_id: "recordatorio-1", label: "Recordatorio", date: "2026-12-14" },
];

describe("cambio de fecha de un envío", () => {
  beforeEach(() => {
    leer.mockReset().mockResolvedValue({ template: plantilla, state_revision: 7, sends: envios });
    guardar.mockReset().mockResolvedValue({});
  });

  it("cambia solo la fecha de ese envío, sobre la última revisión de su campaña", async () => {
    await guardarFechaDeEnvio({ campanaId: "correo.egresados-ronda-2", sendId: "recordatorio-1" }, "2026-12-28");
    expect(leer).toHaveBeenCalledWith("egresados-ronda-2");
    expect(guardar).toHaveBeenCalledWith({
      template: plantilla, expected_revision: 7, campaign_id: "egresados-ronda-2",
      sends: [envios[0], { ...envios[1], date: "2026-12-28" }],
    });
  });

  it("si el envío ya no está en la campaña, no guarda y lo dice", async () => {
    await expect(guardarFechaDeEnvio({ campanaId: "correo.egresados", sendId: "otro" }, "2026-12-28")).rejects.toThrow("El envío ya no está en su campaña.");
    expect(guardar).not.toHaveBeenCalled();
  });
});
