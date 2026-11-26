import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// La plataforma se elige una sola vez, en "Origen" (checklist de la subida, 7.1 y 7.2): una segunda elección dentro
// del catálogo dejaba importar de Kobo en "Agregar una fuente", que solo une encuestas de SurveyMonkey.
const leer = (...ruta: string[]) => fs.readFileSync(path.join(__dirname, ...ruta), "utf8");

describe("Carga provider selector semantics", () => {
  it("el catálogo no vuelve a elegir la plataforma", () => {
    const panel = leer("pestanas", "PanelPlataforma.tsx");
    expect(panel).not.toContain("onProviderChange");
    expect(panel).not.toContain("GlidingTabList");
  });

  it("las fuentes son un grupo de radios nativos con nombre, operable por teclado", () => {
    const panel = leer("pestanas", "PanelPlataforma.tsx");
    const inicio = panel.indexOf('className="pulso-catalogo-lista"');
    expect(inicio).toBeGreaterThan(-1);
    const lista = panel.slice(inicio, panel.indexOf("</ul>", inicio));
    expect(lista).toContain('role="radiogroup"');
    expect(lista).toContain("aria-label=");
    expect(lista).toContain('type="radio"');
    expect(lista).toContain("name={grupo}");
    expect(lista).toContain("checked={item.id === elegidoId}");
  });
});
