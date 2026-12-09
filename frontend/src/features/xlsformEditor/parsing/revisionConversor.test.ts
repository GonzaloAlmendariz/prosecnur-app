// Reglas de la revisión que siguen al conversor (F16 de la auditoría, 2026-12-09) y la fusión con los bloqueos de la
// publicación (F13). Cada regla nueva con el caso que la pone roja y el que no.
import { describe, expect, test } from "vitest";
import { buildXlsformIndex } from "./buildIndex";
import { buildDiagnostics, fusionarDiagnosticos } from "./diagnostics";
import { diagnosticosExpresionIncompleta, motivoExpresionIncompleta } from "./expresionIncompleta";
import type { BuilderDiagnostic } from "../types";

const COLS = ["type", "name", "label", "hint", "relevant", "constraint", "calculation", "trigger"];
const wb = (rows: string[][]) => ({
  survey: { columns: COLS, rows: rows.map((r) => COLS.map((_, i) => r[i] ?? "")) },
  choices: { columns: ["list_name", "name", "label"], rows: [["sn", "1", "Sí"]] },
  settings: { columns: ["form_title", "form_id"], rows: [["Demo", "demo"]] },
});
const diags = (rows: string[][]) => {
  const w = wb(rows);
  return buildDiagnostics(w, buildXlsformIndex(w));
};

describe("expresión incompleta", () => {
  test("paréntesis y comillas sin cerrar; lo que va entre comillas no cuenta", () => {
    expect(motivoExpresionIncompleta(". >= 1 and (. <= 15")).toBe("deja un paréntesis sin cerrar");
    expect(motivoExpresionIncompleta("${a} = 'x")).toBe("deja unas comillas sin cerrar");
    expect(motivoExpresionIncompleta("1)")).toBe("cierra un paréntesis que no se abrió");
    expect(motivoExpresionIncompleta("${a} = '(' and (1 = 1)")).toBeNull();
  });

  test("es error en la columna donde está, y no se repite con el del servidor", () => {
    const d = diags([["integer", "edad", "Edad", "", "", ". >= 1 and (. <= 15"]]);
    const inc = d.filter((x) => x.id.startsWith("expresion-incompleta-"));
    expect(inc).toEqual([expect.objectContaining({ id: "expresion-incompleta-constraint-0", level: "error", title: "La validación está incompleta" })]);
    const remotos: BuilderDiagnostic[] = [
      { id: "ast-unparseable-constraint-0", level: "warn", title: "Validación no se pudo interpretar", detail: "", rowIndex: 0 },
    ];
    expect(fusionarDiagnosticos(d, remotos)).toHaveLength(d.length);
  });

  test("una expresión que cierra no avisa", () => {
    const nodo = { rowIndex: 0, relevant: "${a} = '1'", constraint: "", calculation: "", choiceFilter: "" };
    expect(diagnosticosExpresionIncompleta(nodo as never)).toEqual([]);
  });
});

describe("pregunta sin texto", () => {
  test("error en una pregunta o nota a la vista sin texto, ayuda ni imagen", () => {
    const d = diags([["text", "a", ""], ["note", "n", ""]]);
    expect(d.filter((x) => x.id.startsWith("label-")).map((x) => [x.id, x.level])).toEqual([["label-0", "error"], ["label-1", "error"]]);
  });

  test("no en filas sin control: con ayuda, con cálculo o trigger, ocultas, automáticas o fuentes de datos", () => {
    const d = diags([
      ["text", "a", "", "Escriba el nombre"],
      ["integer", "b", "", "", "", "", "1 + 1"],
      ["text", "c", "", "", "", "", "", "${b}"],
      ["hidden", "d", ""],
      ["start", "e", ""],
      ["background-audio", "f", ""],
      ["xml-external", "g", ""],
      ["calculate", "h", "", "", "", "", "2"],
    ]);
    expect(d.filter((x) => x.id.startsWith("label-"))).toEqual([]);
  });
});

test("una variable que no existe es error (el conversor no arma el formulario)", () => {
  const d = diags([["text", "a", "A", "", "${nadie} = '1'"]]);
  expect(d.find((x) => x.id.startsWith("missing-ref-"))?.level).toBe("error");
});

describe("bloqueos de la publicación (F13)", () => {
  const bloqueo = (id: string, rowIndex: number): BuilderDiagnostic => ({ id, level: "error", title: id, detail: "", rowIndex });

  test("un bloqueo de lista sin par local no se descarta", () => {
    const out = fusionarDiagnosticos([], [bloqueo("select-missing-list-3-colegios", 3)], undefined, { bloqueos: true });
    expect(out.map((d) => d.id)).toEqual(["select-missing-list-3-colegios"]);
    // En la validación en vivo sí: ahí manda la lectura local de las listas.
    expect(fusionarDiagnosticos([], [bloqueo("select-missing-list-3-colegios", 3)])).toEqual([]);
  });

  test("con par local en la misma fila se cuenta una vez, y un aviso con el mismo id sube a error", () => {
    const locales: BuilderDiagnostic[] = [
      { id: "catalog-empty-3", level: "error", title: "", detail: "", rowIndex: 3 },
      { id: "orden-tabla-5", level: "warn", title: "", detail: "", rowIndex: 5 },
    ];
    const out = fusionarDiagnosticos(locales, [bloqueo("select-missing-list-3-x", 3), bloqueo("orden-tabla-5", 5)], undefined, { bloqueos: true });
    expect(out.map((d) => [d.id, d.level])).toEqual([["catalog-empty-3", "error"], ["orden-tabla-5", "error"]]);
  });
});
