import { describe, expect, it } from "vitest";

import { normalizeEstadoMedicion, type CampanaCatalogo, type RecordatorioDeMedicion } from "../../../api/mailMedicion";
import {
  alternarCampanaEnBrazo,
  avisoDeVentana,
  barrasPorHora,
  campanasDesde,
  campanasParaRecordatorio,
  cifrasDeRecordatorios,
  escalaDePct,
  estiloDeSerie,
  faltaParaLeer,
  formatoHoras,
  formatoOr,
  formatoP,
  kDeN,
  ladoMayor,
  lineaDeLectura,
  nombreDeBrazo,
  recordatorioNuevo,
  pildoraDeEfecto,
  serieNueva,
  textoDiferencia,
  textoIntervalo,
  textoP,
  trazoDeCurva,
  tramosDeVia,
} from "./modeloMedicion";
import type { EfectoDeRecordatorio } from "../../../api/mailMedicion";

const campana = (id: string, extra: Partial<CampanaCatalogo> = {}): CampanaCatalogo => ({
  id, titulo: id, enviado: "2026-11-16T14:30:00Z", fecha: "", hora: "", enviados: null, leida: false, destinatarios: 0, clics: 0, ronda: null, ...extra,
});

// Un efecto orientado: tasa de la hora más tarde menos la de la más temprana.
const efecto = (extra: Partial<EfectoDeRecordatorio> = {}): EfectoDeRecordatorio => ({
  etiqueta: "R2", temprana: "12:30 p. m.", tarde: "8:00 p. m.", pct_temprana: 2.04, pct_tarde: 2.57,
  dif: 0.53, li: 0.22, ls: 0.84, relativo: 26, p: 0.001, p_holm: 0.007, dmd: 0.45, completa: true, ...extra,
});

describe("cifras", () => {
  it("k de n con separador de millares y decimal con punto", () => {
    expect(kDeN(784, 18648)).toBe("784 de 18,648");
    expect(formatoOr(1.5)).toBe("1.50");
    expect(formatoOr(null)).toBe("—");
    expect(formatoP(0.0004)).toBe("< 0.001");
    expect(formatoP(0.046)).toBe("0.046");
    expect(formatoP(0.45)).toBe("0.45");
    expect(textoIntervalo(0.22, 0.84)).toBe("IC 95 %: +0.22 a +0.84");
    expect(textoIntervalo(-0.09, 0.25)).toBe("IC 95 %: −0.09 a +0.25");
    expect(textoP(0.001, 0.007)).toBe("p = 0.001; p ajustado = 0.007");
    expect(textoP(0.0001)).toBe("p < 0.001");
    expect(formatoHoras(3.46)).toBe("3.5 h");
    expect(formatoHoras(0.5)).toBe("30 min");
    expect(formatoHoras(null)).toBe("—");
  });

  it("el brazo se nombra con lo editado, si no con la hora real, si no por su orden", () => {
    expect(nombreDeBrazo("Mañana", "9:30 a. m.", 0)).toBe("Mañana");
    expect(nombreDeBrazo(" ", "9:30 a. m.", 0)).toBe("9:30 a. m.");
    expect(nombreDeBrazo("", "", 1)).toBe("Brazo 2");
  });

  it("la píldora nombra la hora con mayor tasa; verde solo con p ajustado menor que 0.05", () => {
    expect(pildoraDeEfecto(efecto())).toEqual({ texto: "Mayor tasa: 8:00 p. m.", tono: "gana" });
    expect(pildoraDeEfecto(efecto({ p_holm: 0.23 }))).toEqual({ texto: "Mayor tasa: 8:00 p. m.", tono: "neutro" });
    expect(pildoraDeEfecto(efecto({ completa: false })).texto).toBe("Mayor tasa por ahora: 8:00 p. m.");
    expect(pildoraDeEfecto(null).texto).toBe("Sin datos");
    // Sin rótulos verbales.
    expect(JSON.stringify(pildoraDeEfecto(efecto({ p_holm: 0.9 })))).not.toMatch(/Gana|diferencia clara|azar/);
  });

  it("la diferencia se dice a favor de la hora mayor, con su intervalo en ese sentido", () => {
    expect(textoDiferencia(efecto())).toBe("0.53 puntos a favor de 8:00 p. m. (tasa 26 % mayor)");
    // Cuando gana la temprana, el intervalo se da vuelta y el relativo es de la mayor sobre la menor.
    const e = efecto({ temprana: "7:30 a. m.", tarde: "8:00 p. m.", dif: -0.35, li: -0.65, ls: -0.05, relativo: -25 });
    const m = ladoMayor(e);
    expect(m.alta).toBe("7:30 a. m.");
    expect([m.li, m.ls]).toEqual([0.05, 0.65]);
    expect(Math.round(m.relativo ?? 0)).toBe(33);
  });

  it("la cabecera cuenta los recordatorios comparables y cuántos tienen p ajustado menor que 0.05", () => {
    expect(cifrasDeRecordatorios(null)).toEqual({ comparados: null, total: 0, conAjuste: null });
    const r = {
      recordatorios: [{ comparable: true }, { comparable: false }, { comparable: true }],
      analisis: { efectos: [efecto(), efecto({ etiqueta: "R3", p_holm: 0.23 })], efectos_2h: [], franjas: [], franjas_publico: [], rendimiento: [] },
    } as unknown as Parameters<typeof cifrasDeRecordatorios>[0];
    expect(cifrasDeRecordatorios(r)).toEqual({ comparados: 2, total: 3, conAjuste: 1 });
  });
});

