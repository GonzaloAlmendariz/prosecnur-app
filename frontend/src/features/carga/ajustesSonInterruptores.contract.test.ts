import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Un ajuste que QUEDA PUESTO es un interruptor (`components/Switch` o `PulsoSwitch`) y la
 * selección dentro de una lista también (`PulsoSwitch` por fila). El usuario
 * volvió a encontrar casillas en Carga, así que el inventario se fija aquí: una
 * casilla nueva en estos archivos hace caer el test.
 */
const leer = (rel: string) => fs.readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const casillas = (src: string) => (src.match(/type="checkbox"/gu) ?? []).length;

// Cada archivo migrado al interruptor del kit queda sin casillas; la casilla nativa no vuelve.
const CASILLAS_PERMITIDAS: Record<string, number> = {
  "./BasesPanel.tsx": 0,
  "./independiente/SmDecisionSuite.tsx": 0,
  "./independiente/IndependentSiblingsWizard.tsx": 0,
  "./ReconciliacionExtraDialog.tsx": 0,
  "./AcreditacionBatchPanel.tsx": 0,
  "./CargaPage.tsx": 0,
  "./CargaUniverseFilter.tsx": 0,
};

// Ajustes que quedan puestos: cada rótulo vive junto a un `<Switch`.
const INTERRUPTORES: Array<[string, string]> = [
  ["./CargaUniverseFilter.tsx", "Usar una variable real/prueba"],
  ["./pestanas/PanelPlataforma.tsx", "Incluir respuestas parciales"],
  ["./independiente/SmDecisionSuite.tsx", "Mostrar solo casos observados"],
  ["./independiente/SmDecisionSuite.tsx", "Mostrar solo respuestas casi completas"],
  ["./independiente/SmDecisionSuite.tsx", "Rescatar parciales con avance suficiente"],
  ["./independiente/SmDecisionSuite.tsx", "Permitir repetidos en la base"],
  ["./independiente/SmDecisionSuite.tsx", "Permitir rechazos en la base"],
  ["./pestanas/variables/CodificacionDeLaBase.tsx", "La base ya viene codificada"], // ADR 0106
];

describe("Carga: ajustes con interruptor, selección con casilla", () => {
  it.each(Object.entries(CASILLAS_PERMITIDAS))("%s no suma casillas fuera de la selección", (archivo, n) => {
    expect(casillas(leer(archivo))).toBe(n);
  });

  it("lo que salió de CargaPage a pestanas/ tampoco suma casillas", () => {
    const dir = fileURLToPath(new URL("./pestanas/", import.meta.url));
    const archivos = fs.readdirSync(dir).filter((f) => /\.tsx?$/u.test(f) && !/\.test\./u.test(f));
    expect(archivos.length).toBeGreaterThan(10);
    for (const f of archivos) {
      expect(casillas(fs.readFileSync(dir + f, "utf8")), f).toBe(0);
    }
  });

  it.each(INTERRUPTORES)('%s: "%s" es un interruptor', (archivo, rotulo) => {
    const src = leer(archivo);
    // `Switch` lo nombra con `ariaLabel`; `PulsoSwitch` (kit) con su `label` visible.
    const i = Math.max(src.indexOf(`ariaLabel="${rotulo}"`), src.indexOf(`label="${rotulo}"`));
    expect(i, `no se encontró el interruptor "${rotulo}"`).toBeGreaterThan(-1);
    expect(Math.max(src.lastIndexOf("<Switch", i), src.lastIndexOf("<PulsoSwitch", i))).toBeGreaterThan(src.lastIndexOf("/>", i));
  });

  it("la piel del interruptor no reimplementa la geometría de la casa", () => {
    const css = leer("./carga-v2.css");
    expect(css).not.toMatch(/\.pulso-carga-universe-switch\s*>\s*span/u);
    const piel = css.match(/\.pulso-carga-switch\s*\{([^}]*)\}/u)?.[1] ?? "";
    expect(piel).toMatch(/--pulso-switch-accent/u);
    expect(piel).not.toMatch(/(?:^|;)\s*(?:width|height|left|transform)\s*:/u);
  });
});
