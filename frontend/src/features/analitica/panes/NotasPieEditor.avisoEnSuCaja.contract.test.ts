// X10 (3): con el aviso de fuente angosto (columna de ajustes a 1366), la acción
// "Escribir la fuente" baja a su fila con flex-basis 100 %; la sangría tiene que
// ir por dentro de ese ancho y no como margen, que la empujaba fuera del aviso.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const css = readFileSync(path.join(aqui, "NotasPieEditor.css"), "utf8");
const tsx = readFileSync(path.join(aqui, "NotasPieEditor.tsx"), "utf8");

describe("aviso de fuente en Notas al pie", () => {
  it("la acción angosta lleva la sangría por dentro y no como margen", () => {
    const bloque = css.slice(css.indexOf("@container (max-width: 639px)"));
    expect(bloque).toMatch(/\.analitica-notas-pie-aviso \.pulso-alert-acciones\s*\{[^}]*margin-inline-start:\s*0/);
    expect(bloque).toMatch(/\.analitica-notas-pie-aviso \.pulso-alert-acciones\s*\{[^}]*padding-inline-start:\s*26px/);
    expect(bloque).toMatch(/box-sizing:\s*border-box/);
    expect(tsx).toContain('className="analitica-notas-pie-aviso"');
  });

  it("el marcador de Fuente cabe en el campo de la columna de ajustes", () => {
    expect(tsx).toContain('placeholder="Institución y año del estudio"');
    expect(tsx).not.toContain("Nombre de la institución y año del estudio");
  });
});
