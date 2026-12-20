// R1 y R2 de la auditoría estética (2026-12-09): Gráficos usa la cabecera de pestaña de Carga a Analítica
// (CabeceraDePestana) en sus pestañas (cuatro desde GI1, 2026-12-19), montada una vez en la barra del informe; ninguna pestaña dibuja su propio
// título, y deshacer y rehacer viven en la barra de la lámina.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = path.dirname(fileURLToPath(import.meta.url));
const leer = (rel: string) => fs.readFileSync(path.join(dir, rel), "utf8");

const PESTANAS = [
  "laminas/LaminasWorkbench.tsx",
  "informe/PestanaInforme.tsx",
  "salida/PestanaSalida.tsx",
  "salida/RevisionPrevia.tsx",
  "salida/ExportarSalida.tsx",
  "estilo/PestanaEstilo.tsx",
  "estiloInforme/PestanaEstiloInforme.tsx",
  "plantillas/PestanaPlantillas.tsx",
];

describe("cabecera única de Gráficos", () => {
  it("la barra del informe es la cabecera de pestaña del módulo", () => {
    const barra = leer("laminas/BarraLaminas.tsx");
    expect(barra).toContain("<CabeceraDePestana");
    expect(barra).toContain('seccion="Gráficos"');
    expect(barra).not.toContain("PlanCoverageBadge");
  });

  it("ninguna pestaña dibuja su propio título", () => {
    for (const rel of PESTANAS) {
      const fuente = leer(rel);
      expect(fuente, rel).not.toMatch(/<TabHeading\b/);
      expect(fuente, rel).not.toMatch(/<h2\b/);
    }
  });

  it("deshacer y rehacer van en la barra de la lámina", () => {
    expect(leer("laminas/VisorLamina.tsx")).toContain("<DeshacerEnBarra />");
    expect(leer("laminas/BarraLaminas.tsx")).not.toMatch(/aria-label="Deshacer"/);
  });
});
