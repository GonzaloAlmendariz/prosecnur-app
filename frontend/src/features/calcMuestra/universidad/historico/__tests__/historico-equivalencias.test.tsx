// @vitest-environment happy-dom
/**
 * Equivalencias de facultad (D16): filas por estudio, renombre, fusión y
 * quitar; el aviso de una equivalencia sin destino nombra la equivalencia; el
 * 409 explica la causa; y la pantalla se pinta solo si hay algo que asignar.
 */
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { normalizeCalcMuestraHistorico, type CalcMuestraHistorico } from "../../../../../api/calcMuestraHistorico";
import { DefHistoricoTab } from "../../definicion/DefHistoricoTab";
import { EquivalenciasPanel } from "../EquivalenciasPanel";
import { useHistoricoStore } from "../historicoStore";
import {
  avisoDelSello,
  avisosEquivalencia,
  equivalenciasCon,
  filasEquivalencias,
  textoEquivalenciaBloqueada,
} from "../historicoModel";
import { historicoCrudo } from "./historicoFixture";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function pintar(el: ReactElement): HTMLDivElement {
  const c = document.createElement("div");
  document.body.appendChild(c);
  act(() => createRoot(c).render(el));
  return c;
}

/** El fixture con una facultad del estudio 2024 sin pareja y una equivalencia del 2025 sin destino. */
function conEquivalencias(): CalcMuestraHistorico {
  const c = historicoCrudo();
  c.equivalencias = [
    { estudio_id: "estudio-a", facultad_origen: "Fac. de Letras", facultad_marco: "Letras y Ciencias Humanas" },
    { estudio_id: "estudio-a", facultad_origen: "EEGG Letras", facultad_marco: "Derecho" },
  ];
  const ef = c.efectividad_por_facultad as Record<string, unknown>;
  ef.advertencias = [
    ...(ef.advertencias as unknown[]),
    { tipo: "facultad_no_emparejada", estudio_id: "estudio-b", clave: "gestion", facultad: "Gestión", k: 9, mensaje: "Esta facultad del estudio no empareja con ninguna del marco vigente." },
    {
      tipo: "equivalencia_sin_destino", estudio_id: "estudio-a", facultad_origen: "Fac. de Letras", facultad_marco: "Letras y Ciencias Humanas", k: 5,
      mensaje: "La equivalencia de \"Fac. de Letras\" a \"Letras y Ciencias Humanas\" apunta a una facultad que no está en el marco vigente: sus aulas no entran en ninguna facultad.",
    },
  ];
  return normalizeCalcMuestraHistorico(c)!;
}

afterEach(() => {
  useHistoricoStore.setState({ historico: null, consultado: false, error: null, lecturaId: null, posterior: null, origen: null });
});

describe("filas y equivalencias", () => {
  it("une las asignadas y las sin pareja, por estudio", () => {
    expect(filasEquivalencias(conEquivalencias()).map((f) => [f.estudioId, f.origen, f.sinPareja, f.destino])).toEqual([
      ["estudio-a", "EEGG Letras", 0, "Derecho"],
      ["estudio-a", "Fac. de Letras", 5, "Letras y Ciencias Humanas"],
      ["estudio-b", "Gestión", 9, null],
    ]);
  });

  it("renombre, fusión y quitar reemplazan solo la del origen dentro del estudio", () => {
    const h = conEquivalencias();
    expect(equivalenciasCon(h, "estudio-b", "Gestión", "Derecho")).toEqual([{ facultad_origen: "Gestión", facultad_marco: "Derecho" }]);
    // Fusión: dos orígenes al mismo destino.
    expect(equivalenciasCon(h, "estudio-a", "Fac. de Letras", "Derecho")).toEqual([
      { facultad_origen: "EEGG Letras", facultad_marco: "Derecho" },
      { facultad_origen: "Fac. de Letras", facultad_marco: "Derecho" },
    ]);
    expect(equivalenciasCon(h, "estudio-a", "EEGG Letras", null)).toEqual([
      { facultad_origen: "Fac. de Letras", facultad_marco: "Letras y Ciencias Humanas" },
    ]);
  });

  it("el aviso sin destino nombra el estudio y la equivalencia", () => {
    expect(avisosEquivalencia(conEquivalencias())[0]!.texto).toBe(
      "Opinión estudiantil (2025): La equivalencia de \"Fac. de Letras\" a \"Letras y Ciencias Humanas\" apunta a una facultad que no está en el marco vigente: sus aulas no entran en ninguna facultad.",
    );
  });

  it("el 409 dice qué facultad quedaría sin aulas", () => {
    expect(textoEquivalenciaBloqueada({ motivo: "elegido_por_facultad", facultades: ["derecho"] }, conEquivalencias())).toBe(
      "No se guardó: el cálculo usa este estudio en Derecho y la equivalencia la dejaría sin aulas. Elige otro estudio para esa facultad en \"Elegir por facultad\" y vuelve a intentarlo.",
    );
  });
});

