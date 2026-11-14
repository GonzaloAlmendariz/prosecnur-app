import { describe, expect, test } from "vitest";

import { normalizarPlannerModos } from "../../api/planner";
import { disenoEnCalculoInicial, perfilDeOpcion, tieneInterruptorDiseno } from "./copiaDelEstudio";

// ADR 0125 §3: aulas es siempre cursos-horario; el marco de alumnos es un atributo.
describe("Ficha del estudio, aulas con o sin marco de alumnos", () => {
  test("sin marco declara cursos-horario anónimo", () => {
    expect(perfilDeOpcion("aulas", false, undefined)).toMatchObject({ tipo: "aulas", seleccion: "conglomerados", diseno: "calc-muestra" });
  });

  test("con marco guarda el atributo en `seleccion` y no cambia el diseño", () => {
    expect(perfilDeOpcion("aulas", true, undefined)).toMatchObject({ tipo: "aulas", seleccion: "marco", diseno: "calc-muestra" });
  });

  test("otro tipo no arrastra el marco", () => {
    expect(perfilDeOpcion("telefonico", true, undefined).seleccion).toBeNull();
  });

  test("los modos leen el marco y el propósito de acreditación", () => {
    const m = normalizarPlannerModos({ aulas: { con_marco: true }, material: { campanas: ["correo", "telefonica", "aulas"], proposito: "acreditacion" } });
    expect(m.aulas.conMarco).toBe(true);
    expect(m.material).toMatchObject({ campanas: ["correo", "telefonica", "aulas"], proposito: "acreditacion" });
    const vacio = normalizarPlannerModos({});
    expect(vacio.aulas.conMarco).toBe(false);
    expect(vacio.material.proposito).toBeNull();
  });
});

// ADR 0143 (2026-11-11): sólo las acreditaciones que se declaran ahora abren Cálculo de muestra.
describe("Ficha del estudio, acreditación", () => {
  test("una acreditación nueva la diseña Cálculo de muestra", () => {
    expect(perfilDeOpcion("acreditacion", false, undefined)).toMatchObject({ tipo: "acreditacion", diseno: "calc-muestra" });
  });

  test("una acreditación ya guardada conserva quién diseña", () => {
    const previo = { tipo: "acreditacion" as const, seleccion: null, diseno: "cliente" as const, canales: [], poblaciones: [] };
    expect(perfilDeOpcion("acreditacion", false, previo).diseno).toBe("cliente");
  });
});

// Decisión de Gonzalo (2026-11-14, hallazgo H1): en Telefónico y Acreditación un interruptor dice si la muestra
// se diseña en Cálculo de muestra. Encendido guarda `calc-muestra`; apagado, `cliente`.
describe("Ficha del estudio, interruptor del diseño en Cálculo de muestra", () => {
  const guardado = (tipo: "telefonico" | "acreditacion" | "aulas", diseno: "cliente" | "calc-muestra") =>
    ({ tipo, seleccion: null, diseno, canales: [], poblaciones: [] });

  test("sólo Telefónico y Acreditación lo muestran", () => {
    expect(tieneInterruptorDiseno("telefonico")).toBe(true);
    expect(tieneInterruptorDiseno("acreditacion")).toBe(true);
    expect(tieneInterruptorDiseno("aulas")).toBe(false);
    expect(tieneInterruptorDiseno("territorial:ump_aleatoria")).toBe(false);
    expect(tieneInterruptorDiseno("territorial:conveniencia")).toBe(false);
  });

  test("un telefónico encendido guarda calc-muestra", () => {
    expect(perfilDeOpcion("telefonico", false, undefined, true).diseno).toBe("calc-muestra");
    expect(perfilDeOpcion("telefonico", false, guardado("telefonico", "cliente"), true).diseno).toBe("calc-muestra");
  });

  test("una acreditación guardada con cliente pasa a calc-muestra al encenderlo y vuelve al apagarlo", () => {
    const previo = guardado("acreditacion", "cliente");
    const encendido = perfilDeOpcion("acreditacion", false, previo, true);
    expect(encendido.diseno).toBe("calc-muestra");
    expect(perfilDeOpcion("acreditacion", false, encendido, false).diseno).toBe("cliente");
  });

  test("los tipos sin interruptor no cambian su diseño", () => {
    expect(perfilDeOpcion("aulas", false, undefined, false).diseno).toBe("calc-muestra");
    expect(perfilDeOpcion("territorial:ump_aleatoria", false, undefined, false).diseno).toBe("hojas-ruta");
    expect(perfilDeOpcion("territorial:conveniencia", false, undefined, true).diseno).toBe("cuotas");
  });

  test("el valor inicial es el diseño guardado y, si no hay, el del tipo nuevo", () => {
    expect(disenoEnCalculoInicial("telefonico", undefined)).toBe(false);
    expect(disenoEnCalculoInicial("acreditacion", undefined)).toBe(true);
    expect(disenoEnCalculoInicial("acreditacion", guardado("acreditacion", "cliente"))).toBe(false);
    expect(disenoEnCalculoInicial("telefonico", guardado("telefonico", "calc-muestra"))).toBe(true);
    // Otro tipo guardado no presta su diseño.
    expect(disenoEnCalculoInicial("telefonico", guardado("aulas", "calc-muestra"))).toBe(false);
  });
});
