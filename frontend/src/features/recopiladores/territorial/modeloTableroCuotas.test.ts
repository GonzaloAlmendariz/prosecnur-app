import { describe, expect, it } from "vitest";

import { normalizarUnidadesTerritoriales, type AsignacionTerritorial } from "../../../api/materialTerritorial";
import { armarTableroCuotas, SIN_UNIDAD } from "./modeloTableroCuotas";
import { UNIDADES_DECLARADAS } from "./unidadesDeclaradas.fixture";

const unidades = normalizarUnidadesTerritoriales(UNIDADES_DECLARADAS);
const asignacion = (filas: { id_manzana: string; codigo: string; role?: string }[]) => ({
  equipo: [{ codigo: "P105", nombre: "Karina Rojas" }, { codigo: "P106", nombre: "Pablo Delgado" }],
  asignacion: filas.map((f) => ({ role: "ficha", ...f })),
}) as unknown as AsignacionTerritorial;

describe("armarTableroCuotas", () => {
  it("agrupa las fichas por su sede o zona y cuenta las asignadas y la carga de cada persona", () => {
    const r = armarTableroCuotas(unidades, asignacion([{ id_manzana: "F001", codigo: "P105" }]));
    expect(r?.tablero.total).toBe(2);
    expect(r?.tablero.asignadas).toBe(1);
    expect(r?.tablero.distritos.map((d) => [d.distrito, d.total, d.asignadas])).toEqual([["Comas", 2, 1]]);
    expect(r?.tablero.equipo.map((p) => [p.codigo, p.asignadas])).toEqual([["P105", 1], ["P106", 0]]);
    expect(r?.tablero.distritos[0].umps.map((u) => [u.label, u.codigo])).toEqual([["Ficha 1", "P105"], ["Ficha 2", null]]);
  });

  it("cada ficha sabe a qué unidad de Zonas lleva", () => {
    const r = armarTableroCuotas(unidades, asignacion([]));
    expect(r?.unidadDeFicha.get("F002")).toBe("zona-150110");
  });

  it("una fila con otro rol o sin código no cuenta como asignación de ficha", () => {
    const r = armarTableroCuotas(unidades, asignacion([{ id_manzana: "F001", codigo: "P105", role: "titular" }, { id_manzana: "F002", codigo: "" }]));
    expect(r?.tablero.asignadas).toBe(0);
  });

  it("una ficha con dos filas en la asignación cuenta una vez, con el primer encuestador", () => {
    const r = armarTableroCuotas(unidades, asignacion([{ id_manzana: "F001", codigo: "P105" }, { id_manzana: "F001", codigo: "P106" }]));
    expect(r?.tablero.asignadas).toBe(1);
    expect(r?.tablero.equipo.map((p) => [p.codigo, p.asignadas])).toEqual([["P105", 1], ["P106", 0]]);
  });

  it("el total del tablero es el de las fichas del envío: una ficha sin sede o zona declarada va en su propio grupo", () => {
    const suelta = { ...unidades.fichas[0], unit_id: "F099", label: "Ficha 99", zona_o_area: "999999", sede: null };
    const r = armarTableroCuotas({ ...unidades, fichas: [...unidades.fichas, suelta] }, asignacion([]));
    expect(r?.tablero.total).toBe(3);
    expect(r?.tablero.distritos.map((d) => [d.distrito, d.total])).toEqual([["Comas", 2], [SIN_UNIDAD, 1]]);
    expect(r?.unidadDeFicha.has("F099")).toBe(false);
  });

  it("sin fichas (se asignan zonas) no hay tablero: basta la tabla", () => {
    expect(armarTableroCuotas({ ...unidades, fichas: [] }, null)).toBeNull();
    expect(armarTableroCuotas(null, null)).toBeNull();
  });
});
