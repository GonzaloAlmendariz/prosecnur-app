// Campos ocultos con rol y campos de auditoría (pedido de Gonzalo, 2026-12-02). Mata: un oculto importado al que se le
// adivina el rol, un token o un público que se crea dentro de una sección o repetido, un público sin los valores que
// el formulario compara, una ficha que no avisa que el enlace no llega y una duración que no usa inicio y fin.
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { ProveedorReglas } from "../kit";
import { alcanceDeLectura } from "../kit/alcanceLectura";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { rowToRecord } from "../parsing/sheetUtils";
import { insertarMetadatos, metadatosDeClave } from "../state/metadatos";
import type { XlsformEditorWorkbook } from "../types";
import { FichaConstructor, type AccionesFicha } from "../canvas/ficha/FichaConstructor";
import { contarPreguntas } from "../shell/editorMetrics";
import { numeroDePregunta } from "../canvas/ficha/modeloFicha";
import { armarDocumento } from "../cuestionario/modeloCuestionario";
import { agregarDuracion, controlDeTiempo } from "./modeloAuditoria";
import { claveAltaOculto, rolDeFila, valoresUsados } from "./modeloOcultos";

const wb = (): XlsformEditorWorkbook => ({
  survey: {
    name: "survey",
    columns: ["type", "name", "label", "relevant"],
    rows: [
      ["start", "start", "", ""],
      ["hidden", "publico", "", ""],
      ["begin_group", "encuesta", "Encuesta", ""],
      ["hidden", "t", "", ""],
      ["text", "p1", "Pregunta para docentes", "${publico} = 'docentes'"],
      ["text", "p2", "Pregunta para estudiantes", "${publico} != 'docentes' and selected(${publico}, 'estudiantes')"],
      ["end_group", "", "", ""],
    ],
  },
  choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [] },
  settings: { name: "settings", columns: [], rows: [] },
});

const nombres = (w: XlsformEditorWorkbook) => w.survey.rows.map((_, i) => rowToRecord(w.survey, i).name);

describe("campos ocultos", () => {
  it("un oculto importado no tiene rol hasta que el analista lo elige", () => {
    expect(rolDeFila(rowToRecord(wb().survey, 1))).toBeNull();
  });

  it("se crea con su rol al comienzo, fuera de secciones, y el token no se repite", () => {
    const w = wb();
    expect(metadatosDeClave(claveAltaOculto("token"))).toEqual(["oculto:token"]);
    insertarMetadatos(w, [claveAltaOculto("token")]);
    // "t" ya existe sin rol: se marca donde está (dentro de la sección, y su ficha lo avisa) en lugar de crear "t_2".
    expect(nombres(w).slice(0, 4)).toEqual(["start", "publico", "encuesta", "t"]);
    expect(rowToRecord(w.survey, 3)).toMatchObject({ type: "hidden", pulso_oculto: "token" });
    const r = insertarMetadatos(w, [claveAltaOculto("token")]);
    expect(r.agregados).toEqual([]);
    expect(r.rowIndex).toBe(3);
    // Sin un oculto previo, el nuevo va después de los ocultos del comienzo y antes de la sección.
    insertarMetadatos(w, [claveAltaOculto("unidad")]);
    expect(nombres(w).slice(0, 4)).toEqual(["start", "publico", "id_unidad", "encuesta"]);
    // Un "publico" sin rol que ya está se marca, no se duplica.
    insertarMetadatos(w, [claveAltaOculto("publico")]);
    expect(nombres(w).filter((n) => n?.startsWith("publico"))).toEqual(["publico"]);
    expect(rowToRecord(w.survey, 1).pulso_oculto).toBe("publico");
    // Un valor fijo sí puede haber varios.
    insertarMetadatos(w, [claveAltaOculto("fijo")]);
    insertarMetadatos(w, [claveAltaOculto("fijo")]);
    expect(nombres(w).filter((n) => n?.startsWith("valor_fijo"))).toEqual(["valor_fijo", "valor_fijo_2"]);
  });

  it("del público se leen los valores que comparan las reglas", () => {
    const idx = buildXlsformIndex(wb());
    const v = valoresUsados("publico", idx.structure.outline);
    expect(v.map((x) => [x.valor, x.usos.map((u) => u.name)])).toEqual([["docentes", ["p1", "p2"]], ["estudiantes", ["p2"]]]);
  });
});

