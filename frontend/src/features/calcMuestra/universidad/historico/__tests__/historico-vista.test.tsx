// @vitest-environment happy-dom
/**
 * Datos › Histórico y los consumidores del punto 5.4 (ADR 0146), sin router ni
 * red: el store se siembra con el histórico ya normalizado. Se pinta con
 * `createRoot` y no con `renderToStaticMarkup` porque en el servidor zustand
 * devuelve el estado inicial del store y no el sembrado.
 */
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { normalizeCalcMuestraHistorico } from "../../../../../api/calcMuestraHistorico";
import type { CalcMuestraCertificacionFacultad } from "../../../../../api/calcMuestra";
import { DefHistoricoTab } from "../../definicion/DefHistoricoTab";
import { CertificacionFacultadCard } from "../../aulas/CertificacionFacultadCard";
import { EstudiosAnterioresPanel } from "../EstudiosAnterioresPanel";
import { RendimientoPorFacultadPanel } from "../RendimientoPorFacultadPanel";
import { useHistoricoStore } from "../historicoStore";
import { historicoCrudo } from "./historicoFixture";

const nada = () => undefined;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function renderToStaticMarkup(el: ReactElement): string {
  const contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  const raiz = createRoot(contenedor);
  act(() => raiz.render(el));
  const html = contenedor.innerHTML;
  act(() => raiz.unmount());
  contenedor.remove();
  return html;
}

function sembrar(mutar?: (c: Record<string, unknown>) => void) {
  const c = historicoCrudo();
  mutar?.(c);
  const h = normalizeCalcMuestraHistorico(c);
  useHistoricoStore.setState({ historico: h, consultado: true, error: null });
  return h!;
}

afterEach(() => {
  useHistoricoStore.setState({ historico: null, consultado: false, error: null, lecturaId: null, posterior: null, origen: null });
});