describe("lo que falta", () => {
  it("leer pide la audiencia y Mailchimp, en ese orden", () => {
    expect(faltaParaLeer("", true)).toBe("Falta la audiencia de Mailchimp: se elige en Salida a campo, Envío por Mailchimp, paso Audiencia.");
    expect(faltaParaLeer("abc", false)).toBe("Falta conectar Mailchimp.");
    expect(faltaParaLeer("abc", true)).toBe("");
  });

  it("la línea de lectura dice cuándo se leyó y cuántas faltan, con concordancia", () => {
    const fecha = () => "18/11/2026 10:00";
    const e = normalizeEstadoMedicion({ leido_en: "2026-11-18T15:00:00Z", resumen: { por_leer: 1 } });
    expect(lineaDeLectura(e, fecha)).toBe("Leído el 18/11/2026 10:00. Falta leer 1 campaña de la medición.");
    const sin = normalizeEstadoMedicion({ resumen: { por_leer: 3 } });
    expect(lineaDeLectura(sin, fecha)).toBe("Todavía no se lee Mailchimp. Falta leer 3 campañas de la medición.");
  });

  it("el aviso de 24 horas sale sólo si la ventana no está completa", () => {
    const r = (completa: boolean) => ({ ventanas: { h24: { completa } } }) as unknown as Parameters<typeof avisoDeVentana>[0];
    expect(avisoDeVentana(r(false))).toBe("Todavía no pasan 24 horas desde el envío.");
    expect(avisoDeVentana(r(true))).toBe("");
  });
});

