/**
 * C-12 (segunda pasada de Procesamiento): Revisión con todo conforme pinta un
 * solo estado al centro, con lo comprobado y sus cifras, el paso a Validación
 * una sola vez y sin columna Decisión. Con 0 filas no hay buena noticia.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { CargaReviewPayload } from "../../../../api/client";
import { MesaDeRevision, type MesaDeRevisionProps } from "./MesaDeRevision";

const REVISION: CargaReviewPayload = {
  ok: true,
  base_nombre: null,
  compatibility: { applied: true, ok: true, status: "ok", missing_columns: [], extra_columns: [], matched_columns: 33, expected_columns: 33, n_missing: 0, n_extra: 0, message: "" },
  choice_mapping: { status: "ok", pending: false, applied: false, requires_confirmation: false, n_questions: 0, maps: [] },
  reconciliation: { extra: [], n_extra: 0, n_incluidas: 0, n_excluidas: 0, n_pendientes: 0, reviewed: true },
  propias: { puede_declarar: true, extra: [], n_extra: 0, n_declaradas: 0, n_por_incorporar: 0 },
  procedencia: null,
  orden_editor: null,
  fuentes: null,
  opciones_sin_leer: null,
  codigos_fuera: { n: 0, preguntas: [] },
  ready: true,
};

function pintar(cambios: Partial<MesaDeRevisionProps> = {}): string {
  const props: MesaDeRevisionProps = {
    revision: REVISION,
    leyendo: false,
    ocupado: false,
    tieneFormulario: true,
    tieneRespuestas: true,
    mapeoPendiente: false,
    filas: 1283,
    varias: false,
    basesPrimarias: [],
    etiquetasDeBases: {},
    baseElegida: "",
    onCambiarBase: () => undefined,
    resumenDeBases: null,
    puedeContinuar: true,
    conDeclaraciones: false,
    onLecturaUniverso: () => undefined,
    onUniversoAplicado: () => undefined,
    onRevisarMapeo: () => undefined,
    onIncorporarColumnas: async () => undefined,
    ...cambios,
  };
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={["/carga?pestana=revision"]}>
      <MesaDeRevision {...props} />
    </MemoryRouter>,
  );
}

const cuenta = (html: string, patron: RegExp) => (html.match(patron) ?? []).length;
const sinEtiquetas = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("MesaDeRevision con todo conforme (C-12)", () => {
  it("un solo estado conforme con las cifras reales y sin columna Decisión", () => {
    const html = pintar();
    expect(cuenta(html, /data-revision-conforme/g)).toBe(1);
    expect(html).toContain('data-columnas="2"');
    expect(html).not.toContain("pulso-panel-de-mesa--decision");
    const texto = sinEtiquetas(html);
    expect(texto).toContain("Base conforme");
    expect(texto).toContain("Respuestas 1,283 filas");
    expect(texto).toContain("Preguntas con su columna 33 de 33");
    expect(texto).toContain("Columnas fuera del formulario Ninguna");
    expect(texto).toContain("Códigos de las opciones Coinciden con su lista");
    expect(texto).not.toContain("Nada por decidir en esta base");
    expect(texto).not.toContain("Nada que decidir aquí");
    // "Ir a Validación" una vez, dentro del estado conforme (no también en la cabecera).
    expect(cuenta(html, /Ir a Validación/g)).toBe(1);
    expect(html.indexOf("Ir a Validación")).toBeGreaterThan(html.indexOf("data-revision-conforme"));
  });

  it("con 0 filas no hay buena noticia: ni ficha ni cifras", () => {
    const html = pintar({ filas: 0 });
    expect(html).not.toContain("data-revision-conforme");
    expect(sinEtiquetas(html)).toContain("Respuestas sin filas");
    expect(html).not.toContain("pulso-panel-de-mesa--decision");
  });

  it("sin poder seguir (otras bases por decidir) no ofrece Validación", () => {
    const html = pintar({ puedeContinuar: false });
    expect(cuenta(html, /data-revision-conforme/g)).toBe(1);
    expect(html).not.toContain("Ir a Validación");
  });

  it("con columnas por incorporar: sin estado conforme y con la columna Decisión", () => {
    const html = pintar({
      revision: {
        ...REVISION,
        base_nombre: "estudiantes",
        propias: {
          puede_declarar: true,
          extra: [{ name: "obs", label: "obs", tipo: "text", opciones: [], n_validos: 10, declarada: false, fill_pct: 80, n_fill: 10, kind: "con_datos" }],
          n_extra: 1, n_declaradas: 0, n_por_incorporar: 1,
        },
      },
    });
    expect(html).not.toContain("data-revision-conforme");
    expect(html).toContain('data-columnas="3"');
    expect(html).toContain("pulso-panel-de-mesa--decision");
    expect(html).toContain("1 por incorporar");
    expect(html).toContain(">Incorporar<");
    expect(html).toContain('href="/carga?pestana=variables&amp;foco=estudiantes"');
    // Seguir no exige declararla (decisión de Gonzalo, 08-12): el paso va con el aviso que la nombra.
    expect(html).toContain("Ir a Validación");
    expect(sinEtiquetas(html)).toContain("1 columna sin declarar (obs): se conserva en la base y no se analiza.");
    expect(html.indexOf("data-aviso-sin-declarar")).toBeLessThan(html.indexOf("Ir a Validación"));
  });

  it("con las columnas incorporadas y una inclusión legada: Revisión dice lo mismo que Variables", () => {
    const html = pintar({
      revision: {
        ...REVISION,
        reconciliation: {
          extra: [{ name: "id", fill_pct: 100, n_fill: 10, kind: "con_datos", incluida: true, decision: "include" }],
          n_extra: 1, n_incluidas: 1, n_excluidas: 0, n_pendientes: 0, reviewed: true,
        },
        propias: {
          puede_declarar: true,
          extra: [{ name: "id", label: "id", tipo: "text", opciones: [], n_validos: 10, declarada: true, fill_pct: 100, n_fill: 10, kind: "con_datos" }],
          n_extra: 1, n_declaradas: 1, n_por_incorporar: 0,
        },
      },
    });
    expect(html).toContain("1 incorporada");
    expect(html).not.toContain("0 fuera");
    expect(html).not.toContain("data-aviso-sin-declarar");
  });
});