describe("Datos › Histórico", () => {
  it("vacío: dice qué falta, lleva a Fuentes y declara su readiness", () => {
    useHistoricoStore.setState({ historico: null, consultado: true });
    const html = renderToStaticMarkup(<DefHistoricoTab aulasState={null} referencia={null} onNavigate={nada} />);
    expect(html).toContain("Todavía no hay un estudio anterior cargado");
    expect(html).toContain("Ir a Fuentes");
    expect(html).toContain('data-audit-ready="vacio:sin-referencia-historica"');
  });

  it("con estudios: lista, uso, modo y panel por facultad", () => {
    sembrar();
    const html = renderToStaticMarkup(<DefHistoricoTab aulasState={null} referencia={null} onNavigate={nada} />);
    expect(html).toContain('data-audit-ready="true"');
    expect(html).toContain("Estudios anteriores");
    expect(html).toContain("Opinión estudiantil 2024");
    expect(html).toContain("Referencia");
    expect(html).toContain("Comparación");
    expect(html).toContain("Usar como referencia");
    expect(html).toContain("Rendimiento que usa el cálculo");
    expect(html).toContain("La del estudio de referencia");
    expect(html).toContain("Promedio de los estudios");
    expect(html).toContain("Elegir por facultad");
    expect(html).toContain("Rendimiento por facultad");
    expect(html).toContain("Ajuste por facultad");
    expect(html).toContain("Ajuste opuesto");
    // El archivo de origen bajo el nombre de cada estudio.
    expect(html).toContain("campo_2025.xlsx, hoja Resumen");
    // C1: el par asistente/facultad y la lectura declaran su grupo.
    expect(html).toContain('data-qa-geometry-group="calc-muestra/historico-par"');
    expect(html).toContain('data-qa-geometry-group="calc-muestra/historico-lectura"');
  });

  it("los paneles nuevos no rotulan la tasa como efectividad", () => {
    const h = sembrar();
    const html = renderToStaticMarkup(
      <>
        <EstudiosAnterioresPanel
          historico={h}
          ocupado={false}
          avisoQuitar={null}
          lecturaId={null}
          onVerLectura={nada}
          onUsarReferencia={nada}
          onQuitar={nada}
          onModo={nada}
          onAgregar={nada}
          agregarAbierto={false}
        />
        <RendimientoPorFacultadPanel historico={h} ocupado={false} onElegir={nada} />
      </>,
    );
    expect(html).not.toMatch(/[Ee]fectividad/);
    expect(html).toContain("60.0 %");
    expect(html).toContain("1.04");
  });

  it("el 409 se muestra junto a la fila, con su causa", () => {
    const h = sembrar();
    const html = renderToStaticMarkup(
      <EstudiosAnterioresPanel
        historico={h}
        ocupado={false}
        avisoQuitar={{ estudioId: "estudio-a", texto: "No se puede quitar: es el estudio de referencia." }}
        lecturaId={null}
        onVerLectura={nada}
        onUsarReferencia={nada}
        onQuitar={nada}
        onModo={nada}
        onAgregar={nada}
        agregarAbierto={false}
      />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("No se puede quitar: es el estudio de referencia.");
  });

  it("con modo por facultad, la columna Usa se elige por facultad", () => {
    const h = sembrar((c) => { c.efectividad_modo = "por_facultad"; });
    const html = renderToStaticMarkup(<RendimientoPorFacultadPanel historico={h} ocupado={false} onElegir={nada} />);
    expect(html).toContain('aria-label="Estudio que usa Derecho"');
    // Lo que rige va antes que el detalle por estudio (QA oleada 3).
    expect(html.indexOf(">Usa<")).toBeGreaterThan(-1);
    expect(html.indexOf(">Usa<")).toBeLessThan(html.indexOf(">2024<"));
  });

  it("con el sello desfasado pide reconstruir el marco", () => {
    sembrar((c) => { (c.sello as Record<string, unknown>).estado = "desfasado"; });
    const html = renderToStaticMarkup(
      <DefHistoricoTab aulasState={null} referencia={null} onReconstruir={nada} puedeReconstruir />,
    );
    expect(html).toContain("Reconstruir el marco");
    expect(html).toContain("el cambio rige desde la próxima construcción");
  });

  it("con el sello declarado la columna dice lo que daría el histórico", () => {
    const h = sembrar((c) => {
      c.sello = { estado: "declarado", declaracion: "tasa_unica", tasa_unica: 0.5, reconstruir_marco: false };
      const ef = c.efectividad_por_facultad as Record<string, unknown>;
      for (const f of ef.facultades as Array<Record<string, unknown>>) {
        Object.assign(f.usa as Record<string, unknown>, { aplicado: false, declarado: true });
      }
    });
    const tab = renderToStaticMarkup(<DefHistoricoTab aulasState={null} referencia={null} />);
    expect(tab).toContain("El marco usa una sola tasa para todas las facultades (50.0 %), declarada a mano.");
    const panel = renderToStaticMarkup(<RendimientoPorFacultadPanel historico={h} ocupado={false} onElegir={nada} />);
    expect(panel).toContain("Ajuste que daría el histórico");
    expect(panel).not.toContain("Ajuste por facultad");
  });
});

describe("certificación por facultad: año del estudio de referencia (defecto 4)", () => {
  const certificacion = {
    ok: true,
    certificadas: 1,
    evaluables: 1,
    tasa_esperada: 0.5,
    filas: [{
      facultad: "Derecho",
      faculty_key: "derecho",
      cuota: 100,
      aulas_titulares: 4,
      elegibles_titulares: 220,
      efectivas_esperadas: 110,
      margen: 1.1,
      estado: "certificada",
      metodo: "suma_esperadas",
      aviso: "",
      sexo: [{ sexo: "F", cuota: 50, elegibles: 110, esperadas: 55, margen: 1.1, cubre: true }],
    }],
  } as unknown as CalcMuestraCertificacionFacultad;
  const referencia = {
    estudio: { id: "r", label: "r", periodo: "", fuente: "" },
    cuotas: { filas: [{ facultad: "Derecho", cumplimiento_mujeres: 0.92, cumplimiento_hombres: null }] },
  } as never;

  it("sin año declarado no escribe ningún año", () => {
    const html = renderToStaticMarkup(<CertificacionFacultadCard certificacion={certificacion} referencia={referencia} />);
    expect(html).not.toContain("2025");
    expect(html).toContain("Referencia 0.92×");
    expect(html).toContain("el estudio de referencia (referencial)");
  });

  it("con año lo toma del estudio de referencia", () => {
    const html = renderToStaticMarkup(
      <CertificacionFacultadCard certificacion={certificacion} referencia={referencia} anioReferencia={2023} />,
    );
    expect(html).toContain("2023 0.92×");
    expect(html).toContain("2023/CH");
    expect(html).not.toContain("2025");
  });

  it("sin prop, el año sale del periodo de la copia de referencia", () => {
    const conPeriodo = {
      ...(referencia as Record<string, unknown>),
      estudio: { id: "r", label: "r", periodo: "Semestre 2024-II", fuente: "" },
    } as never;
    const html = renderToStaticMarkup(<CertificacionFacultadCard certificacion={certificacion} referencia={conPeriodo} />);
    expect(html).toContain("2024 0.92×");
  });
});
