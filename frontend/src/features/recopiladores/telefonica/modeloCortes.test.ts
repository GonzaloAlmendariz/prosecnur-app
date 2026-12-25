// Los cortes de supervisión sin React (ADR 0155 §2): fechas inclusivas, cruces, nombres romanos por orden de
// fecha inicial, estados con la fecha de hoy inyectada, el cronograma por día y el orden de la base.
import { describe, expect, it } from "vitest";

import type { CorteDeSupervision } from "../../../api/materialTelefonicaSupervision";
import {
  agruparSospechosos,
  AVISO_FECHAS_AL_REVES,
  AVISO_FECHAS_FALTAN,
  COLUMNAS_DEL_SUPERVISOR,
  columnasDeLaBase,
  columnasDelCorte,
  diasDelCronograma,
  estadoCalculado,
  estadoDelCorte,
  estadosDeLaLeyenda,
  fechasPorDefecto,
  hoyIso,
  nombrarCortes,
  rangoCorto,
  romano,
  rotuloDelEstado,
  sePuedeGenerar,
  tituloDelCorte,
  validarCorteNuevo,
} from "./modeloCortes";

const corte = (desde: string, hasta: string, extra: Partial<CorteDeSupervision> = {}): CorteDeSupervision => ({
  id: `corte-${desde}`, desde, hasta, nombre: "", estado: null, estado_texto: "", casos: null, por_motivo: null, generada: null, ...extra,
});

const CORTES = [corte("2026-11-30", "2026-12-02"), corte("2026-11-23", "2026-11-25"), corte("2026-11-26", "2026-11-28")];

describe("nombres de los cortes", () => {
  it("se derivan del orden por fecha inicial, en números romanos, y van con sus fechas", () => {
    const nombrados = nombrarCortes(CORTES);
    expect(nombrados.map((c) => [c.nombre, c.desde])).toEqual([
      ["Corte I", "2026-11-23"], ["Corte II", "2026-11-26"], ["Corte III", "2026-11-30"],
    ]);
    expect(tituloDelCorte(nombrados[1])).toBe("Corte II, encuestas del 26 al 28 nov");
    expect(rangoCorto(nombrados[2])).toBe("30 nov al 2 dic");
    expect([1, 4, 9, 12, 14, 40].map(romano)).toEqual(["I", "IV", "IX", "XII", "XIV", "XL"]);
  });
});

describe("validar un corte nuevo", () => {
  it("las fechas son inclusivas: un corte de un día vale y empieza justo después de otro", () => {
    expect(validarCorteNuevo("2026-12-03", "2026-12-03", CORTES)).toEqual({ ok: true, corte: { id: "corte-2026-12-03", desde: "2026-12-03", hasta: "2026-12-03" } });
    expect(validarCorteNuevo("2026-11-29", "2026-11-29", CORTES).ok).toBe(true);
  });

  it("la fecha final antes de la inicial se avisa", () => {
    expect(validarCorteNuevo("2026-12-05", "2026-12-04", CORTES)).toEqual({ ok: false, aviso: AVISO_FECHAS_AL_REVES });
  });

  it("una fecha vacía o imposible se avisa", () => {
    expect(validarCorteNuevo("", "2026-12-04", CORTES)).toEqual({ ok: false, aviso: AVISO_FECHAS_FALTAN });
    expect(validarCorteNuevo("2026-02-30", "2026-03-02", CORTES)).toEqual({ ok: false, aviso: AVISO_FECHAS_FALTAN });
  });

  it("un cruce nombra el corte con que choca, también si solo comparten el borde", () => {
    expect(validarCorteNuevo("2026-11-28", "2026-11-29", CORTES)).toEqual({ ok: false, aviso: "Esas fechas se cruzan con el Corte II: cada encuesta va en un solo corte" });
    expect(validarCorteNuevo("2026-11-20", "2026-12-10", CORTES)).toEqual({ ok: false, aviso: "Esas fechas se cruzan con el Corte I: cada encuesta va en un solo corte" });
    expect(validarCorteNuevo("2026-12-02", "2026-12-04", CORTES)).toEqual({ ok: false, aviso: "Esas fechas se cruzan con el Corte III: cada encuesta va en un solo corte" });
  });

  it("propone tres días desde el día después del último corte, o desde hoy", () => {
    expect(fechasPorDefecto(CORTES, "2026-12-01")).toEqual({ desde: "2026-12-03", hasta: "2026-12-05" });
    expect(fechasPorDefecto([], "2026-12-01")).toEqual({ desde: "2026-12-01", hasta: "2026-12-03" });
    expect(fechasPorDefecto(CORTES, "2026-12-20")).toEqual({ desde: "2026-12-20", hasta: "2026-12-22" });
  });
});

