import { describe, expect, it } from "vitest";
import type { MonitoreoSource } from "../../../../../api/client";
import { sourcePayloadFromExisting } from "../../telefonico/fuentes/payloadDeFuente";
import { cifrasDelReparto, claveDeValor, mapaGuardado } from "./RepartoDeLaFuente";

const padron = (actor_map: MonitoreoSource["actor_map"]): MonitoreoSource => ({
  id: "universo-profesores", kind: "google_sheets", label: "Universo · Profesores", enabled: true, role: "universo",
  dimensions: { actor: "Profesores" }, actor_var: "Modalidad docente (cuota)", actor_map, actor_por_padron: false,
});

describe("reparto del padrón", () => {
  it("el mapa que devuelve el motor (claves normalizadas) vuelve a marcar el valor de los datos", () => {
    expect(mapaGuardado(padron({ centrum: "Docentes CENTRUM" }))).toEqual({ centrum: "Docentes CENTRUM" });
    expect(claveDeValor("CENTRUM")).toBe("centrum");
    expect(claveDeValor("Tiempo Parcial  Asignaturas")).toBe("tiempo parcial asignaturas");
    expect(mapaGuardado(padron([]))).toEqual({});
  });

  it("guardar otro campo de la fuente conserva el reparto", () => {
    const payload = sourcePayloadFromExisting(padron({ centrum: "Docentes CENTRUM" }), { label: "Universo · Profesores (2026)" });
    expect(payload.actor_var).toBe("Modalidad docente (cuota)");
    expect(payload.actor_map).toEqual({ centrum: "Docentes CENTRUM" });
    expect(payload.actor_por_padron).toBe(false);
    expect(sourcePayloadFromExisting(padron([]), {}).actor_map).toBeUndefined();
  });
});

describe("cifras del reparto", () => {
  const base = {
    guardado: { centrum: "Docentes CENTRUM", "tpc20": "Docentes CENTRUM" },
    columna: "Modalidad",
    columnaGuardada: "Modalidad",
    nombre: "Docentes CENTRUM",
    filasDelPadron: 2599,
    personasPorPublico: new Map([["docentes centrum", 50]]),
  };

  it("sin reparto guardado cuenta solo los valores elegidos", () => {
    const cifras = cifrasDelReparto({ ...base, guardado: {}, elegidos: ["tpa"], valoresElegidos: [{ valor: "TPA", personas: 100 }] });
    expect(cifras).toEqual({ pasan: 100, quedan: 2499, conConteo: true });
  });

  it("con el reparto guardado entero suma el total del público nuevo", () => {
    const cifras = cifrasDelReparto({
      ...base,
      elegidos: ["centrum", "tpc20", "tpa"],
      valoresElegidos: [{ valor: "centrum", personas: null }, { valor: "tpc20", personas: null }, { valor: "TPA", personas: 100 }],
    });
    expect(cifras).toEqual({ pasan: 150, quedan: 2499, conConteo: true });
  });

  it("si se suelta un valor ya repartido no inventa cifras", () => {
    const cifras = cifrasDelReparto({ ...base, elegidos: ["centrum"], valoresElegidos: [{ valor: "centrum", personas: null }] });
    expect(cifras.conConteo).toBe(false);
    expect(cifras.quedan).toBeNull();
  });

  it("si cambia la columna o el público nuevo tampoco cuenta", () => {
    const elegidos = ["centrum", "tpc20"];
    const valoresElegidos = [{ valor: "centrum", personas: null }, { valor: "tpc20", personas: null }];
    expect(cifrasDelReparto({ ...base, columna: "Sede", elegidos, valoresElegidos }).conConteo).toBe(false);
    expect(cifrasDelReparto({ ...base, nombre: "Otro público", elegidos, valoresElegidos }).conConteo).toBe(false);
  });
});
