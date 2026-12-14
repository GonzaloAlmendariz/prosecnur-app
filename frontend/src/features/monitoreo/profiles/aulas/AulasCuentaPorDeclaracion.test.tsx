import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { AulasCuentaPorDeclaracion } from "./AulasCuentaPorDeclaracion";
import { AulasComoMideElEstudio, type ComoMideElEstudio } from "./AulasComoMideElEstudio";

// ADR 0163: dos opciones por estudio que hasta ahora sólo se ponían por API.

const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const pinta = (p: Partial<Parameters<typeof AulasCuentaPorDeclaracion>[0]> = {}) =>
  renderToStaticMarkup(
    <AulasCuentaPorDeclaracion
      facultadAtribucion="aula"
      sinSexoCubre
      facultadDeclarable
      onGuardar={() => {}}
      {...p}
    />,
  );

describe("AulasCuentaPorDeclaracion", () => {
  it("por defecto mide por la facultad del curso-horario y las encuestas sin sexo cubren, como siempre", () => {
    const html = pinta();
    const t = texto(html);
    expect(t).toContain("Facultad de cada encuesta");
    expect(t).toContain("La del curso-horario");
    expect(t).toContain("La que declara el estudiante");
    expect(t).toContain("Encuestas sin sexo declarado");
    expect(html).toMatch(/aria-pressed="true"[^>]*>(?:<svg[\s\S]*?<\/svg>)?\s*La del curso-horario/);
    expect(html).toContain('aria-checked="true"');
    expect(t).toContain("se descuenta con ellas");
  });

  it("la facultad declarada exige que el estudio declare la pregunta, y dice dónde", () => {
    const sin = pinta({ facultadDeclarable: false });
    // El chip existe, no se puede pulsar y la razón está a la vista, no sólo en el title.
    expect(texto(sin)).toContain("(sin pregunta)");
    expect(texto(sin)).toContain("Declara la pregunta de facultad en &quot;Encuesta efectiva&quot;");
    expect(sin).toMatch(/La que declara el estudiante[\s\S]{0,40}<em>|disabled=""[^>]*title="El estudio no declara/);
    const con = pinta({ facultadDeclarable: true });
    expect(texto(con)).not.toContain("(sin pregunta)");
  });

  it("con la facultad declarada lo dice, y sin sexo no cubre cuando se apaga", () => {
    const html = pinta({ facultadAtribucion: "declarada", sinSexoCubre: false });
    const t = texto(html);
    expect(t).toContain("Sin respuesta reconocible, cuenta la del curso-horario.");
    expect(t).toContain("La cuota de cada sexo solo la cubre quien lo declaró.");
    expect(html).toContain('aria-checked="false"');
  });

  it("una opción ya puesta no queda bloqueada por faltar la pregunta", () => {
    // Un estudio que quedó en "declarada" no puede verse vetado: se enseña lo declarado.
    const t = texto(pinta({ facultadAtribucion: "declarada", facultadDeclarable: false }));
    expect(t).not.toContain("(sin pregunta)");
  });

  it("sin permiso de guardar se enseña y no se toca", () => {
    const html = pinta({ onGuardar: null });
    expect(html.match(/disabled/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
  });
});

describe("AulasComoMideElEstudio incluye las dos opciones", () => {
  const valores: ComoMideElEstudio = {
    eje: "facultad", ejeMotivo: "", agrupacion: "facultad", inicioCampo: "2026-11-16",
    facultadAtribucion: "declarada", sinSexoCubre: false,
  };
  it("las pinta junto a las otras tres decisiones", () => {
    const html = renderToStaticMarkup(
      <AulasComoMideElEstudio
        valores={valores}
        dimensiones={[]}
        padron={{ personas: 0 }}
        facultadDeclarable
        onGuardar={() => {}}
      />,
    );
    const t = texto(html);
    for (const rotulo of ["Medición de la cuota", "Inicio del campo", "Facultad de cada encuesta", "Encuestas sin sexo declarado"]) {
      expect(t).toContain(rotulo);
    }
  });

  it("sin las opciones en los valores sigue pintando lo de siempre (identidad)", () => {
    const html = renderToStaticMarkup(
      <AulasComoMideElEstudio
        valores={{ eje: "", ejeMotivo: "", agrupacion: "", inicioCampo: "" }}
        dimensiones={[]}
        padron={{ personas: 0 }}
      />,
    );
    const t = texto(html);
    expect(t).toContain("La del curso-horario");
    expect(html).toContain('aria-checked="true"');
  });
});