describe("series y recordatorios", () => {
  it("una serie nueva no choca de id y no repite campañas", () => {
    const s = serieNueva([{ id: "s2", nombre: "x", campanas: [], via: "", publico: "" }], ["a", "a", "b"]);
    expect(s).toEqual({ id: "s3", nombre: "Serie 2", campanas: ["a", "b"], via: "", publico: "" });
  });

  it("un recordatorio nuevo toma la ronda siguiente", () => {
    expect(recordatorioNuevo([]).etiqueta).toBe("R1");
    const r: RecordatorioDeMedicion = { ronda: 3, etiqueta: "R3", brazos: [{ nombre: "", campanas: [] }, { nombre: "", campanas: [] }], cruce: false };
    expect(recordatorioNuevo([r])).toMatchObject({ ronda: 4, etiqueta: "R4", cruce: false });
  });

  it("una campaña elegida en un brazo sale del otro", () => {
    const r: RecordatorioDeMedicion = { ronda: 1, etiqueta: "R1", brazos: [{ nombre: "", campanas: ["x"] }, { nombre: "", campanas: [] }], cruce: false };
    const r2 = alternarCampanaEnBrazo(r, 1, "x", true);
    expect(r2.brazos.map((b) => b.campanas)).toEqual([[], ["x"]]);
    expect(alternarCampanaEnBrazo(r2, 1, "x", false).brazos[1].campanas).toEqual([]);
    expect(r.brazos[0].campanas).toEqual(["x"]);
  });

  it("se ofrecen primero las campañas de la misma ronda", () => {
    const cat = [campana("a", { ronda: "R2" }), campana("b", { ronda: "R3" }), campana("c")];
    expect(campanasParaRecordatorio({ etiqueta: "R3", ronda: 3 }, cat).map((c) => c.id)).toEqual(["b", "a", "c"]);
  });

  it("las campañas desde el primer envío al correo personal, en hora de Lima", () => {
    const cat = [campana("antes", { enviado: "2026-11-13T12:29:00Z" }), campana("justo", { enviado: "2026-11-13T12:30:00Z" }), campana("sin", { enviado: "" })];
    expect(campanasDesde(cat, "2026-11-13T07:30").map((c) => c.id)).toEqual(["justo", "sin"]);
    expect(campanasDesde(cat, "")).toHaveLength(3);
  });
});

describe("gráficos", () => {
  it("la escala de porcentaje redondea hacia arriba con marcas parejas y tope en 100", () => {
    expect(escalaDePct(4.44)).toEqual({ tope: 5, marcas: [0, 1, 2, 3, 4, 5] });
    expect(escalaDePct(12)).toEqual({ tope: 12.5, marcas: [0, 2.5, 5, 7.5, 10, 12.5] });
    expect(escalaDePct(31).tope).toBe(40);
    expect(escalaDePct(0).tope).toBe(1);
    expect(escalaDePct(99).tope).toBe(100);
  });

  it("la curva va de 0 a 72 horas, ordenada, dentro del lienzo", () => {
    const d = trazoDeCurva([{ horas: 72, pct: 10 }, { horas: 0, pct: 0 }, { horas: 100, pct: 50 }], 10);
    expect(d.startsWith("M44.0 230.0")).toBe(true);
    expect(d.split(" L")).toHaveLength(2);
    expect(d.endsWith("708.0 12.0")).toBe(true);
  });

  it("la quinta serie repite color con otro trazo", () => {
    expect(estiloDeSerie(0)).toEqual({ color: "var(--pulso-data-brazo-a)", trazo: "" });
    expect(estiloDeSerie(4).color).toBe(estiloDeSerie(0).color);
    expect(estiloDeSerie(4).trazo).not.toBe("");
  });

  it("las barras por hora se escalan al máximo y dicen la hora pico", () => {
    const h = Array.from({ length: 24 }, (_, i) => (i === 9 ? 40 : i === 20 ? 10 : 0));
    const b = barrasPorHora(h);
    expect(b.pico).toBe(9);
    expect(b.total).toBe(50);
    expect(b.altos[20]).toBe(25);
    expect(barrasPorHora(Array(24).fill(0)).pico).toBeNull();
  });

  it("la barra de por dónde entraron tiene sus tres tramos", () => {
    const t = tramosDeVia({ institucional: 50, personal: 40, sin_clic: 6, total: 96, pct_institucional: 52.1, pct_personal: 41.7, pct_sin_clic: 6.2 });
    expect(t.map((x) => [x.rotulo, x.n])).toEqual([["Correo institucional", 50], ["Correo personal", 40], ["Sin clic", 6]]);
  });
});
