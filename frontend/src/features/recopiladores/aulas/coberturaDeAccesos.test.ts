import { describe, expect, it } from "vitest";

import { accesosCompartidos, estadoDelAcceso, tieneAcceso, unidadesConAcceso } from "./coberturaDeAccesos";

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
  it("un enlace en dos aulas se reporta; el mismo enlace dos veces en una sola aula no", () => {
    const b = (unit_id: string, access_ref: string | null, status = "ready") => ({ access_id: unit_id + access_ref, logical_collector_id: "c", unit_id, access_kind: "parameterized_link" as const, access_ref, status });
    const dep = { bindings: [
      b("a1", "https://e.example/s/1"), b("a2", "https://e.example/s/1/ "), b("a3", "https://e.example/s/1"),
      b("a4", "https://e.example/s/2"), b("a4", "https://e.example/s/2"),
      b("a5", "https://e.example/s/3"), b("a6", "https://e.example/s/3", "missing"),
    ] };
    expect(accesosCompartidos(dep)).toEqual([{ access_ref: "https://e.example/s/1", unit_ids: ["a1", "a2", "a3"] }]);
    expect(accesosCompartidos(null)).toEqual([]);
  });
});
