// @vitest-environment happy-dom
/**
 * Ronda 6 del Histórico (QA oleada 3 final):
 * - la tabla de meta por facultad suma la meta del estudio (emparejadas más
 *   las facultades sin pareja, `metas_sin_pareja`);
 * - Equivalencias ofrece todas las facultades del marco y dice por qué una no
 *   se puede elegir;
 * - la lectura va en un Panel con título y la tabla de meta lleva el suyo;
 * - las notas de las cifras son cortas.
 */
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { normalizeCalcMuestraHistorico } from "../../../../../api/calcMuestraHistorico";
import { CifrasDeLaLectura } from "../CifrasDeLaLectura";
import { EquivalenciasPanel } from "../EquivalenciasPanel";
import { cifrasDeLectura, metaPorFacultad, opcionesDelMarco } from "../historicoModel";
import { historicoCrudo } from "./historicoFixture";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function pintar(el: ReactElement): HTMLDivElement {
  const c = document.createElement("div");
  document.body.appendChild(c);
  act(() => createRoot(c).render(el));
  return c;
}

/** Estudio A con meta de cuotas 1,000: 400 + 350 emparejadas y 250 sin pareja (150 + 100 dividida). */
function crudo() {
  const c = historicoCrudo();
  const [a] = c.estudios as Array<Record<string, unknown>>;
  Object.assign(a!, {
    meta: 1000, meta_origen: "cuotas", logrado: 900, logrado_origen: "cuotas",
    diferencia_meta: -100, cumplimiento: 0.9, aulas_sin_observar: 0, lectura_incompleta: false,
    metas_sin_pareja: [
      { facultad_origen: "Fac. de Letras", meta: 150, logradas: 140, motivo: "sin_pareja" },
      { facultad_origen: "Estudios Generales", meta: 100, logradas: 90, motivo: "dividida" },
    ],
  });
  const facs = (c.efectividad_por_facultad as Record<string, unknown>).facultades as Array<Record<string, unknown>>;
  Object.assign((facs[0]!.por_estudio as Array<Record<string, unknown>>)[0]!, { meta: 400, meta_logradas: 380, meta_k: 18, meta_motivo: null });
  Object.assign((facs[1]!.por_estudio as Array<Record<string, unknown>>)[0]!, { meta: 350, meta_logradas: 290, meta_k: 12, meta_motivo: null });
  return c;
}
const h = () => normalizeCalcMuestraHistorico(crudo())!;

describe("meta por facultad con facultades sin pareja", () => {
  it("el normalizador lee metas_sin_pareja", () => {
    expect(h().estudios[0]!.metas_sin_pareja).toEqual([
      { facultad_origen: "Fac. de Letras", meta: 150, logradas: 140, motivo: "sin_pareja" },
      { facultad_origen: "Estudios Generales", meta: 100, logradas: 90, motivo: "dividida" },
    ]);
  });

  it("las filas sin pareja van al final con su texto y la suma visible es la meta del estudio", () => {
    const filas = metaPorFacultad(h(), "estudio-a");
    expect(filas.map((f) => [f.facultad, f.meta, f.nota ?? null])).toEqual([
      ["Ciencias e Ingeniería", "400", null],
      ["Derecho", "350", null],
      ["Fac. de Letras", "150", "Sin pareja en el marco: asígnala en Equivalencias de facultad"],
      ["Estudios Generales", "100", "De una facultad dividida entre dos del marco"],
    ]);
    const suma = filas.reduce((s, f) => s + (f.metaNumero ?? 0), 0);
    expect(suma).toBe(h().estudios[0]!.lectura.meta);
  });

  it("el motivo nuevo dice que la cuota está bajo otro nombre", () => {
    const c = crudo();
    const facs = (c.efectividad_por_facultad as Record<string, unknown>).facultades as Array<Record<string, unknown>>;
    Object.assign((facs[1]!.por_estudio as Array<Record<string, unknown>>)[0]!, { meta: null, meta_logradas: null, meta_motivo: "sin_cuota_emparejada" });
    const derecho = metaPorFacultad(normalizeCalcMuestraHistorico(c), "estudio-a").find((f) => f.facultad === "Derecho")!;
    expect(derecho.nota).toBe("Su cuota está bajo otro nombre sin emparejar");
    expect(derecho.meta).toBe("");
  });
});

describe("lectura con título y notas cortas", () => {
  it("la tabla de meta lleva título y la suma cuadra en pantalla", () => {
    const el = pintar(<CifrasDeLaLectura estudio={h().estudios[0]!} historico={h()} />);
    expect(el.textContent).toContain("Meta por facultad");
    // o3b, 11: la última fila es el total; las de facultad suman lo mismo.
    const filas = [...el.querySelectorAll("tbody tr")];
    const total = filas.pop()!;
    expect(total.textContent).toContain("Total");
    expect(Number((total.querySelectorAll("td")[1]?.textContent ?? "").replace(/,/g, ""))).toBe(1000);
    const metas = filas.map((tr) => Number((tr.querySelectorAll("td")[1]?.textContent ?? "").replace(/,/g, "")));
    expect(metas.reduce((s, n) => s + (Number.isFinite(n) ? n : 0), 0)).toBe(1000);
  });

  it("las notas no repiten lo que ya dice el rótulo", () => {
    const cifras = cifrasDeLectura(h().estudios[0]!);
    expect(cifras[0]!.nota).toBeUndefined();
    expect(cifras[1]!.nota).toBe("Logradas de las facultades con cuota");
    expect(cifras[2]!.nota).toBeUndefined();
    expect(cifras[3]!.nota).toBeUndefined();
  });
});

describe("equivalencias: todas las facultades del marco", () => {
  const aulaFrame = [
    { faculty: "Ciencias e Ingeniería", included: true },
    { faculty: "Derecho", included: true },
    { faculty: "Nestor DE POSGRADO", included: false },
  ];

  it("ofrece las del marco vigente y marca las que no se pueden elegir, con la causa", () => {
    expect(opcionesDelMarco(h(), aulaFrame)).toEqual([
      { facultad: "Ciencias e Ingeniería", elegible: true },
      { facultad: "Derecho", elegible: true },
      { facultad: "Nestor DE POSGRADO", elegible: false, causa: "sin cursos-horario elegibles en el marco" },
    ]);
  });

  it("el panel la muestra desactivada con su causa", () => {
    const c = crudo();
    const ef = c.efectividad_por_facultad as Record<string, unknown>;
    ef.advertencias = [{ tipo: "facultad_no_emparejada", estudio_id: "estudio-b", clave: "nestor_de_posgrado", facultad: "Nestor DE POSGRADO", k: 12, mensaje: "x" }];
    const el = pintar(
      <EquivalenciasPanel historico={normalizeCalcMuestraHistorico(c)!} aulaFrame={aulaFrame} ocupado={false} aviso={null} onAsignar={() => undefined} />,
    );
    expect(el.textContent).toContain("sin cursos-horario elegibles en el marco");
  });
});
