import { describe, expect, it } from "vitest";

import { estadoDelAcceso, tieneAcceso, unidadesConAcceso } from "./coberturaDeAccesos";

describe("coberturaDeAccesos (M43)", () => {
  it("un acceso listo sin dirección no cuenta y se muestra como Falta enlace", () => {
    expect(tieneAcceso({ status: "ready", access_ref: "https://kf.example/x" })).toBe(true);
    expect(tieneAcceso({ status: "ready", access_ref: "hash:abc" })).toBe(true);
    expect(tieneAcceso({ status: "ready", access_ref: null })).toBe(false);
    expect(tieneAcceso({ status: "ready", access_ref: "  " })).toBe(false);
    expect(tieneAcceso({ status: "missing", access_ref: "https://kf.example/x" })).toBe(false);
    expect(estadoDelAcceso({ status: "ready" })).toBe("missing");
    expect(estadoDelAcceso({ status: "ready", access_ref: "https://kf.example/x" })).toBe("ready");
    expect(estadoDelAcceso({ status: "blocked" })).toBe("blocked");
  });
  it("cuenta unidades, no accesos", () => {
    const b = (unit_id: string, access_ref: string | null) => ({ access_id: unit_id + access_ref, logical_collector_id: "c", unit_id, access_kind: "parameterized_link" as const, access_ref, status: "ready" });
    expect(unidadesConAcceso({ bindings: [b("u1", "https://a"), b("u1", "https://b"), b("u2", null)] })).toEqual(new Set(["u1"]));
    expect(unidadesConAcceso(null).size).toBe(0);
  });
});
