// Editar un ranking escrito fila por fila. Mata: un bloque que al editarse pierde su número de lugares, la opción con
// texto o su instrucción, filas técnicas que quedan sueltas y una lista de lugares que sobra o se borra estando en uso.
import { describe, expect, it } from "vitest";
import { rowToRecord } from "../parsing/sheetUtils";
import { contraerRanking, motivoParaNoEditar } from "./contraerRanking";
import { leerConfigOrden } from "./modeloOrdenTabla";
import { leerRankingsExpandidos } from "./rankingExpandido";
import { filasDci, wbDci } from "./rankingExpandido.fixture";

const nombres = (wb: ReturnType<typeof wbDci>) => wb.survey.rows.map((_, i) => rowToRecord(wb.survey, i).name);

describe("editar un ranking escrito fila por fila", () => {
  it("queda una sola pregunta de ranking con lo que traía el bloque", () => {
    const wb = wbDci();
    const [r] = leerRankingsExpandidos(wb);
    expect(contraerRanking(wb, r!)).toEqual({ ok: true });
    expect(nombres(wb)).toEqual(["edad", "p2", "p3"]);
    const cfg = leerConfigOrden(rowToRecord(wb.survey, 1));
    // 3 lugares para 3 opciones: sin máximo. "88" pide texto; la instrucción no es la del motor y se conserva.
    // Desde 2026-12-03 los textos leídos quedan explícitos y sin trato (decisión de Gonzalo).
    expect(cfg).toMatchObject({ maximo: null, otro: "88", otroTexto: "¿Qué otro medio?", sola: "", texto: "Ordene los medios que marcó:", trato: "tu" });
    expect(leerRankingsExpandidos(wb)).toEqual([]);
    expect(wb.choices.rows.some((f) => f[0] === "lugares3")).toBe(false);
  });

  it("con menos lugares que opciones, el número de lugares queda como máximo", () => {
    const rows = filasDci();
    rows.splice(10, 1); // un solo puesto
    const wb = wbDci(rows);
    wb.choices.rows = wb.choices.rows.filter((f) => !(f[0] === "lugares3" && f[1] === "3"));
    const [r] = leerRankingsExpandidos(wb);
    expect(r!.lugares).toBe(2);
    contraerRanking(wb, r!);
    expect(leerConfigOrden(rowToRecord(wb.survey, 1))?.maximo).toBe(2);
  });

  it("la lista de lugares que usa otro ranking se conserva", () => {
    const wb = wbDci();
    wb.survey.rows.push(["select_one lugares3", "otra", "Otra", "", "", "", ""]);
    contraerRanking(wb, leerRankingsExpandidos(wb)[0]!);
    expect(wb.choices.rows.filter((f) => f[0] === "lugares3")).toHaveLength(3);
  });

  it("con dos opciones fuera de la tabla no se edita y dice por qué", () => {
    const wb = wbDci();
    wb.choices.rows.push(["medios", "98", "No sabe"], ["medios", "99", "No responde"]);
    const [r] = leerRankingsExpandidos(wb);
    expect(motivoParaNoEditar(["1", "2", "88", "98", "99"], r!)).toMatch(/2 opciones fuera de la tabla/);
    expect(contraerRanking(wb, r!).ok).toBe(false);
    expect(nombres(wb)).toHaveLength(13);
  });
});
