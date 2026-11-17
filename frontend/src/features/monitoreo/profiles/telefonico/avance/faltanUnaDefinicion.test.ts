import { describe, expect, it } from "vitest";
import { lineaDelAvance, type HechosDeMonitoreo } from "../../../../home/lecturaDeMonitoreo";
import { resumenDelModo } from "../navegacion/barraTelefonica";
import { construirCuotasFaltante, type CuotaDeEntrada } from "./cuotasFaltanteModel";
import { faltanParaLasCuotas, ritmoAlCierre, type VentanaDeCampo } from "./ritmoAlCierre";

/**
 * Cuánto falta para cumplir las cuotas tiene una sola definición (QA del demo
 * telefónico, 2026-11-17): la suma de lo que falta en cada región, sin
 * compensar. El Home decía "faltan 174" (meta menos total), la cabecera
 * "Faltan 176 de 400", Cuotas "necesita 58.7 por día" y Ritmo "hacen falta
 * 58.0". Centro va 52 de 50 y su excedente no cubre a otra región.
 */

function region(id: string, meta: number, efectivas: number): CuotaDeEntrada {
  return {
    id: `phone-quota-region-${id.toLowerCase()}`,
    actor: id,
    universe: 300,
    effective: efectivas,
    partial: 0,
    refusals: 0,
    pending: 100,
    meta,
    dailyPoints: [{ date: "2026-11-16", effective: efectivas }],
  };
}

const regiones = [
  region("Lima", 143, 82),
  region("Norte", 90, 44),
  region("Sur", 67, 32),
  region("Oriente", 50, 16),
  region("Centro", 50, 52),
];

// Campo del 09/11 al 19/11 con corte el 16/11: quedan 3 días.
const ventana: VentanaDeCampo = {
  inicio: "2026-11-09",
  cierre: "2026-11-19",
  corte: "2026-11-16",
  diasTotales: 11,
  diasTranscurridos: 8,
  diasRestantes: 3,
  esperadoPct: (8 / 11) * 100,
};

describe("cuánto falta, una sola definición", () => {
  it("la cabecera, Cuotas y Ritmo dicen 176 y el mismo ritmo necesario", () => {
    const cuotas = construirCuotasFaltante({ cuotas: regiones, segmento: "Región", sinAsignar: null });
    const cabecera = resumenDelModo({
      cuotas: regiones.map((item) => ({ actor: item.actor, meta: item.meta, effective: item.effective, missing: null })),
      variables: regiones.map(() => ({ variable: "Region", meta: 1 })),
      porRevisar: null,
    });
    const ritmo = faltanParaLasCuotas({ cuotas: cuotas.total, meta: 400, efectivas: 226 });

    expect(cuotas.total.faltan).toBe(176);
    expect(cabecera.faltan).toBe(176);
    expect(cabecera.meta).toBe(400);
    expect(ritmo).toBe(176);

    const necesarioEnCuotas = ritmoAlCierre({ efectivas: cuotas.total.efectivasDeMetas, faltan: cuotas.total.faltan, diasConEnvios: 7, ventana });
    const necesarioEnRitmo = ritmoAlCierre({ efectivas: 226, faltan: ritmo, diasConEnvios: 7, ventana });
    expect(necesarioEnCuotas).toEqual(necesarioEnRitmo);
    expect(necesarioEnRitmo.estado === "no-alcanza" ? necesarioEnRitmo.necesario.toFixed(1) : null).toBe("58.7");
  });

  it("sin cuotas con meta, Ritmo cae a la meta del proyecto menos las efectivas", () => {
    expect(faltanParaLasCuotas({ cuotas: null, meta: 400, efectivas: 226 })).toBe(174);
    expect(faltanParaLasCuotas({ cuotas: { meta: null, faltan: null }, meta: 400, efectivas: 226 })).toBe(174);
    expect(faltanParaLasCuotas({ cuotas: null, meta: null, efectivas: 226 })).toBeNull();
  });

  it("el Home no publica meta menos total como lo que falta", () => {
    const hechos: HechosDeMonitoreo = {
      family: "telefonico",
      has_snapshot: true,
      collected: 1401,
      valid: 226,
      target: 400,
      avance_pct: 56.5,
      alerts: 0,
      valid_label: "efectivas",
      actors_count: 5,
      actors_done: 1,
    };
    expect(lineaDelAvance(hechos)).toBe("226 de 400 efectivas");
    // Si el overview publica la suma por región, el Home dice la misma cifra que Monitoreo.
    expect(lineaDelAvance({ ...hechos, faltan: 176 })).toBe("226 de 400 efectivas, faltan 176");
  });
});