describe("estado de un corte con la fecha de hoy", () => {
  const k = corte("2026-11-26", "2026-11-28");
  it("por fechas: próximo, en curso (bordes incluidos) y, cerrado, espera a Monitoreo", () => {
    expect(estadoCalculado(k, "2026-11-25")).toBe("proximo");
    expect(estadoCalculado(k, "2026-11-26")).toBe("en_curso");
    expect(estadoCalculado(k, "2026-11-28")).toBe("en_curso");
    expect(estadoCalculado(k, "2026-11-29")).toBe("esperando");
  });

  it("cerrado con casos queda lista para generar; con la base construida, generada", () => {
    expect(estadoCalculado({ ...k, casos: 31 }, "2026-12-01")).toBe("lista");
    expect(estadoCalculado({ ...k, casos: 31, generada: { archivo: "f-1", en: "2026-12-01", tipo: "excel", url: "" } }, "2026-12-01")).toBe("generada");
  });

  it("manda el estado del backend y su rótulo; sin ellos, el calculado y el de la casa", () => {
    expect(estadoDelCorte({ ...k, estado: "lista" }, "2026-11-20")).toBe("lista");
    expect(estadoDelCorte(k, "2026-11-20")).toBe("proximo");
    expect(rotuloDelEstado({ estado_texto: "Esperando la selección de Monitoreo" }, "esperando")).toBe("Esperando la selección de Monitoreo");
    expect(rotuloDelEstado({ estado_texto: "" }, "en_curso")).toBe("Encuestas en curso");
  });

  it("el nombre del backend se respeta; sin él, se deriva del orden", () => {
    expect(nombrarCortes([corte("2026-11-23", "2026-11-25", { nombre: "Corte I" }), corte("2026-11-26", "2026-11-28")]).map((c) => c.nombre)).toEqual(["Corte I", "Corte II"]);
  });

  it("la base se genera solo con casos elegidos", () => {
    expect(sePuedeGenerar({ ...k, casos: 31 }, "lista")).toBe(true);
    expect(sePuedeGenerar({ ...k, casos: 0 }, "lista")).toBe(false);
    expect(sePuedeGenerar({ ...k, casos: 31 }, "en_curso")).toBe(false);
  });

  it("la leyenda solo muestra Subida a Drive si algún corte lo está", () => {
    expect(estadosDeLaLeyenda(["lista"])).not.toContain("subida");
    expect(estadosDeLaLeyenda(["subida"])[0]).toBe("subida");
  });

  it("hoy sale de la fecha local", () => {
    expect(hoyIso(new Date(2026, 11, 2, 23, 30))).toBe("2026-12-02");
  });
});

describe("cronograma", () => {
  it("un día por columna desde el primer corte hasta el último, con hoy y los fines de semana", () => {
    const dias = diasDelCronograma(CORTES, "2026-12-01");
    expect(dias[0]).toEqual({ iso: "2026-11-23", rotulo: "lun 23 nov", dia: "lun", fecha: "23 nov", finDeSemana: false, hoy: false });
    expect(dias.length).toBe(14);
    expect(dias.filter((d) => d.finDeSemana).map((d) => d.rotulo)).toEqual(["sáb 28 nov", "dom 29 nov", "sáb 5 dic", "dom 6 dic"]);
    expect(dias.find((d) => d.hoy)?.rotulo).toBe("mar 1 dic");
  });

  it("sin cortes, empieza hoy; con cortes largos, llega hasta el último día", () => {
    expect(diasDelCronograma([], "2026-12-01")[0].iso).toBe("2026-12-01");
    const largo = diasDelCronograma([corte("2026-11-01", "2026-11-30")], "2026-12-01");
    expect(largo.length).toBe(31);
  });

  it("cada corte ocupa las columnas de sus fechas", () => {
    const dias = diasDelCronograma(CORTES, "2026-12-01");
    expect(columnasDelCorte(CORTES[2], dias)).toEqual({ inicio: 3, fin: 5 });
    expect(columnasDelCorte(CORTES[0], dias)).toEqual({ inicio: 7, fin: 9 });
  });
});

describe("motivos y base del supervisor", () => {
  it("los sospechosos se agrupan por operador, primero el que tiene más, y la selección aleatoria no entra", () => {
    const caso = (llave: string, responsable: string, detalle = "entrevista corta", supervisar = true, motivo: "sospecha" | "sorteo" = "sospecha") =>
      ({ llave, responsable, fecha: "2026-11-27", motivo, detalle, supervisar });
    const grupos = agruparSospechosos([
      caso("U-1", "Operador 2"), caso("U-2", "Operador 7"), caso("U-3", "Operador 7", "sin envío", false),
      caso("U-4", ""), caso("U-5", "Operador 7", "", true, "sorteo"),
    ]);
    expect(grupos.map((g) => [g.operador, g.casos.length, g.elegidos, g.motivos])).toEqual([
      ["Operador 7", 2, 1, ["entrevista corta", "sin envío"]],
      ["Operador 2", 1, 1, ["entrevista corta"]],
      ["Sin operador", 1, 1, ["entrevista corta"]],
    ]);
  });

  it("la llave primero, luego barrido y plataforma, y al final las siete del supervisor sin proteger", () => {
    const cols = columnasDeLaBase("Código de usuario", ["Nombre", "Responsable", "Status"], ["Duración"], (c) => c === "Nombre");
    expect(cols.map((c) => [c.nombre, c.grupo])).toEqual([
      ["Código de usuario", "cliente"], ["Enumerador", "barrido"], ["Fecha de la llamada", "barrido"], ["Nombre", "cliente"], ["Responsable", "barrido"], ["Status", "barrido"], ["Duración", "plataforma"],
      ...COLUMNAS_DEL_SUPERVISOR.map((n) => [n, "supervisor"]),
    ]);
    expect(cols.filter((c) => !c.protegida).map((c) => c.nombre)).toEqual([...COLUMNAS_DEL_SUPERVISOR]);
    expect(COLUMNAS_DEL_SUPERVISOR[COLUMNAS_DEL_SUPERVISOR.length - 1]).toBe("Status final");
  });
});
