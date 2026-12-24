import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { clavesOmitidas, omitirSugerencia, revisarContenido } from "./reglasDeRedaccion";

const libro = (survey: string[][], choices: string[][]): XlsformEditorWorkbook => ({
  survey: { name: "survey", columns: ["type", "name", "label", "relevant"], rows: survey },
  choices: { name: "choices", columns: ["list_name", "name", "label"], rows: choices },
  settings: { name: "settings", columns: ["form_title"], rows: [["Prueba"]] },
} as unknown as XlsformEditorWorkbook);

const lista = (nombre: string, textos: string[]) => textos.map((t, i) => [nombre, String(i + 1), t]);

describe("revisión de contenido", () => {
  it("corrige el inicio de los intervalos que comparten un límite", () => {
    const w = libro([["select_one pob", "p1", "Población atendida al mes", ""]],
      lista("pob", ["Menos de 1,000", "De 1,000 a 5,000", "De 5,000 a 10,000", "Más de 10,000", "No sabe"]));
    const [s, ...resto] = revisarContenido(w, false);
    expect(resto).toEqual([]);
    expect(s!.titulo).toBe("Intervalos que se superponen");
    expect(s!.detalle).toBe('En "Población atendida al mes", el valor 5,000 está en dos opciones.');
    expect(s!.cambios.map((c) => [c.antes, c.despues])).toEqual([["De 5,000 a 10,000", "De 5,001 a 10,000"]]);
    s!.aplicar!.en(w);
    expect(w.choices.rows[2]![2]).toBe("De 5,001 a 10,000");
    expect(revisarContenido(w, false)).toEqual([]);
  });

  it("detecta el valor que no tiene opción", () => {
    const w = libro([["select_one edad", "p1", "Edad", ""]], lista("edad", ["Menos de 20 años", "De 21 a 23 años", "De 24 a 26 años", "Más de 27 años"]));
    expect(revisarContenido(w, true).flatMap((s) => s.cambios.map((c) => c.despues))).toEqual(["De 20 a 23 años", "Más de 26 años"]);
  });

  it("no propone nada con intervalos correctos, decimales ni escalas de números", () => {
    const w = libro([["select_one a", "p1", "A", ""], ["select_one b", "p2", "B", ""], ["select_one c", "p3", "C", ""]], [
      ...lista("a", ["De 18 a 29", "De 30 a 44", "45 a más"]),
      ...lista("b", ["De 0.5 a 1.5", "De 1.5 a 2.5", "De 2.5 a 3.5"]),
      ...lista("c", ["1", "2", "3", "4"]),
    ]);
    expect(revisarContenido(w, false)).toEqual([]);
  });

  it("unifica el código de una misma respuesta y las condiciones que lo citan", () => {
    const w = libro([
      ["select_one a", "p1", "Género", ""], ["select_one b", "p2", "Orientación", ""], ["select_one c", "p3", "Vota", ""],
      ["text", "p4", "Motivo", "${p1} = '3' or ${p1} = '1'"],
    ], [["a", "1", "Mujer"], ["a", "3", "Prefiero no responder"], ["b", "1", "Sí"], ["b", "75", "Prefiero no responder"], ["c", "3", "Otra"], ["c", "75", "Prefiero no responder"]]);
    const [s] = revisarContenido(w, false);
    expect(s!.cambios).toEqual([{ rotulo: "Género", antes: "3", despues: "75" }]);
    s!.aplicar!.en(w);
    expect(w.choices.rows[1]![1]).toBe("75");
    expect(w.survey.rows[3]![3]).toBe("${p1} = '75' or ${p1} = '1'");
    expect(revisarContenido(w, false)).toEqual([]);
  });

  it("con respuestas recogidas no propone cambiar códigos, y no ofrece uno ocupado", () => {
    const filas = [["select_one a", "p1", "A", ""], ["select_one b", "p2", "B", ""]];
    const w = libro(filas, [["a", "3", "No sabe"], ["b", "9", "No sabe"]]);
    expect(revisarContenido(w, false)).toHaveLength(1);
    expect(revisarContenido(w, true)).toEqual([]);
    expect(revisarContenido(libro(filas, [["a", "3", "No sabe"], ["a", "9", "Sí"], ["b", "9", "No sabe"], ["b", "3", "Sí"]]), false)).toEqual([]);
  });

  it("señala dos preguntas en un enunciado y guarda lo omitido", () => {
    const w = libro([
      ["select_one a", "p12", "Si en la 11 respondió \"Una vez\": ¿La atención se realizó a tiempo? En los demás casos: ¿Las atenciones se realizaron a tiempo?", ""],
      ["text", "p13", "¿Trabaja? ¿Dónde?", ""],
    ], [["a", "1", "Sí"]]);
    const sugerencias = revisarContenido(w, true);
    expect(sugerencias.map((s) => s.clave)).toEqual(["enunciado:p12"]);
    omitirSugerencia(w, "enunciado:p12");
    expect(revisarContenido(w, true)).toEqual([]);
    expect([...clavesOmitidas(w)]).toEqual(["enunciado:p12"]);
  });
});
