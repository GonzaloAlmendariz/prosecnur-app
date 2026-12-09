import { describe, expect, it } from "vitest";

import type { HitoDeAprobacion } from "../../../api/materialCorreoAprobacion";
import { pasosDeLaAprobacion, siguienteHito } from "./pasosDeLaAprobacion";

const h = (tipo: HitoDeAprobacion["tipo"], fecha: string): HitoDeAprobacion => ({ id: `${tipo}-${fecha}`, tipo, rotulo: tipo, fecha, detalle: "" });

describe("los pasos de la aprobación", () => {
  it("sin hitos, el primero es el siguiente y los otros esperan", () => {
    expect(pasosDeLaAprobacion([]).map((p) => p.estado)).toEqual(["siguiente", "pendiente", "pendiente"]);
    expect(siguienteHito([])).toBe("html_enviado");
  });

  it("marca hecho cada paso anotado, con su última fecha", () => {
    const pasos = pasosDeLaAprobacion([h("html_enviado", "2026-12-06T16:53"), h("html_enviado", "2026-12-07T09:00")]);
    expect(pasos[0]).toMatchObject({ estado: "hecho", fecha: "2026-12-07T09:00" });
    expect(pasos[1].estado).toBe("siguiente");
    expect(siguienteHito([h("html_enviado", "2026-12-06T16:53")])).toBe("prueba_cliente");
  });

  it("una observación posterior deja la aprobación pendiente otra vez", () => {
    const eventos = [h("html_enviado", "2026-12-01T10:00"), h("prueba_cliente", "2026-12-02T10:00"), h("aprobado", "2026-12-03T10:00"), h("observado", "2026-12-04T10:00")];
    expect(pasosDeLaAprobacion(eventos).map((p) => p.estado)).toEqual(["hecho", "hecho", "siguiente"]);
    expect(pasosDeLaAprobacion([...eventos, h("aprobado", "2026-12-05T10:00")]).map((p) => p.estado)).toEqual(["hecho", "hecho", "hecho"]);
    expect(siguienteHito(eventos)).toBe("aprobado");
    expect(siguienteHito([...eventos, h("aprobado", "2026-12-05T10:00")])).toBe("observado");
  });
});
