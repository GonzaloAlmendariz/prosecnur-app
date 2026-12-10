import { describe, expect, it } from "vitest";
import { ORDEN_DE_AREAS, RELEASE_NOTES } from "./releaseNotes";

// Las Novedades hablan a quien usa la app (Ajustes, Novedades). Este contrato
// frena lo que las volvía notas de desarrollador: nombres internos, archivos,
// PR y ADR, jerga técnica y párrafos sin decidir qué importa.
const VETADAS: Array<[RegExp, string]> = [
  [/\bADR\b/, "ADR"],
  [/\bPR\b|pull request/i, "PR"],
  [/`/, "comillas de código"],
  [/\.(tsx?|cjs|mjs|R|json|css)\b/, "nombre de archivo"],
  [/\b(backend|frontend|endpoint|payload|cach[eé]|store|commit|refactor|SHA|stack|runtime|bundle|render(?:iza)?)\b/i, "jerga técnica"],
  [/\bmotor\b/i, "el motor"],
  [/\b(null|undefined|NA)\b/, "valor de programación"],
  [/\bsid\b|\bjobs?\b|\bplumber\b|\bcallr\b/i, "nombre interno"],
  [/—/, "raya"],
  [/·/, "punto medio"],
  [/\bpermite\b|\bposibilita\b/i, "\"permite\""],
  [/[«»]/, "comillas angulares"],
  [/\bestrena|\bnace\b|^Llegan? |\bllegan? (?:el|la|los|las|un|una)\b/i, "giro publicitario"],
  [/listas? para usar|al instante|te lleva|de un vistazo|por fin|sin complicaciones/i, "fórmula de relleno"],
];

describe("Novedades para la persona usuaria", () => {
  it("la más reciente va primero y las fechas no retroceden", () => {
    const fechas = RELEASE_NOTES.map((nota) => nota.date);
    expect(fechas).toEqual([...fechas].sort().reverse());
  });

  it("cada versión trae fecha y entre 1 y 9 cambios", () => {
    for (const nota of RELEASE_NOTES) {
      expect(nota.date, nota.version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(nota.cambios.length, nota.version).toBeGreaterThanOrEqual(1);
      expect(nota.cambios.length, nota.version).toBeLessThanOrEqual(9);
    }
  });

  it("cada cambio es corto, termina en punto y no repite el área como prefijo", () => {
    for (const nota of RELEASE_NOTES) {
      for (const cambio of nota.cambios) {
        const donde = `${nota.version}: ${cambio.texto}`;
        expect(ORDEN_DE_AREAS, donde).toContain(cambio.area);
        expect(cambio.texto.length, donde).toBeLessThanOrEqual(240);
        expect(cambio.texto.trim().endsWith("."), donde).toBe(true);
        expect(cambio.texto.startsWith(`${cambio.area}:`), donde).toBe(false);
      }
    }
  });

  it("no usa nombres internos, archivos ni jerga de desarrollo", () => {
    const hallazgos: string[] = [];
    for (const nota of RELEASE_NOTES) {
      for (const texto of nota.cambios.map((cambio) => cambio.texto)) {
        for (const [patron, motivo] of VETADAS) {
          if (patron.test(texto)) hallazgos.push(`${nota.version} (${motivo}): ${texto}`);
        }
      }
    }
    expect(hallazgos).toEqual([]);
  });

  it("el caso vetado se detecta (el contrato no está verde por ausencia)", () => {
    const relleno = "Llega el tablero nuevo, que se actualiza al instante.";
    expect(VETADAS.filter(([patron]) => patron.test(relleno)).map(([, motivo]) => motivo)).toEqual(["giro publicitario", "fórmula de relleno"]);
    const malo = "Gráficos: el backend devuelve null en reporte_plan.R (ADR 0065) — PR 12.";
    const motivos = VETADAS.filter(([patron]) => patron.test(malo)).map(([, motivo]) => motivo);
    expect(motivos).toEqual(expect.arrayContaining(["ADR", "PR", "nombre de archivo", "jerga técnica", "valor de programación", "raya"]));
  });
});
