import { describe, expect, it } from "vitest";

import type { EnvioDeLaRuta } from "../../../api/mailchimpRuta";
import { cifrasDeLaCampana, siguienteEnvio } from "./modeloRespuestas";

const envio = (label: string, salio: boolean, personas: number | null = 1444) => ({
  send_id: label, label, enviado_at: salio ? "2026-12-10T14:00:00" : "", borrador: null, llega_a: { personas, segun: "lectura" },
}) as unknown as EnvioDeLaRuta;
const campana = { personas: 1761, con_enlace: 1761, respondieron: 317, a_medias: 12, leido_en: "2026-12-11T10:00:00", plataforma: "surveymonkey" as const };
const texto = (c: ReturnType<typeof cifrasDeLaCampana>) => Object.fromEntries(c.map((x) => [x.id, x.valor]));

describe("seguimiento de una campaña", () => {
  it("el siguiente envío es el primero que no salió", () => {
    expect(siguienteEnvio({ envios: [envio("Invitación", true), envio("Recordatorio 1", false), envio("Recordatorio 2", false)] })?.label).toBe("Recordatorio 1");
    expect(siguienteEnvio({ envios: [envio("Invitación", true)] })).toBeNull();
  });

  it("las cifras son de la campaña y llevan su base", () => {
    const c = cifrasDeLaCampana(campana, envio("Recordatorio 1", false));
    expect(texto(c)).toMatchObject({ enlace: "1,761 (100.0 %)", respondieron: "317 (18.0 %)", "a-medias": "12 (0.7 %)", siguiente: "1,444" });
    expect(c.find((x) => x.id === "siguiente")?.rotulo).toBe("Reciben: Recordatorio 1");
  });

  it("dice cuántos contactos entraron después de la última lectura", () => {
    const nota = (sin_leer: number) => cifrasDeLaCampana({ ...campana, sin_leer }, null).find((x) => x.id === "lectura")?.nota;
    expect(nota(0)).toBeUndefined();
    expect(nota(1)).toBe("1 contacto entró después");
    expect(nota(1200)).toBe("1,200 contactos entraron después");
  });

  it("sin lectura no hay ceros supuestos, y con Kobo no hay a medias", () => {
    const sin = cifrasDeLaCampana({ ...campana, respondieron: null, a_medias: null, leido_en: "" }, envio("Recordatorio 1", false, null));
    expect(texto(sin)).toMatchObject({ respondieron: "Sin leer", siguiente: "Sin dato", lectura: "Todavía no" });
    expect(cifrasDeLaCampana({ ...campana, plataforma: "kobo" }, null).map((x) => x.id)).toEqual(["enlace", "respondieron", "siguiente", "lectura"]);
  });
});
