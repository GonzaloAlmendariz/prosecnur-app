import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { cajasDeLaHoja } from "../../test/cajasPropias";

/**
 * **P2 de la pasada de formato — un bloque con marco es un `Panel`.**
 *
 * Cada vista armaba su caja con borde, radio y padding propios: de ahí salen los
 * bloques sin cabecera, las tarjetas de grosores distintos y la meta en sitios
 * distintos. La gramática es una: contenedor `components/Panel`, cifras
 * `CifrasEnTarjeta`, avance `BarraDeAvance`. Este ratchet cuenta, por hoja, las
 * reglas que dibujan una caja (borde sólido, radio y padding en la misma regla)
 * y sólo deja que bajen: una vista que pasa al kit baja su conteo, y una hoja
 * nueva no estrena cajas propias.
 */

const aqui = path.dirname(fileURLToPath(import.meta.url));

function hojas(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return hojas(completo);
    return e.name.endsWith(".css") ? [completo] : [];
  });
}

const rel = (f: string) => path.relative(aqui, f).split(path.sep).join("/");


/** Foto del 2 nov 2026. Sólo baja. */
const SNAPSHOT: Record<string, number> = {
  "armarDesde/armarDesde.css": 1,
  "avisosExportacion/avisosExportacion.css": 3,
  "compartir/compartir.css": 2,
  "estilo/coloresPendientes.css": 1,
  "estilo/coloresRespuestas.css": 3,
  "estilo/estilo.css": 16,
  "estiloInforme/estiloInforme.css": 6,
  "graficadorPicker.css": 5,
  "indice/editorIndice.css": 4,
  "indice/fijadosIndice.css": 2,
  "laminas/barraLaminas.css": 2,
  "laminas/citas/citasAprobadas.css": 2,
  "laminas/colores/coloresGrafico.css": 1,
  "laminas/colores/paletaDelGrafico.css": 3,
  "laminas/contenidoEspecial/contenidoEspecial.css": 2,
  "laminas/datosGrafico.css": 5,
  "laminas/estructuraInforme.css": 2,
  "laminas/guias/guias.css": 3,
  "laminas/inspectorLamina.css": 4,
  "laminas/laminasWorkbench.css": 1,
  // El botón de una opción con dibujo, en su grupo de una sola elección y suelto (antes, la ficha de BarraExtraControl.css).
  "laminas/opcionesDibujadas/opcionesDibujadas.css": 2,
  "laminas/ordenCategorias.css": 2,
  "laminas/panelAvisos.css": 1,
  "laminas/selectores/selectores.css": 5,
  "laminas/visorLamina.css": 3,
  "lineaFijadaRecetario.css": 2,
  "multiapiladas/multiapiladas.css": 2,
  "subpestanas/subpestanas.css": 1,
  "temasEquivalentes/temasEquivalentes.css": 1,
  "v2/styles/editor-v2.css": 311,
  "v2/timeline/slidePicker.css": 5,
  // El marco del lienzo de la tarjeta venía de laminas/tiraMiniaturas.css (3), que salió con la tira (GI3, 19-12).
  "vistaGeneral/vistaGeneral.css": 6,
  "word/word.css": 2,
};

describe("cajas propias (P2)", () => {
  const conteo: Record<string, number> = {};
  for (const f of hojas(aqui)) {
    const n = cajasDeLaHoja(readFileSync(f, "utf8"));
    if (n > 0) conteo[rel(f)] = n;
  }

  it("ninguna hoja suma cajas propias ni aparece una nueva", () => {
    expect(hojas(aqui).length).toBeGreaterThan(40);
    const regresiones = Object.entries(conteo)
      .filter(([f, n]) => n > (SNAPSHOT[f] ?? 0))
      .map(([f, n]) => `${f}: ${SNAPSHOT[f] ?? 0} → ${n}`);
    expect(regresiones, "Un bloque con marco es components/Panel.").toEqual([]);
  });

  it("el snapshot no guarda conteos que ya bajaron", () => {
    expect(Object.keys(SNAPSHOT).length).toBeGreaterThan(5);
    const viejos = Object.entries(SNAPSHOT)
      .filter(([f, n]) => (conteo[f] ?? 0) < n)
      .map(([f, n]) => `${f}: ${n} → ${conteo[f] ?? 0}`);
    expect(viejos).toEqual([]);
  });

  it("el detector reconoce una caja", () => {
    expect(cajasDeLaHoja(".a { border: 1px solid red; border-radius: 4px; padding: 8px; }")).toBe(1);
    expect(cajasDeLaHoja(".a { border-radius: 4px; padding: 8px; }")).toBe(0);
    // Una caja repartida en dos reglas también es caja (el punto ciego que dejó pasar `.cmv2-panel` y `SettingBlock`).
    expect(cajasDeLaHoja(".a { border: 1px solid red; border-radius: 4px; }\n.b { color: red; }\n.a { padding: 8px; }")).toBe(1);
    expect(cajasDeLaHoja("@media (max-width: 800px) { .a { padding: 8px; } }\n.a { border: 1px solid red; border-radius: 4px; }")).toBe(1);
  });
});
