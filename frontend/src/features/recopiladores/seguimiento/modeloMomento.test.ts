import { describe, expect, it } from "vitest";

import { normalizarMomento } from "../../../api/mailMomento";
import { diaDeLaBarra, llegaronEn, separacion } from "./modeloMomento";

const CRUDO = {
  disponible: true, envio: "Invitación", salida: "2026-11-30", corte: "2026-12-02T23:00:00Z", total: 194, primeros: 2, en_primeros: 191,
  dias: [{ fecha: "2026-11-30", n: 158 }, { fecha: "2026-12-01", n: 33 }, { fecha: "2026-12-02", n: 3 }],
  siguiente: { label: "Recordatorio 1", fecha: "2026-12-03" },
};

describe("momento del envío siguiente", () => {
  it("dice en cuántos días llegaron, con conteo y porcentaje", () => {
    const m = normalizarMomento(CRUDO)!;
    expect(llegaronEn(m)).toBe("respuestas a la invitación llegaron en los 2 primeros días (98.5 %)");
    expect(llegaronEn({ ...m, envio: "Recordatorio 1", primeros: 1, en_primeros: 180 })).toBe('respuestas a "Recordatorio 1" llegaron el mismo día (92.8 %)');
    expect(separacion(m)).toBe(", 3 días después");
    expect(separacion({ ...m, siguiente: { label: "", fecha: "2026-12-01" } })).toBe(", 1 día después");
    expect(separacion({ ...m, siguiente: { label: "", fecha: "" } })).toBe("");
    expect(diaDeLaBarra("2026-12-01")).toBe("mar 1");
  });

  it("sin cifra no hay momento", () => {
    expect(normalizarMomento({ ok: true, disponible: false })).toBeNull();
    expect(normalizarMomento({ ...CRUDO, total: 0 })).toBeNull();
  });
});
