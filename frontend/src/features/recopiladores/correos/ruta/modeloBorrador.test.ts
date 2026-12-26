import { describe, expect, test } from "vitest";

import { normalizarDestinatarios } from "../../../../api/mailchimpBorradores";
import { normalizarEstadoDeLaRuta, type EnvioDeLaRuta } from "../../../../api/mailchimpRuta";
import { chipDelBorrador, diferenciaEnPalabras, estadoDelBorrador, filasDeMotivos, hayDiferencia, personasDe } from "./modeloBorrador";

const envio = (borrador: Record<string, unknown> | null): EnvioDeLaRuta => normalizarEstadoDeLaRuta({
  campaign_id: "c", envios: [{ send_id: "s1", kind: "invitacion", label: "Invitación", borrador }],
}).envios[0];
const b = (estado: string | null, cambio: Record<string, unknown> = {}) => envio({ mailchimp_campaign_id: "mc1", at: "2026-12-09T10:00:00Z", ...(estado ? { mailchimp: { estado } } : {}), ...cambio });
const asunto = { campo: "asunto", antes: "Participa hasta el 5", ahora: "Participa hasta el 11", cantidad: null };
const otro = { mailchimp_campaign_id: "mc0", estado: "save", at: "2026-11-28T10:00:00Z" };

describe("estado de cada borrador", () => {
  test("al día, desactualizado y repetido", () => {
    expect(estadoDelBorrador(envio(null))).toBe("sin-borrador");
    expect(chipDelBorrador(b("save"))).toEqual({ label: "Borrador al día", tone: "info" });
    expect(chipDelBorrador(b("save", { diferencias: [asunto] })).label).toBe("Borrador desactualizado");
    expect(chipDelBorrador(b("schedule", { diferencias: [asunto] })).label).toBe("Programado y desactualizado");
    expect(chipDelBorrador(b("save", { anteriores: [otro] }))).toEqual({ label: "2 borradores", tone: "danger" });
  });

  test("un borrador enviado no está desactualizado, pero otro sin enviar se sigue avisando", () => {
    expect(estadoDelBorrador(b("sent", { diferencias: [asunto] }))).toBe("salio");
    expect(estadoDelBorrador(b("sent", { anteriores: [otro] }))).toBe("repetido");
  });

  test("sin lectura de Mailchimp no se dice que está al día", () => {
    expect(estadoDelBorrador(b(null))).toBe("sin-lectura");
  });

  test("la diferencia en palabras, con su número", () => {
    expect(diferenciaEnPalabras({ campo: "texto", antes: "", ahora: "", cantidad: 1 }).ahora).toBe("1 párrafo cambió después de crear el borrador");
    expect(diferenciaEnPalabras({ campo: "texto", antes: "", ahora: "", cantidad: 3 }).ahora).toBe("3 párrafos cambiaron después de crear el borrador");
    expect(diferenciaEnPalabras({ campo: "asunto", antes: "A", ahora: "B", cantidad: null })).toEqual({ campo: "Asunto", antes: "A", ahora: "B" });
  });
});

describe("comparación de destinatarios", () => {
  test("un motivo de una sola persona llega como lista", () => {
    const d = normalizarDestinatarios({ etiqueta: "E", excluye: "E respondió", existe_etiqueta: true, lista: 2, reciben: 3, coinciden: 2, de_mas: [{ motivo: "respondio", personas: 1, correos: "a@ejemplo.org" }], de_menos: [] });
    expect(personasDe(d.de_mas)).toBe(1);
    expect(hayDiferencia(d)).toBe(true);
    expect(filasDeMotivos(d)[0]).toMatchObject({ motivo: "Ya respondieron", recibirian: true, correccion: "Agregar la etiqueta de quien respondió", correos: ["a@ejemplo.org"] });
  });

  test("quien ya tiene la etiqueta que el envío excluye no detiene la creación", () => {
    const d = normalizarDestinatarios({ etiqueta: "E", lista: 2, reciben: 1, coinciden: 1, de_mas: [], de_menos: [{ motivo: "excluidos", personas: 1, correos: ["a@ejemplo.org"] }] });
    expect(hayDiferencia(d)).toBe(false);
  });
});
