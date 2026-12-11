import { describe, expect, test } from "vitest";

import { normalizarPlanDelEstudio } from "../../../api/materialPlanDelEstudio";
import { embudoDeLaCampana } from "./modeloEmbudoDeEnvios";

const plan = normalizarPlanDelEstudio({
  efectividad_fuente: "monitoreo",
  publicos: [
    {
      publico: "Docentes",
      envios: [
        { campana_id: "correo.c2", send_id: "r1", label: "Recordatorio 1", kind: "recordatorio", posicion: 2, estado: "previsto", fecha: "2026-12-12" },
        { campana_id: "correo.c2", send_id: "inv", label: "Invitación", kind: "invitacion", posicion: 1, estado: "enviado",
          enviado_at: "2026-12-05T14:00:00Z", efectividad: { recibieron: 200, abrieron: 120, clic: 50, respondieron: 40, aporte: 0.2 } },
        { campana_id: "correo.otra", send_id: "inv", label: "Invitación", kind: "invitacion", posicion: 1, estado: "enviado" },
      ],
    },
  ],
});

describe("embudoDeLaCampana", () => {
  test("toma solo los envíos de la campaña, en el orden del plan, y lee cada paso sobre los que recibieron", () => {
    const e = embudoDeLaCampana(plan, "correo.c2");
    expect(e?.publico).toBe("Docentes");
    expect(e?.conCifras).toBe(true);
    expect(e?.envios.map((x) => x.sendId)).toEqual(["inv", "r1"]);
    const inv = e!.envios[0];
    expect(inv.dia).toBe("2026-12-05");
    expect(inv.pasos.map((p) => [p.rotulo, p.personas, p.tasa])).toEqual([
      ["Recibieron", 200, 1], ["Abrieron", 120, 0.6], ["Hicieron clic", 50, 0.25], ["Respondieron", 40, 0.2],
    ]);
    expect(inv.aporte).toBe(0.2);
  });

  test("un envío que no salió no tiene cifras ni se marca como pendiente de lectura", () => {
    const r1 = embudoDeLaCampana(plan, "correo.c2")!.envios[1];
    expect(r1.salio).toBe(false);
    expect(r1.sinCifras).toBe(false);
    expect(r1.dia).toBe("2026-12-12");
    expect(r1.pasos.every((p) => p.personas == null && p.tasa == null)).toBe(true);
  });

  test("salió pero Monitoreo no lo leyó: sinCifras; y sin campaña en el plan, null", () => {
    const otra = embudoDeLaCampana(plan, "correo.otra")!;
    expect(otra.envios[0].sinCifras).toBe(true);
    expect(otra.conCifras).toBe(false);
    expect(embudoDeLaCampana(plan, "correo.nada")).toBeNull();
  });
});
