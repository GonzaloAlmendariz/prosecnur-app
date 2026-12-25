import { describe, expect, it } from "vitest";

import { normalizarFichasImprimibles, type FichaImprimible } from "../../../api/materialFichas";
import type { CollectionUnit } from "../../../api/recopiladores";
import { causaDelCambio, CON_FECHA, DESDE_HOY, enOrden, filasDeImpresion, filtrarFilas, opcionesDeFiltro, PENDIENTES, POR_APLICAR, porActualizar, rotuloDeImprimir, SIN_FECHA, TITULAR, TODAS, type FilaDeImpresion } from "./modeloImpresion";

const u = (id: string, codigo: string, role: string, faculty: string, extra: Record<string, unknown> = {}): CollectionUnit => ({
  unit_id: id, label: codigo, role, dimensions: { legacy_ref: codigo, faculty, course_name: `Curso ${codigo}`, ...extra },
});
const ficha = (id: string, x: Partial<FichaImprimible> = {}): FichaImprimible => ({
  unit_id: id, fecha: "", hora: "", aula: "", aplicador: "", visita: "", estado: "sin_generar", generada_en: "", cambios: [], ...x,
});

const filas = filasDeImpresion(
  [
    u("a", "CH 1", "titular", "Derecho"), u("b", "CH 2", "titular", "Ingeniería"),
    u("c", "R 1.1", "chain_reserve", "Derecho", { replacement_order: 1, replacement_for: "CH 1" }),
    u("d", "EXTRA 1", "extra_reserve_pool", "Derecho"), u("e", "FM 1", "fuera_de_muestra", ""),
  ],
  [ficha("a", { fecha: "2026-12-03", hora: "08:00" }), ficha("b", { fecha: "2026-12-01", hora: "18:00", estado: "al_dia" }), ficha("c", { fecha: "2026-12-01", hora: "08:00" })],
);
const base = { rol: TODAS, facultad: TODAS, dia: TODAS, estado: TODAS, busqueda: "" };
const ids = (f: Partial<typeof base>) => filtrarFilas(filas, { ...base, ...f }).map((x) => x.id);

describe("fichas para imprimir", () => {
  it("nombra el lugar en la muestra igual en la tabla y en el filtro", () => {
    expect(filas.map((f) => f.rol)).toEqual(["Titular", "Titular", "Reemplazo 1", "Adicional", "Fuera de la muestra"]);
    expect(filas[2].reemplazaA).toBe("CH 1");
    expect(opcionesDeFiltro(filas).rol.map((o) => o.label)).toEqual(["Toda la muestra (5)", "Titulares (2)", "Reemplazo 1 (1)", "Adicionales (1)", "Fuera de la muestra (1)"]);
  });

  it("filtra por rol, facultad, día, estado y búsqueda sin tildes", () => {
    expect(ids({ rol: TITULAR })).toEqual(["a", "b"]);
    expect(ids({ facultad: "Derecho", dia: CON_FECHA })).toEqual(["a", "c"]);
    expect(ids({ dia: SIN_FECHA })).toEqual(["d", "e"]);
    expect(ids({ dia: "2026-12-01" })).toEqual(["b", "c"]);
    expect(ids({ estado: PENDIENTES, rol: TITULAR })).toEqual(["a"]);
    expect(ids({ busqueda: "ingenieria" })).toEqual(["b"]);
  });

  it("ordena por fecha y hora, y deja al final lo que no tiene fecha", () => {
    expect(enOrden(filas, false)).toEqual(["a", "b", "c", "d", "e"]);
    expect(enOrden(filas, true)).toEqual(["c", "b", "a", "d", "e"]);
  });

  it("dice qué cambió después de generar la ficha", () => {
    expect(causaDelCambio({ cambios: ["aula"] })).toBe("Cambió el aula");
    expect(causaDelCambio({ cambios: ["aula", "enlace"] })).toBe("Cambió el aula y el enlace");
  });

  it("el botón dice cuántas fichas salen", () => {
    expect(rotuloDeImprimir("pdf", 1)).toBe("Generar PDF de 1 ficha");
    expect(rotuloDeImprimir("aplicador", 30)).toBe("Generar 30 fichas por aplicador");
    expect(rotuloDeImprimir("facultad", 1200)).toBe("Generar paquete de 1,200 fichas");
    expect(rotuloDeImprimir("pdf", 0)).toBe("Ninguna ficha elegida");
  });

  it("lee la respuesta del motor aunque un solo cambio llegue sin lista", () => {
    const r = normalizarFichasImprimibles({ fichas: [{ unit_id: "a", estado: "cambio", cambios: "aula" }, { unit_id: "" }], con_agenda: true });
    expect(r.fichas).toHaveLength(1);
    expect(r.fichas[0].cambios).toEqual(["aula"]);
    expect(r).toMatchObject({ con_agenda: true, con_reparto: false });
  });
});

