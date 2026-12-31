import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { FormSwitcher, MenuFormularios } from "./FormSwitcher";
import type { LibraryEntry } from "../state/persistence";

// El nombre de un formulario lo escribe el usuario, así que el conmutador tiene
// que aguantar uno largo sin desbordar. Lo que se puede afirmar sin abrir el
// menú —que vive en estado local, y este proyecto no tiene Testing Library— es
// que el nombre viaja ENTERO hasta la vista: si se truncara en origen, el
// `title` del item no tendría qué exponer y el recorte visual dejaría el dato
// sin forma de leerse. El recorte con elipsis y su alcanzabilidad se verifican
// en scripts/tests/ui-quick-check-detector.test.mjs y en el barrido de
// popovers de ui-quick-check.
const NOMBRE_LARGO = "giehrhreioghrehgiorheoghriehgoierhiohgiohreoihgoreih";

function entrada(overrides: Partial<LibraryEntry> = {}): LibraryEntry {
  return {
    id: "form-1",
    name: NOMBRE_LARGO,
    savedAt: 0,
    source: { kind: "xlsform", original_name: "instrumento.xlsx" },
    ...overrides,
  } as LibraryEntry;
}

function render(forms: LibraryEntry[]): string {
  return renderToStaticMarkup(
    <FormSwitcher
      forms={forms}
      activeFormId="form-1"
      activeName={NOMBRE_LARGO}
      canCreate
      onSwitch={() => {}}
      onNew={() => {}}
      onViewAll={() => {}}
    />,
  );
}

describe("FormSwitcher", () => {
  test("el nombre del formulario abierto llega entero al trigger", () => {
    const markup = render([entrada()]);
    expect(markup).toContain(NOMBRE_LARGO);
  });

  test("no trunca el nombre en origen", () => {
    const markup = render([entrada()]);
    expect(markup).not.toContain("…");
    expect(markup).not.toContain("...");
  });
});

// Opción A del hub (Gonzalo, 2026-12-02): el desplegable del nombre es el único lugar para agregar un formulario desde
// el editor. Mata: un menú sin el conteo contra el tope, sin las vías de alta o con ellas activas pasado el tope.
describe("menú de formularios", () => {
  const menu = (forms: LibraryEntry[], canCreate: boolean) =>
    renderToStaticMarkup(
      <MenuFormularios
        forms={forms}
        activeFormId="form-1"
        activeName="A"
        canCreate={canCreate}
        maxForms={6}
        onSwitch={() => {}}
        onNew={() => {}}
        onImportXlsform={() => {}}
        onImportSurveyMonkey={() => {}}
        onViewAll={() => {}}
        onCerrar={() => {}}
      />,
    );

  test("dice cuántos hay contra el tope y ofrece crear e importar", () => {
    const html = menu([entrada(), entrada({ id: "form-2", name: "B" })], true);
    expect(html).toContain("2 de 6");
    expect(html).toContain("Nuevo formulario");
    expect(html).toContain("Importar XLSForm");
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Importar XLSForm/);
  });

  test("en el tope, crear e importar quedan deshabilitados y dicen por qué", () => {
    const seis = Array.from({ length: 6 }, (_, i) => entrada({ id: `form-${i}`, name: `F${i}` }));
    const html = menu(seis, false);
    expect(html).toContain("6 de 6");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Importar XLSForm/);
    expect(html).toContain("6 de 6 formularios. Elimina uno para agregar otro.");
    expect(html).toContain("Ir a la biblioteca");
    // El motivo va una vez, fuera de las opciones atenuadas: dentro de una se cortaba.
    expect(html.match(/Elimina uno/g)).toHaveLength(1);
    expect(menu([entrada()], true)).not.toContain("Ir a la biblioteca");
  });
});
