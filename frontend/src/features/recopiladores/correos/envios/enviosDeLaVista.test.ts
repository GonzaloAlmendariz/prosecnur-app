import { describe, expect, it } from "vitest";

import { normalizarCronogramaDeEnvios } from "../../../../api/materialCorreoCronograma";
import type { MailSend } from "../../../../api/materialMail";
import type { EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { conEnviosDelEditor, enviosDeLaVista, salidasDe } from "./enviosDeLaVista";

const envios: MailSend[] = [
  { send_id: "invitacion", kind: "invitacion", label: "Invitación", audience: "todos", date: "2026-11-30" },
  { send_id: "nuevo-1", kind: "recordatorio", label: "Recordatorio 1", audience: "ambos" },
];
const ruta = (mailchimp: unknown, enviado_at = "") => ({
  envios: [{ send_id: "invitacion", kind: "invitacion", label: "Vieja", date: "2026-11-01", audience: "todos", excluye: "", revision: null, borrador: { mailchimp }, enviado_at, llega_a: { personas: 1800, segun: "lista" } }],
}) as unknown as EstadoDeLaRuta;

describe("envíos de la vista", () => {
  it("el nombre y la fecha son los del editor; la cifra, la leída", () => {
    const [inv, nuevo] = enviosDeLaVista(envios, ruta(null));
    expect([inv.label, inv.date, inv.llega_a.personas]).toEqual(["Invitación", "2026-11-30", 1800]);
    expect([nuevo.send_id, nuevo.date, nuevo.borrador]).toEqual(["nuevo-1", "", null]);
  });

  it("un envío que Monitoreo leyó cuenta como salido aunque no quede su borrador", () => {
    expect([...salidasDe(ruta(null, "2026-12-02T15:00:00"))]).toEqual([["invitacion", "2026-12-02"]]);
    expect([...salidasDe(ruta({ estado: "sent", send_time: "2026-12-03T15:00:00" }, "2026-12-02T15:00:00"))]).toEqual([["invitacion", "2026-12-03"]]);
    expect(salidasDe(ruta({ estado: "schedule", send_time: "2026-12-03T15:00:00" })).size).toBe(0);
    expect(salidasDe(null).size).toBe(0);
  });

  it("el calendario pone el envío que salió en el día en que salió y suma el recién agregado", () => {
    const cronograma = normalizarCronogramaDeEnvios({ fases: [{ numero: 1, campaign_id: "a", actividades: [{ send_id: "invitacion", label: "Invitación", fecha: "2026-11-01" }] }, { numero: 2, campaign_id: "b", actividades: [{ send_id: "invitacion", label: "Otra", fecha: "2026-11-05" }] }] });
    const [a, b] = conEnviosDelEditor(cronograma, "a", envios, "mailchimp", new Map([["invitacion", "2026-12-02"]])).fases;
    expect(a.actividades.map((x) => [x.send_id, x.fecha])).toEqual([["invitacion", "2026-12-02"], ["nuevo-1", null]]);
    expect(b.actividades[0].label).toBe("Otra");
  });
});
