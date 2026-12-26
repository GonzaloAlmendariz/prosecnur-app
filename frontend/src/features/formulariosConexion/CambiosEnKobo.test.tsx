import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { normalizarComparacion } from "../../api/formulariosConexion";
import { CambiosEnKobo } from "./CambiosEnKobo";
import { lineasDeNuevas, textoDeCambio } from "./textosCambiosEnKobo";

const nada = () => {};
const pintar = (crudo: unknown, conEditor = true) => renderToStaticMarkup(
  <CambiosEnKobo comparacion={normalizarComparacion(crudo)} ocupado={false} publicando={false} onCorregir={conEditor ? nada : undefined} onPublicar={nada} onCancelar={nada} />,
);

const conCambios = {
  legible: true, nombre: "Hogares", respuestas: 120, editado_en: "2026-12-02T10:00:00Z", n_kobo: 5, n_comunes: 4,
  // jsonlite entrega un vector de uno como escalar.
  afecta: [
    { clase: "codigo_pregunta", texto: "Edad", de: "edad", a: "edad_2", corregible: true },
    { clase: "opcion_quitada", texto: "Río", de: "3", lista: "agua", preguntas: "agua", corregible: true },
  ],
  nuevas: { preguntas: 1, opciones: 0, textos: 2, reglas: 0 },
};

test("separa lo que afecta las respuestas recogidas de lo que rige para las nuevas, con su salida", () => {
  const html = pintar(conCambios);
  expect(html).toContain("120 respuestas recogidas");
  expect(html).toContain("Afectan las respuestas ya recogidas (2)");
  expect(html).toContain("Conservar el código edad");
  expect(html).toContain("Mantener la opción oculta");
  expect(html).toContain("1 pregunta nueva");
  expect(html).toContain("2 preguntas con otro texto");
  expect(html).toContain("se editó en Kobo");
});

test("fuera del editor no ofrece corregir y dice dónde se hace", () => {
  const html = pintar(conCambios, false);
  expect(html).not.toContain("Mantener la opción oculta");
  expect(html).toContain("con el formulario abierto en el editor");
});

test("sin lectura de Kobo da el motivo y la descarga antes de publicar sin comparar", () => {
  const html = pintar({ legible: false, motivo: "Proyecto Kobo no encontrado.", descarga: "https://kf.kobotoolbox.org/api/v2/assets/a1.xls" });
  expect(html).toContain("Proyecto Kobo no encontrado.");
  expect(html).toContain("https://kf.kobotoolbox.org/api/v2/assets/a1.xls");
  expect(html).toContain("Publicar sin comparar");
});

test("avisa cuando el proyecto vinculado no comparte ninguna pregunta", () => {
  expect(pintar({ ...conCambios, n_comunes: 0 })).toContain("Puede ser el proyecto de otro formulario");
});

test("los textos nombran la pregunta por su código y concuerdan en número", () => {
  const c = normalizarComparacion({ ...conCambios, afecta: [{ clase: "texto_opcion", texto: "Cisterna", antes: "Pozo", de: "2", lista: "agua", preguntas: ["agua", "agua_2"] }] });
  if (!c.legible) throw new Error("sin comparación");
  expect(textoDeCambio(c.afecta[0]!).titulo).toBe('Texto de la opción 2: "Pozo" pasa a "Cisterna"');
  expect(textoDeCambio(c.afecta[0]!).efecto).toContain("las preguntas agua y agua_2");
  expect(lineasDeNuevas({ preguntas: 0, opciones: 1, textos: 0, reglas: 0 })).toEqual(["1 opción nueva"]);
});
