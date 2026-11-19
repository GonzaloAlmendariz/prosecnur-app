/**
 * Cabecera "Diseño vigente" de aulas (Gonzalo, 2026-11-14: "Toda esta sesión
 * puede integrarse mejor, tener geometrías más coherentes y verse más
 * profesional"). Eran cuatro piezas apiladas, cada una con su marco: una línea
 * suelta, cuatro tarjetas, una banda morada a lo ancho con los indicadores sin
 * cifra y cuatro colores sin jerarquía.
 *
 * Ahora es un solo Panel: cabecera con título y recorrido, la procedencia del
 * marco como aviso con su acción, y una sola rejilla de celdas pares donde
 * entran también los indicadores sin cifra.
 */
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  CalcMuestraAulasState,
  CalcMuestraEstudio,
  CalcMuestraWorkspace,
} from "../../../../api/client";
import { ResumenDiseno } from "../ResumenDiseno";
import { DESTINO_RECONSTRUIR_MARCO } from "../AvisoProcedenciaMarco";
import type { MotorEfectivo } from "../usePerfilEfectivo";

const normalizeDistribution = vi.hoisted(() => vi.fn());

vi.mock("../../../../api/calcMuestraDistribucionI19", () => ({
  normalizeCalcMuestraDistribucionI19: normalizeDistribution,
}));
vi.mock("../../store", () => ({
  useMotorStore: (selector: (state: unknown) => unknown) => selector({
    resetCanon: () => {},
    decisiones: { escenario: "e1", opcionalesActivos: [] },
  }),
}));

const css = readFileSync(new URL("../motor.css", import.meta.url), "utf8");

const workspace = {
  aulas_config: { criterios_seleccion: { byVariable: {} } },
  motor_recorrido: { decisiones: { escenario: "e1" } },
} as unknown as CalcMuestraWorkspace;

/** Un marco construido, con cifras, sin firma de sus bases: el caso de qa3_dos. */
const aulasState = {
  frame: {
    frame_hash: "frame-cabecera",
    criterios_seleccion: { byVariable: {} },
    perfil: { universo: 29090, aulas_totales: 5263, poblacion_n: 21365 },
    audit: [
      { metric: "input_rows", value: "29090" },
      { metric: "classroom_n", value: "5263" },
    ],
  },
} as unknown as CalcMuestraAulasState;

const motor = {
  perfil: { nombre: "Estudio 2026", esEjemplo: false },
  usaProyecto: true,
  marcaFuente: "Proyecto activo",
  tocado: false,
} as MotorEfectivo;

const sinCalculo = { componentes: [] } as unknown as CalcMuestraEstudio;
const fuentes = [{ role: "estudiantes", file_id: "f1", sheet: "MATRICULADO" }];

function montar(conRouter = false) {
  const nodo = (
    <ResumenDiseno
      motor={motor}
      estudio={sinCalculo}
      workspace={workspace}
      aulasState={aulasState}
      fuentesActuales={fuentes}
    />
  );
  return renderToStaticMarkup(conRouter ? <MemoryRouter>{nodo}</MemoryRouter> : nodo);
}

/** Las reglas CSS cuyo selector menciona `fragmento`, sin comentarios. */
function reglasDe(fragmento: string): string[] {
  const limpio = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...limpio.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((m) => m[1].includes(fragmento))
    .map((m) => `${m[1].trim()} { ${m[2].trim()} }`);
}

beforeEach(() => {
  normalizeDistribution.mockReset();
});

describe("cabecera Diseño vigente: un solo panel", () => {
  it("la raíz es el Panel del kit y no hay piezas con marco propio fuera de él", () => {
    const html = montar();
    expect(html.startsWith('<section class="pulso-panel')).toBe(true);
    expect(html).toContain("rec-resumen-shell");
    expect(html).not.toContain("rec-resumen-vacios");
  });

  it("el título es un encabezado en tipografía normal y el recorrido su subtítulo", () => {
    const html = montar();
    expect(html).toMatch(/<h2[^>]*>Diseño vigente<\/h2>/);
    expect(html).not.toContain("<small>Diseño vigente</small>");
    expect(html).toContain("Universo");
    expect(html).toContain("aulas");
  });
});

