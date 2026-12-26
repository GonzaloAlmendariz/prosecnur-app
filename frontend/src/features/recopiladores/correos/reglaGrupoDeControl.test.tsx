import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { normalizeReglasDeCampana } from "../../../api/mailReglas";
import { estadoDelGrupo, ReglaGrupoDeControl } from "./ReglaGrupoDeControl";
import { ReglaSiempreReciben } from "./ReglaSiempreReciben";

const base = (control: Record<string, unknown>, siempre: Record<string, unknown> = {}) => normalizeReglasDeCampana({
  campaign_id: "pregrado", contactos: true, efectivos: 200, reciben_invitacion: 160,
  siempre: { activo: false, entradas: [], personas: 0, ...siempre },
  control: { activo: true, porcentaje: 20, en_sorteo: 200, previstas: 40, personas: 0, etiqueta: "Grupo de control, Pregrado", ...control },
});

describe("Grupo de control", () => {
  it("dice lo que falta, en orden: sortear, volver a sortear, cargar la audiencia", () => {
    expect(estadoDelGrupo(base({ activo: false }).control).label).toBe("No se aplica");
    expect(estadoDelGrupo(base({}).control).label).toBe("Falta elegir el grupo");
    const sorteado = { sorteado_en: "2026-12-06T13:00:00Z", personas: 40, semilla: 7 };
    expect(estadoDelGrupo(base({ ...sorteado, desfasado: true }).control).label).toBe("Elegir el grupo de nuevo");
    expect(estadoDelGrupo(base(sorteado).control).label).toBe("Falta cargar la audiencia");
    expect(estadoDelGrupo(base({ ...sorteado, etiquetado_en: "2026-12-06T12:00:00Z" }).control).label).toBe("Falta cargar la audiencia");
    expect(estadoDelGrupo(base({ ...sorteado, etiquetado_en: "2026-12-06T14:00:00Z" }).control).label).toBe("Marcado en Mailchimp");
  });

  it("antes del sorteo muestra las personas previstas y el botón Sortear; después, la semilla", () => {
    const antes = renderToStaticMarkup(<ReglaGrupoDeControl reglas={base({})} ocupado={false} onGuardar={() => {}} onSortear={() => {}} />);
    expect(antes).toContain("40 personas de 200");
    expect(antes).toContain("Selección aleatoria");
    const despues = renderToStaticMarkup(
      <ReglaGrupoDeControl reglas={base({ sorteado_en: "2026-12-06T13:00:00Z", personas: 40, semilla: 20261110 })} ocupado={false} onGuardar={() => {}} onSortear={() => {}} />,
    );
    expect(despues).toContain("Repetir la selección");
    expect(despues).toContain("Semilla 20261110, elegido el");
    expect(despues).toContain("Grupo de control, Pregrado");
  });

  it("Siempre reciben dice qué entradas no encontró y cuáles son ambiguas", () => {
    const html = renderToStaticMarkup(
      <ReglaSiempreReciben reglas={base({}, { activo: true, entradas: ["C001", "ZZZ", "REP"], personas: 1, no_encontradas: ["ZZZ"], ambiguas: ["REP"] })} ocupado={false} onGuardar={() => {}} />,
    );
    expect(html).toContain("1 persona");
    expect(html).toContain("no se aplican: ZZZ");
    expect(html).toContain("más de una persona");
  });
});
