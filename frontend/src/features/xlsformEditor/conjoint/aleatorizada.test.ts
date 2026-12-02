// Respuesta aleatorizada, diseño aprobado por Gonzalo el 2026-12-02. Mata: un sorteo guardado en la base, una
// estimación que no descuenta los "Sí" del sorteo, un dado leído como moneda y un borrado que deja colgada a otra fila.
import { describe, expect, it } from "vitest";
import { buildXlsformIndex } from "../parsing/buildIndex";
import type { XlsformEditorWorkbook } from "../types";
import { aleatorizadaInicial, estimar, INSTRUCCION, insertarAleatorizada, leerAleatorizadas, quitarAleatorizada, reemplazarAleatorizada } from "./modeloAleatorizada";

const vacio = (): XlsformEditorWorkbook => ({
  survey: { columns: ["type", "name", "label"], rows: [["integer", "edad", "Edad"]] },
  choices: { columns: ["list_name", "name", "label"], rows: [] },
  settings: { columns: ["form_title"], rows: [["Demo"]] },
});
const diseno = () => ({ ...aleatorizadaInicial("ra"), pregunta: "¿Alguna vez ha ofrecido dinero a un funcionario?" });
const destino = { despuesDeFila: 0, seccionFila: null };

describe("respuesta aleatorizada", () => {
  it("escribe la instrucción y la pregunta Sí/No, sin ningún cálculo ni sorteo en el formulario", () => {
    const wb = vacio();
    expect(insertarAleatorizada(wb, buildXlsformIndex(wb).structure, destino, diseno()).ok).toBe(true);
    const col = (c: string) => wb.survey.columns.indexOf(c);
    expect(wb.survey.rows.map((r) => [r[col("type")], r[col("name")]])).toEqual([
      ["integer", "edad"], ["note", "ra_instruccion"], ["select_one ra_si_no", "ra_respuesta"],
    ]);
    expect(wb.survey.rows.some((r) => r.join(" ").includes("random("))).toBe(false);
    expect(wb.choices.rows.map((c) => c[2])).toEqual(["Sí", "No"]);
  });

  it("estima descontando los Sí que manda el sorteo", () => {
    // Moneda: 60 % de Sí → (0.6 − 0.5) ÷ 0.5 = 20 %.
    expect(estimar("moneda", 0.6, 400).estimado).toBeCloseTo(0.2, 10);
    expect(estimar("moneda", 0.6, 400).margen).toBeCloseTo(0.096, 3);
    // Dado: 1 a 4 la verdad, 5 Sí, 6 No → (0.3 − 1/6) ÷ (4/6) = 20 %.
    expect(estimar("dado", 0.3, 400).estimado).toBeCloseTo(0.2, 10);
  });

  it("se lee de vuelta, también con dado, y se reemplaza en su lugar", () => {
    const wb = vacio();
    insertarAleatorizada(wb, buildXlsformIndex(wb).structure, destino, { ...diseno(), dispositivo: "dado", instruccion: INSTRUCCION.dado });
    const [l] = leerAleatorizadas(wb);
    expect(l!.diseno).toEqual({ ...diseno(), dispositivo: "dado", instruccion: INSTRUCCION.dado });
    expect(reemplazarAleatorizada(wb, l!, diseno()).ok).toBe(true);
    const [l2] = leerAleatorizadas(wb);
    expect(l2!.diseno.dispositivo).toBe("moneda");
    expect(l2!.filas).toEqual([1, 2]);
    expect(wb.choices.rows).toHaveLength(2);
  });

  it("no se borra si otra fila usa la respuesta; sin usos, se borra con su lista", () => {
    const wb = vacio();
    insertarAleatorizada(wb, buildXlsformIndex(wb).structure, destino, diseno());
    wb.survey.columns.push("relevant");
    wb.survey.rows.forEach((r) => r.push(""));
    wb.survey.rows.push(["text", "detalle", "Detalle", "${ra_respuesta} = '1'"]);
    const [l] = leerAleatorizadas(wb);
    const r = quitarAleatorizada(wb, l!);
    expect(r.ok).toBe(false);
    wb.survey.rows.pop();
    expect(quitarAleatorizada(wb, leerAleatorizadas(wb)[0]!).ok).toBe(true);
    expect(wb.survey.rows.map((x) => x[1])).toEqual(["edad"]);
    expect(wb.choices.rows).toEqual([]);
  });
});