describe("ficha del oculto", () => {
  const nada = () => undefined;
  const acciones: AccionesFicha = {
    campo: nada, tipo: nada, obligatoria: nada, asignarLista: nada, crearLista: nada, duplicar: nada, moverASeccion: nada,
    eliminar: nada, alternarRepeticion: nada, seleccionarFila: nada, irPestana: nada, ajuste: nada, editarFormulario: nada,
  };
  const ficha = (w: XlsformEditorWorkbook, name: string) => {
    const idx = buildXlsformIndex(w);
    const node = idx.structure.outline.find((n) => n.name === name)!;
    return renderToStaticMarkup(
      <MemoryRouter>
      <ProveedorReglas structure={idx.structure} scope={alcanceDeLectura(idx.structure, idx.catalogs)} survey={w.survey}>
        <FichaConstructor workbook={w} structure={idx.structure} selection={{ kind: "survey", rowIndex: node.rowIndex }} node={node}
          settingsRecord={null} choices={[]} catalogs={idx.catalogs} usosPorLista={new Map()} diagnostics={[]} acciones={acciones} />
      </ProveedorReglas>
      </MemoryRouter>,
    );
  };
  const conRol = (fila: number, rol: string) => {
    const w = wb();
    w.survey.columns.push("pulso_oculto");
    w.survey.rows = w.survey.rows.map((r, i) => [...r, i === fila ? rol : ""]);
    return w;
  };

  it("sin rol pide elegirlo; no muestra texto de pregunta", () => {
    const html = ficha(wb(), "publico");
    expect(html).toContain("Tipo de campo oculto");
    expect(html).toContain("Elige qué guarda este campo");
    expect(html).not.toContain("¿Qué se le pregunta al encuestado?");
  });

  it("un token dentro de una sección avisa que el enlace no llega", () => {
    const html = ficha(conRol(3, "token"), "t");
    expect(html).toContain("El enlace no llega a este campo");
    expect(html).toContain("Sacar de la sección");
    expect(html).toContain("Abrir Material de campo");
    expect(html).toContain('data-modulo-destino="material-campo"');
  });

  it("un token con otro código avisa que cada campaña debe usar ese nombre en el enlace personal", () => {
    expect(ficha(conRol(3, "token"), "t")).not.toContain("oculto-token-codigo");
    const w = conRol(3, "token");
    w.survey.rows[3][1] = "ref";
    const html = ficha(w, "ref");
    expect(html).toContain("oculto-token-codigo");
    expect(html).toContain("<code>ref</code>");
  });

  it("el público lista los valores que el formulario compara", () => {
    const html = ficha(conRol(1, "publico"), "publico");
    expect(html).toContain("docentes");
    expect(html).toContain("estudiantes");
    expect(html).not.toContain("El enlace no llega");
  });

  it("inicio sin fin avisa que no se podrá medir la duración", () => {
    expect(ficha(wb(), "start")).toContain("Falta el fin");
  });
});

describe("control de tiempo", () => {
  it("con inicio y fin agrega la duración en minutos una sola vez", () => {
    const w = wb();
    insertarMetadatos(w, ["end"]);
    expect(controlDeTiempo(w.survey)).toMatchObject({ inicio: "start", fin: "end", duracion: null });
    const fila = agregarDuracion(w.survey)!;
    expect(rowToRecord(w.survey, fila)).toMatchObject({ type: "calculate", name: "duracion_min", calculation: "round((decimal-date-time(${end}) - decimal-date-time(${start})) * 1440, 1)" });
    expect(agregarDuracion(w.survey)).toBe(fila);
    expect(controlDeTiempo(w.survey).duracion).toBe(fila);
  });
});

describe("conteo de preguntas", () => {
  it("un campo oculto no cuenta como pregunta: no se le pregunta a nadie", () => {
    const idx = buildXlsformIndex(wb());
    // p1 y p2; ni publico ni t (ocultos) ni start (auditoría).
    expect(contarPreguntas(idx.structure.outline)).toBe(2);
    const fila = (n: string) => idx.structure.outline.find((x) => x.name === n)!.rowIndex;
    expect(numeroDePregunta(idx.structure, fila("p1"))).toBe(1);
    expect(numeroDePregunta(idx.structure, fila("publico"))).toBeNull();
    // El Cuestionario tampoco los muestra como preguntas.
    const doc = armarDocumento(idx.structure, idx.catalogs, []);
    const enDoc = doc.flatMap((sec) => sec.bloques.flatMap((b) => (b.tipo === "pregunta" ? [b.pregunta.nodo.name] : [])));
    expect(enDoc).toEqual(["p1", "p2"]);
  });
});

