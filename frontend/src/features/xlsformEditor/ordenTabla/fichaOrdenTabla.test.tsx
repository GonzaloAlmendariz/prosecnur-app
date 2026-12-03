// La ficha de "Ordenar opciones" con tabla de lugares, sobre el caso compartido. Mata: la ficha que la trata como una
// selección múltiple común (sin sus campos), un control "Arrastrar" o "Cómo se ordena" que vuelve, una casilla en vez
// de interruptor para el trato, la lista de variables que no coincide con la del motor, y la Estructura que la pinta
// como "Selección múltiple" o con más de una fila.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ProveedorReglas } from "../kit";
import { alcanceDeLectura } from "../kit/alcanceLectura";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { SurveyOutline } from "../outline/SurveyOutline";
import { FichaConstructor, type AccionesFicha } from "../canvas/ficha/FichaConstructor";
import { workbookDelCaso } from "./casoCompartido.fixture";
import { TablaDeLoMarcado } from "./TablaDeLoMarcado";

const wb = workbookDelCaso();
const idx = buildXlsformIndex(wb);
const scope = alcanceDeLectura(idx.structure, idx.catalogs);
const nada = () => undefined;
const acciones: AccionesFicha = {
  campo: nada, tipo: nada, obligatoria: nada, asignarLista: nada, crearLista: nada, duplicar: nada, moverASeccion: nada,
  eliminar: nada, alternarRepeticion: nada, seleccionarFila: nada, irPestana: nada, ajuste: nada, editarFormulario: nada,
};

function ficha(name: string) {
  const node = idx.structure.outline.find((n) => n.name === name)!;
  const choices = idx.catalogs.find((c) => c.listName === node.typeInfo.listName)?.items ?? [];
  return renderToStaticMarkup(
    <ProveedorReglas structure={idx.structure} scope={scope} survey={wb.survey}>
      <FichaConstructor workbook={wb} structure={idx.structure} selection={{ kind: "survey", rowIndex: node.rowIndex }} node={node}
        settingsRecord={null} choices={choices} catalogs={idx.catalogs} usosPorLista={new Map()} diagnostics={[]} acciones={acciones} />
    </ProveedorReglas>,
  );
}
const variables = (html: string) => [...html.slice(html.indexOf('aria-label="Variables en la base"')).matchAll(/<li[^>]*><code>([^<]+)<\/code>/g)].map((m) => m[1]);

describe("ficha de Ordenar opciones", () => {
  const p2 = ficha("p2");
  const p9 = ficha("p9");

  test("se nombra como orden, sin método que elegir", () => {
    expect(p2).toMatch(/class="xfh-cab__tipo"[^>]*>Ranking/);
    expect(p2).not.toContain("Arrastrar");
    expect(p2).not.toContain("Cómo se ordena");
  });

  // Decisión de Gonzalo (2026-12-03): sin interruptor de trato y sin textos por defecto; el ejemplo va en gris.
  test("los campos de la tabla a la vista, sin interruptor de trato", () => {
    for (const r of ["Tabla de lugares", "Máximo a marcar", "Opción que se marca sola", "Opción con texto", "Pregunta del texto", "Instrucción para ordenar", "Mensaje si repite un lugar", "Nota al pie de la tabla"]) expect(p2).toContain(r);
    expect(p2).not.toContain("Tratar de usted");
    expect(p2).not.toMatch(/type="checkbox"/);
    // Sin opción con texto no se pide su pregunta; la instrucción vacía muestra un ejemplo, no un defecto.
    expect(p9).not.toContain("Pregunta del texto");
    expect(p9).toContain('placeholder="Ej. Por favor, ordene las opciones que marcó:"');
    // El editor de la lista de siempre sigue en Respuesta.
    expect(p2).toContain('aria-label="Opciones de canales"');
  });

  test("lista las variables que tendrá la base, las mismas que escribe el motor", () => {
    expect(variables(p2)).toEqual(["p2", "p2_otro", "p2_1ra", "p2_2da", "p2_3ra"]);
    expect(variables(p9)).toEqual(["p9", "p9_1ra", "p9_2da", "p9_3ra", "p9_4ta"]);
    expect(p2).not.toContain("p2_l1");
  });

  test('"Vista previa" dibuja la selección y debajo la tabla de lugares sin la opción que se marca sola', () => {
    expect(p2).toContain("xfh-vista__marca is-cuad");
    expect(p2).toContain('aria-label="Tabla de lugares: 5 opciones y 3 lugares"');
    const tabla = p2.slice(p2.indexOf("xfot-tabla"));
    expect(tabla).toContain("Por favor, ordena los canales que marcaste");
    expect(tabla).toContain("3.er");
    expect(tabla).not.toContain("No uso ninguno");
  });
});

describe("Estructura", () => {
  test("una sola fila con el sello y el nombre de orden", () => {
    const html = renderToStaticMarkup(
      <SurveyOutline structure={idx.structure} selection={{ kind: "survey", rowIndex: 1 }} onSelect={nada} onMoveUp={nada} onMoveDown={nada} onApplyMove={nada} />,
    );
    expect(html.match(/data-outline-row="/g)?.length).toBe(4);
    const fila = html.slice(html.indexOf('data-outline-row="1"'), html.indexOf('data-outline-row="2"'));
    expect(fila).toContain("Ranking");
    expect(fila).not.toContain("Selección múltiple");
    expect(html).not.toMatch(/p2_(l1|m1|cab|nota|pie)/);
  });
});

describe("Probar", () => {
  // Mata: la tabla de Probar con opciones no marcadas, con la que se marca sola o con más lugares que marcadas.
  const p2 = idx.structure.outline.find((n) => n.name === "p2")!;
  const canales = idx.catalogs.find((c) => c.listName === "canales")!.items;
  const pintar = (marcadas: string[]) => renderToStaticMarkup(<TablaDeLoMarcado config={p2.ordenTabla!} choices={canales} marcadas={marcadas} />);
  test("una fila por opción marcada y tantos lugares como marcadas", () => {
    const html = pintar(["3", "1"]);
    expect(html).toContain('aria-label="Tabla de lugares: 2 opciones y 2 lugares"');
    expect(html.indexOf("Correo electrónico")).toBeLessThan(html.indexOf("Redes sociales"));
    expect(html).not.toContain("3.er");
  });
  test("con una sola marcada, o la que se marca sola, no hay tabla", () => {
    expect(pintar(["2"])).toBe("");
    expect(pintar(["6", "2"])).toBe("");
  });
});