describe("Fichas por actualizar", () => {
  it("son las que tienen fecha y no tienen ficha, y las que cambiaron después de generarse", () => {
    expect(porActualizar({ estado: "sin_generar", fecha: "2026-05-04", visita: "", rol: TITULAR })).toBe(true);
    expect(porActualizar({ estado: "cambio", fecha: "", visita: "", rol: TITULAR })).toBe(true);
    expect(porActualizar({ estado: "sin_generar", fecha: "", visita: "", rol: TITULAR })).toBe(false);
    expect(porActualizar({ estado: "al_dia", fecha: "2026-05-04", visita: "", rol: TITULAR })).toBe(false);
  });

  it("un aula agregada a mano pide ficha aunque no tenga fecha", () => {
    expect(filas.filter(porActualizar).map((f) => f.id)).toEqual(["a", "c", "e"]);
  });

  it("un aula aplicada, reemplazada o con rechazo ya no pide ficha", () => {
    for (const visita of ["aplicada", "reemplazada", "rechazo"] as const) {
      expect(porActualizar({ estado: "sin_generar", fecha: "2026-05-04", visita, rol: TITULAR })).toBe(false);
      expect(porActualizar({ estado: "cambio", fecha: "2026-05-04", visita, rol: TITULAR })).toBe(false);
    }
  });

  it("\"Por aplicar\" se ofrece cuando alguna ya no se visita, y la deja fuera", () => {
    const con = filas.map((f) => (f.id === "a" ? { ...f, visita: "aplicada" as const } : f));
    expect(opcionesDeFiltro(filas).estado.map((o) => o.value)).not.toContain(POR_APLICAR);
    expect(opcionesDeFiltro(con).estado.map((o) => o.label)).toContain("Por aplicar (4)");
    expect(filtrarFilas(con, { ...base, estado: POR_APLICAR }).map((f) => f.id)).toEqual(["b", "c", "d", "e"]);
    expect(filtrarFilas(con, { ...base, estado: PENDIENTES }).map((f) => f.id)).toEqual(["c", "d", "e"]);
  });

  it("\"Desde hoy\" deja las visitas de hoy en adelante y solo se ofrece si separa algo", () => {
    const fila = (id: string, fecha: string) => ({
      id, codigo: id, curso: "", facultad: "", rol: "Titular", reemplazaA: "", fecha, hora: "", aula: "", aplicador: "", visita: "",
      estado: "sin_generar", generadaEn: "", cambios: [],
    }) as FilaDeImpresion;
    const filas = [fila("a", "2026-05-03"), fila("b", "2026-05-04"), fila("c", "")];
    const f = { rol: TODAS, facultad: TODAS, dia: DESDE_HOY, estado: TODAS, busqueda: "" };
    expect(filtrarFilas(filas, f, "2026-05-04").map((x) => x.id)).toEqual(["b"]);
    const dias = (hoy: string) => opcionesDeFiltro(filas, hoy).dia.map((o) => o.label);
    expect(dias("2026-05-04")).toContain("Desde hoy (1)");
    expect(dias("2026-05-01").some((d) => d.startsWith("Desde hoy"))).toBe(false);
    expect(dias("2026-06-01").some((d) => d.startsWith("Desde hoy"))).toBe(false);
  });
});
