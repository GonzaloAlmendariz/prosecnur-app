import { describe, expect, it } from "vitest";

import { normalizarConfigDelReparto } from "../../../api/materialTelefonicaReparto";
import { compararConElPromedio, cuotasConUnaPersona, propuestaDeReparto } from "./modeloCargaPareja";

const OPS = ["Ana", "Bruno", "Carla", "Diego"];
const config = (porCuota: Record<string, string[]>, casos: Record<string, number>) => normalizarConfigDelReparto({
  campaign_id: "telefonica.principal", revision: 1, estratos: ["Región"], responsables: OPS,
  asignacion: { variable_cuota: "Región", semilla: 1, operadores_por_cuota: porCuota, carga: {} },
  reparto: {
    disponible: true, cuotas: Object.entries(casos).map(([valor, n]) => ({ valor, casos: n })),
    por_operador: OPS.map((operador) => {
      const suyos = Object.fromEntries(Object.entries(porCuota).filter(([, l]) => l.includes(operador)).map(([q, l]) => [q, casos[q] / l.length]));
      return { operador, carga: 1, casos: suyos, total: Object.values(suyos).reduce((a, b) => a + b, 0) };
    }),
    sin_operadores: [], cuotas_sin_casos: [], sin_asignar: 0,
  },
});

describe("carga de los operadores", () => {
  it("compara con el promedio y no llama normal a una carga desigual", () => {
    expect(compararConElPromedio(125, 100)).toEqual({ texto: "25 % más que el promedio", tono: "alta" });
    expect(compararConElPromedio(84, 100)).toEqual({ texto: "16 % menos que el promedio", tono: "baja" });
    expect(compararConElPromedio(105, 100)?.texto).toBe("Cerca del promedio");
    expect(compararConElPromedio(5, 0)).toBeNull();
  });

  it("nombra las cuotas que dependen de una sola persona", () => {
    const c = config({ Centro: ["Carla"], Sur: ["Ana", "Bruno"], Norte: ["Diego"] }, { Centro: 120, Sur: 80, Norte: 60 });
    expect(cuotasConUnaPersona(c).map((x) => `${x.cuota}: ${x.operador}`)).toEqual(["Centro: Carla", "Norte: Diego"]);
  });

  it("la propuesta cubre esas cuotas, no quita a nadie y baja la carga más alta", () => {
    const c = config({ Centro: ["Carla"], Sur: ["Ana", "Bruno"], Norte: ["Diego"] }, { Centro: 120, Sur: 80, Norte: 60 });
    const p = propuestaDeReparto(c)!;
    const ops = p.asignacion.operadores_por_cuota;
    for (const [q, l] of Object.entries(c.asignacion.operadores_por_cuota)) expect(ops[q].slice(0, l.length)).toEqual(l);
    expect(cuotasConUnaPersona(c, p.asignacion)).toEqual([]);
    expect(p.mayorAntes).toBe(120);
    expect(p.mayorDespues).toBeLessThan(120);
  });

  it("un reparto parejo y cubierto no recibe propuesta", () => {
    expect(propuestaDeReparto(config({ Sur: ["Ana", "Bruno"], Norte: ["Carla", "Diego"] }, { Sur: 80, Norte: 82 }))).toBeNull();
  });
});
