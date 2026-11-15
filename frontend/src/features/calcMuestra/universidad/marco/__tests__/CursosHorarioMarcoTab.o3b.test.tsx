/**
 * Cursos-horario, criterios y radiografía, en el orden del embudo
 * (docs/qa/logica-embudo-cursos-horario-2026-11-15.md, sección 7): estado del
 * marco (barra fija, F106), punto de partida con facultades que participan,
 * salud solo si hay algo que decir, por facultad, reglas comunes, ajuste fino,
 * resultado en todas las facultades (ADR 0058: la matriz al final) y la
 * siguiente decisión. Reemplaza la fila de tres paneles de 5.12, que estiraba
 * "Apagar una lista" al alto de la tabla de facultades.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { CalcMuestraAulasState, CalcMuestraWorkspace } from "../../../../../api/client";
import { AvisoMatrizAtrasada } from "../AvisoMatrizAtrasada";
import { CursosHorarioMarcoTab } from "../CursosHorarioMarcoTab";

const workspace = { version: 2, frame_mode: "opinion_universitaria", aulas_config: {} } as unknown as CalcMuestraWorkspace;

const aulasState = {
  frame: {
    schema: "calc_muestra_aulas_frame_v1",
    frame_hash: "o3b-radiografia",
    aula_frame: Array.from({ length: 4 }, (_, i) => ({ classroom_id: `CH-${i + 1}`, faculty: "PSICOLOGÍA", eligible_n: 30, included: true })),
    audit: [{ metric: "classroom_included_n", value: 4 }],
    warnings: [],
    criterios_catalogo: {
      schema: "calc_muestra_criterios_catalogo_v1",
      variables: [
        {
          id: "session_type",
          scope: "aula",
          label: "Tipo de sesión",
          kind: "flat",
          categories: [{ key: "teorico", label: "Teórico", aulas: 4, por_facultad: [{ facultad: "PSICOLOGÍA", ch: 4 }] }],
        },
      ],
    },
  },
} as unknown as CalcMuestraAulasState;

function render() {
  return renderToStaticMarkup(
    <CursosHorarioMarcoTab
      workspace={workspace}
      aulasState={aulasState}
      facultades={["PSICOLOGÍA"]}
      onWorkspace={() => {}}
      onReconstruir={() => {}}
      puedeReconstruir
    />,
  );
}

const fuente = readFileSync(fileURLToPath(new URL("../CursosHorarioMarcoTab.tsx", import.meta.url)), "utf8");

describe("Cursos-horario: criterios y radiografía en el orden del embudo", () => {
  it("Estado del marco es un Panel que conserva la barra fija", () => {
    const html = render();
    const aplicar = html.indexOf("cmv2-chfp-aplicar");
    expect(aplicar).toBeGreaterThan(-1);
    const tramo = html.slice(html.lastIndexOf("<section", aplicar), html.indexOf("</section>", aplicar));
    expect(tramo).toContain("pulso-panel");
    expect(tramo).toContain("cmv2-chfp-apply");
    expect(tramo).toContain("Estado del marco");
    expect(tramo).toContain("Calcular población y cursos-horario elegibles");
  });

  it("las secciones siguen el orden del embudo", () => {
    const orden = [
      'className="cmv2-crit-apply cmv2-chfp-apply cmv2-chfp-aplicar"',
      "<PuntoDePartidaCH",
      "<SaludCriteriosCard",
      'className="cmv2-chfp-por-facultad"',
      "<ReglasComunesCH",
      "<AjusteFinoCH",
      'className="cmv2-chfp-corte"',
      "<PanoramaCursosHorario",
      "<MatrizCascadaCriterios",
      "<SiguienteDecisionCH",
    ].map((marca) => fuente.indexOf(marca));
    expect(orden.every((i) => i > -1)).toBe(true);
    expect(orden).toEqual([...orden].sort((a, b) => a - b));
  });

  it("facultades que participan van en el punto de partida y no en una fila de tres", () => {
    const html = render();
    expect(html).not.toContain("calc-muestra/radiografia-fila");
    const partida = html.indexOf("Punto de partida");
    const facultades = html.indexOf("Facultades que participan");
    expect(partida).toBeGreaterThan(-1);
    expect(facultades).toBeGreaterThan(partida);
  });

  it("reglas comunes y ajuste fino se alcanzan aunque el marco no sea publicable (C4)", () => {
    // El fixture no trae radiografía: la sección por facultad queda fuera y el
    // aviso lo dice, pero composición, jerarquía, códigos y particularidades
    // siguen a la mano.
    const html = render();
    expect(html).not.toContain('class="cmv2-chfp-bloques"');
    expect(html).toContain("Reglas comunes a todas las facultades");
    expect(html).toContain("Ajuste fino por curso-horario");
    expect(html).toContain("Excluir por código");
  });

  it("Salud sin revisión no ocupa un panel vacío", () => {
    // El fixture no trae salud: la sección se omite (C5, vacío legítimo: no
    // hay criterios evaluados que reportar).
    expect(render()).not.toContain("Sin criterios de curso-horario evaluados");
  });

  it("la lista de códigos vive en Ajuste fino, fuera de los bloques de facultad", () => {
    const bloques = fuente.indexOf('className="cmv2-chfp-bloques"');
    const ajuste = fuente.indexOf("<AjusteFinoCH");
    expect(fuente.indexOf("<ExcluirEnBloqueCard")).toBeGreaterThan(ajuste);
    expect(ajuste).toBeGreaterThan(bloques);
    expect(fuente.match(/<ExcluirEnBloqueCard/g)).toHaveLength(1);
  });

  it("la sección por facultad es un Panel con el selector en su fila", () => {
    const panel = fuente.indexOf('className="cmv2-chfp-por-facultad"');
    const selector = fuente.indexOf('className="cmv2-chfp-selector"');
    const decision = fuente.indexOf("<FacultadDecisionBloque");
    expect(panel).toBeGreaterThan(-1);
    expect(selector).toBeGreaterThan(panel);
    expect(decision).toBeGreaterThan(selector);
    expect(fuente).toContain("ordenadas por matrículas elegibles");
  });

  it("el aviso de la matriz depende del estado, no del fuente", () => {
    // Borrador y marco iguales (o barras sin recorrido vivo): sin aviso.
    expect(renderToStaticMarkup(<AvisoMatrizAtrasada previewVivo hayBorrador={false} />)).toBe("");
    expect(renderToStaticMarkup(<AvisoMatrizAtrasada previewVivo={false} hayBorrador />)).toBe("");
    // Barras con el borrador y matriz del último marco: con aviso.
    expect(renderToStaticMarkup(<AvisoMatrizAtrasada previewVivo hayBorrador />))
      .toContain("Esta tabla es la del último marco construido.");
    // La pestaña sin recorrido vivo (render estático: no hay preview) no avisa.
    expect(render()).not.toContain("cmv2-chfp-matriz-aviso");
    // Y el aviso va junto a la matriz.
    const aviso = fuente.indexOf("<AvisoMatrizAtrasada");
    expect(aviso).toBeGreaterThan(fuente.indexOf("cmv2-chfp-cascada-title"));
    expect(aviso).toBeLessThan(fuente.indexOf("<MatrizCascadaCriterios"));
  });
});
