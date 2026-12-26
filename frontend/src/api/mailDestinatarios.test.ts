import { describe, expect, it } from "vitest";

import { normalizarCuenta, normalizarFicha, normalizarNoContactar } from "./mailDestinatarios";

describe("cuenta de destinatarios", () => {
  it("sin lista no hay cuenta, y un renglón ausente vale 0", () => {
    expect(normalizarCuenta(null)).toBeNull();
    expect(normalizarCuenta({})).toBeNull();
    expect(normalizarCuenta({ importados: 5, reciben: 4, control: [1] })).toMatchObject({ importados: 5, reciben: 4, control: 1, rechazo: 0 });
  });
});

describe("ficha de una persona", () => {
  it("sin lectura de respuestas ni de envíos no afirma nada", () => {
    const f = normalizarFicha({ fila: 3, correo: "a@b.pe", renglon: "reciben", respondio: null, envios: {}, no_contactar: null });
    expect(f).toMatchObject({ fila: 3, renglon: "reciben", respondio: null, envios: [], envios_leidos_en: "", no_contactar: null });
  });
  it("una entrega desconocida se lee como entregado y un motivo desconocido no marca", () => {
    const f = normalizarFicha({ envios: [{ envio: "Invitación", entrega: "otro" }, { envio: "R1", entrega: "rebote" }], no_contactar: { motivo: "x", en: "" } });
    expect(f.envios.map((e) => e.entrega)).toEqual(["entregado", "rebote"]);
    expect(f.no_contactar).toBeNull();
  });
  it("lo que había antes de marcar llega para poder deshacer", () => {
    expect(normalizarNoContactar({ personas: 2, campanas: 1, previas: [{ correo: "a@b.pe", motivo: "no_participa" }] }).previas).toEqual([{ correo: "a@b.pe", motivo: "no_participa" }]);
  });
});