describe("pantalla de equivalencias", () => {
  it("una fila por facultad con su selector de la facultad del marco", () => {
    const c = pintar(<EquivalenciasPanel historico={conEquivalencias()} ocupado={false} aviso={null} onAsignar={() => undefined} />);
    expect(c.textContent).toContain("Equivalencias de facultad");
    expect(c.querySelector('[aria-label="Facultad del marco para Gestión en Opinión estudiantil 2024"]')).not.toBeNull();
    expect(c.textContent).toContain("Sin asignar");
    expect(c.textContent).toContain("apunta a una facultad que no está en el marco vigente");
  });

  it("sin nada que asignar no se pinta", () => {
    const h = normalizeCalcMuestraHistorico(historicoCrudo())!;
    const c = pintar(<EquivalenciasPanel historico={h} ocupado={false} aviso={null} onAsignar={() => undefined} />);
    expect(c.innerHTML).toBe("");
  });
});

describe("sello sin histórico (ronda 5)", () => {
  it("se acepta y se nombra, también sin estudios cargados", () => {
    const crudo = {
      ...historicoCrudo(), estudios: [], referencia_id: {}, efectividad_por_facultad: {},
      sello: { estado: "declarado", declaracion: "sin_historico", reconstruir_marco: false },
    };
    const h = normalizeCalcMuestraHistorico(crudo)!;
    expect(h.sello!.declaracion).toBe("sin_historico");
    const texto = "El marco usa un ajuste por facultad de una versión anterior, sin estudio anterior cargado.";
    expect(avisoDelSello(h.sello)!.texto).toBe(texto);
    useHistoricoStore.setState({ historico: h, consultado: true });
    const c = pintar(<DefHistoricoTab aulasState={null} referencia={null} />);
    expect(c.textContent).toContain(texto);
    expect(c.textContent).toContain("Todavía no hay un estudio anterior cargado");
  });
});

describe("asistente enlazable", () => {
  it("?panel=agregar-estudio abre el asistente y lo marca para el QA", () => {
    useHistoricoStore.setState({ historico: normalizeCalcMuestraHistorico(historicoCrudo()), consultado: true });
    const c = pintar(
      <MemoryRouter initialEntries={["/calc-muestra?seccion=definicion&pestana=def-historico&panel=agregar-estudio"]}>
        <DefHistoricoTab aulasState={null} referencia={null} />
      </MemoryRouter>,
    );
    expect(c.querySelector('[data-pulso-panel="agregar-estudio"]')).not.toBeNull();
  });

  it("sin el parámetro queda cerrado", () => {
    useHistoricoStore.setState({ historico: normalizeCalcMuestraHistorico(historicoCrudo()), consultado: true });
    const c = pintar(
      <MemoryRouter initialEntries={["/calc-muestra?seccion=definicion&pestana=def-historico"]}>
        <DefHistoricoTab aulasState={null} referencia={null} />
      </MemoryRouter>,
    );
    expect(c.querySelector('[data-pulso-panel="agregar-estudio"]')).toBeNull();
  });
});
