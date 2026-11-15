// X10 (3): con el aviso de fuente angosto (columna de ajustes a 1366), la acción
// "Escribir la fuente" baja a su fila con flex-basis 100 %; la sangría tiene que
// ir por dentro de ese ancho y no como margen, que la empujaba fuera del aviso.
// Desde A10 lo resuelve el Alert del kit para todos los módulos.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const css = readFileSync(path.join(aqui, "NotasPieEditor.css"), "utf8");
const tsx = readFileSync(path.join(aqui, "NotasPieEditor.tsx"), "utf8");

describe("aviso de fuente en Notas al pie", () => {
  it("la acción angosta lleva la sangría por dentro y no como margen: lo resuelve el Alert del kit (A10)", () => {
    const kit = readFileSync(path.join(aqui, "..", "..", "..", "components", "alert.css"), "utf8");
    const bloque = kit.slice(kit.indexOf("@container (max-width: 639px)"));
    expect(bloque).toMatch(/\.pulso-alert-acciones\s*\{[^}]*margin-inline-start:\s*0/);
    expect(bloque).toMatch(/\.pulso-alert-acciones\s*\{[^}]*padding-inline-start:\s*26px/);
    expect(bloque).toMatch(/box-sizing:\s*border-box/);
    // Sin el parche local que lo compensaba solo en Notas al pie.
    expect(css).not.toMatch(/\.analitica-notas-pie-aviso \.pulso-alert-acciones/);
    expect(tsx).toContain('className="analitica-notas-pie-aviso"');
  });

  it("el marcador de Fuente cabe en el campo de la columna de ajustes", () => {
    expect(tsx).toContain('placeholder="Institución y año del estudio"');
    expect(tsx).not.toContain("Nombre de la institución y año del estudio");
  });
});
