import { afterEach, describe, expect, it, vi } from "vitest";

import { corteCorto, diaYMesDeLima, partesDeLima } from "./barraComun";

describe("corteCorto: el corte de la barra en hora de Lima", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("pasa a Lima una marca en UTC, igual que la hoja del cliente", () => {
    // 23:10 UTC son las 18:10 en Lima: la barra decía 23:10 en un equipo en UTC.
    vi.stubEnv("TZ", "UTC");
    expect(corteCorto("2026-11-16T23:10:00Z")).toBe("16/11/26 18:10");
  });

  it("cambia de día cuando la marca UTC cae pasada la medianoche", () => {
    expect(corteCorto("2026-11-17T03:05:00Z")).toBe("16/11/26 22:05");
  });

  it("respeta una marca que ya trae el huso de Lima", () => {
    expect(corteCorto("2026-06-18T12:00:00-05:00")).toBe("18/06/26 12:00");
    expect(corteCorto("2026-06-18T17:00:00+00:00")).toBe("18/06/26 12:00");
  });

  it("toma como local una marca sin zona", () => {
    expect(corteCorto("2026-07-27 09:04:00")).toBe("27/07/26 09:04");
    expect(corteCorto("2026-07-27T09:04")).toBe("27/07/26 09:04");
  });

  it("no depende del huso del equipo", () => {
    const antes = corteCorto("2026-11-16T23:10:00Z");
    vi.stubEnv("TZ", "Asia/Tokyo");
    expect(corteCorto("2026-11-16T23:10:00Z")).toBe(antes);
  });

  it("deja vacío lo vacío y devuelve tal cual lo que no es fecha", () => {
    expect(corteCorto("")).toBe("");
    expect(corteCorto(null)).toBe("");
    expect(corteCorto(undefined)).toBe("");
    expect(corteCorto("sin fecha")).toBe("sin fecha");
  });
});

describe("diaYMesDeLima", () => {
  it("da día y mes de Lima con dos cifras", () => {
    expect(diaYMesDeLima("2026-07-03T02:00:00Z")).toBe("02/07");
    expect(diaYMesDeLima("2026-07-02")).toBe("02/07");
    expect(diaYMesDeLima("")).toBe("");
    expect(diaYMesDeLima("ayer")).toBe("");
  });

  it("no devuelve partes de algo que no es fecha", () => {
    expect(partesDeLima("ayer")).toBeNull();
  });
});