describe("una sola rejilla de celdas pares", () => {
  it("sin resultado las cuatro celdas pendientes son una sola, y las del marco siguen pares", () => {
    const html = montar();
    const grupo = html.match(/<div class="rec-resumen"[^>]*>/)?.[0] ?? "";
    expect(grupo).toContain('data-qa-geometry-contract="equal"');
    // Cuatro del marco, con cifra, más la celda agrupada del resultado.
    expect(html.match(/<div class="rec-resumen-item"/g)?.length).toBe(5);
    expect(html.match(/data-agrupada="true"/g)?.length).toBe(1);
    expect(html.match(/data-qa-geometry-member/g)?.length).toBe(4);
    for (const rotulo of ["Muestra objetivo", "Sobremuestra operativa", "Se dimensiona con", "Aulas que pide el cálculo"]) {
      expect(html).not.toContain(`<small>${rotulo}</small>`);
      expect(html).toContain(rotulo);
    }
    // La celda agrupada lleva un rótulo propio; los cuatro nombres van en su título, no encadenados con comas.
    expect(html).toContain("<small>Resultado del cálculo</small>");
    expect(html).not.toContain("<small>Muestra objetivo, ");
  });

  it('el estado pendiente se dice una sola vez, sin jerga del motor', () => {
    const html = montar();
    expect(html.match(/>Por calcular</g)?.length).toBe(1);
    expect(html.match(/Se calcula en Cálculo/g)?.length).toBeLessThanOrEqual(2); // el span y el title de la celda
    expect(html).not.toContain("Sin cifra todavía");
    expect(html).not.toContain("P1, Universidad");
    expect(html).not.toContain(", R,");
    expect(html).toContain("Se calcula en Cálculo");
  });

  it("la celda agrupada ocupa el ancho completo y la tira baja a una sola línea a 700 px de alto", () => {
    const limpio = css.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(limpio).toMatch(/\.rec-resumen-item\[data-agrupada\]\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/);
    expect(limpio).toMatch(/@media \(max-height: 700px\)[\s\S]*\.rec-resumen-item-copy\s*\{[^}]*flex-direction:\s*row/);
  });
});

describe("procedencia del marco: aviso con su acción", () => {
  it("dice la causa y ofrece ir a reconstruir por dirección canónica", () => {
    const html = montar(true);
    expect(html).toContain("No consta de qué bases salió el marco");
    expect(html).toMatch(/<button[^>]*>[\s\S]*Abrir Fuentes/);
    expect(DESTINO_RECONSTRUIR_MARCO).toBe(
      "/calc-muestra?modo=opinion-universitaria&seccion=definicion&pestana=def-bases",
    );
  });

  it("fuera de un router el aviso sigue y solo cae la acción", () => {
    const html = montar(false);
    expect(html).toContain("No consta de qué bases salió el marco");
    expect(html).not.toContain("Abrir Fuentes");
  });

  it('"Cifras del proyecto" es texto secundario neutro, no verde', () => {
    expect(montar()).toContain("Cifras del proyecto");
    expect(reglasDe("rec-cabecera-perfil").join("\n")).not.toContain("success");
  });
});

describe("tipografía y color de la cabecera", () => {
  it("ningún rótulo de la cabecera va en versalitas", () => {
    const enMayusculas = reglasDe(".rec-").filter((r) => /text-transform:\s*uppercase/.test(r));
    expect(enMayusculas).toEqual([]);
    expect(montar()).not.toContain(">EJEMPLO<");
  });

  it("un solo tono de ícono y la cifra en tinta neutra: el color no distingue celdas", () => {
    expect(reglasDe("data-tone")).toEqual([]);
    expect(montar()).not.toContain("data-tone=");
  });
});
