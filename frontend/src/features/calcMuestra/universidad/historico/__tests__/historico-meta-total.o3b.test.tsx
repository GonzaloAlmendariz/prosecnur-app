// @vitest-environment happy-dom
/**
 * Checklist QA aulas o3b, ítem 11 (Histórico):
 * - el motivo de una facultad sin meta va una sola vez, bajo su nombre, y no
 *   repetido y truncado en las columnas de cifras;
 * - "Meta por facultad" cierra con una fila de total que suma la meta del
 *   estudio;
 * - la tabla no tiene scroll propio: el dueño del scroll es la pestaña.
 */
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { normalizeCalcMuestraHistorico } from "../../../../../api/calcMuestraHistorico";
import { CifrasDeLaLectura } from "../CifrasDeLaLectura";
import { filaTotalMeta, metaPorFacultad } from "../historicoModel";
import { historicoCrudo } from "./historicoFixture";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function pintar(el: ReactElement): HTMLDivElement {
  const c = document.createElement("div");
  document.body.appendChild(c);
  act(() => createRoot(c).render(el));
  return c;
}

/** Meta del estudio 1,000: 400 de Ciencias, Derecho sin cuota emparejada y 600 sin pareja. */
function crudo() {
  const c = historicoCrudo();
  const [a] = c.estudios as Array<Record<string, unknown>>;
  Object.assign(a!, {
    meta: 1000, meta_origen: "cuotas", logrado: 880, logrado_origen: "cuotas",
    diferencia_meta: -120, cumplimiento: 0.88, aulas_sin_observar: 0, lectura_incompleta: false,
    metas_sin_pareja: [{ facultad_origen: "Fac. de Letras", meta: 600, logradas: 500, motivo: "sin_pareja" }],
  });
  const facs = (c.efectividad_por_facultad as Record<string, unknown>).facultades as Array<Record<string, unknown>>;
  Object.assign((facs[0]!.por_estudio as Array<Record<string, unknown>>)[0]!, { meta: 400, meta_logradas: 380, meta_k: 18, meta_motivo: null });
  Object.assign((facs[1]!.por_estudio as Array<Record<string, unknown>>)[0]!, { meta: null, meta_logradas: null, meta_k: null, meta_motivo: "sin_cuota_emparejada" });
  return c;
}
const h = () => normalizeCalcMuestraHistorico(crudo())!;

describe("Meta por facultad (o3b, 11)", () => {
  it("el motivo va una vez, como nota de la facultad, y las cifras quedan vacías", () => {
    const derecho = metaPorFacultad(h(), "estudio-a").find((f) => f.facultad === "Derecho")!;
    expect(derecho.nota).toBe("Su cuota está bajo otro nombre sin emparejar");
    expect(derecho.meta).toBe("");
    expect(derecho.logradas).toBe("");
  });

  it("la fila de total suma la meta del estudio", () => {
    const filas = metaPorFacultad(h(), "estudio-a");
    const total = filaTotalMeta(filas, h().estudios[0]!.lectura.meta)!;
    expect(total.facultad).toBe("Total");
    expect(total.metaNumero).toBe(h().estudios[0]!.lectura.meta);
    expect(total.meta).toBe("1,000");
    expect(total.logradas).toBe("880");
  });

  // Ronda 2: el rótulo "Total" solo va si la suma cuadra con la meta del estudio.
  it("con facultades sin meta y una suma que no cuadra, el total dice que es parcial", () => {
    const filas = metaPorFacultad(h(), "estudio-a");
    const total = filaTotalMeta(filas, 1200)!;
    expect(total.facultad).toBe("Total de las facultades con meta");
    expect(total.meta).toBe("1,000");
    expect(filaTotalMeta(filas, null)!.facultad).toBe("Total de las facultades con meta");
  });

  it("sin facultades faltantes y con una suma que no cuadra, no se muestra el total", () => {
    const filas = metaPorFacultad(h(), "estudio-a").filter((f) => f.metaNumero != null);
    expect(filaTotalMeta(filas, 1200)).toBeNull();
    expect(filaTotalMeta(filas, null)!.facultad).toBe("Total");
  });

  it("en pantalla el motivo aparece una sola vez y la última fila es el total", () => {
    const el = pintar(<CifrasDeLaLectura estudio={h().estudios[0]!} historico={h()} />);
    const texto = el.textContent ?? "";
    expect(texto.split("Su cuota está bajo otro nombre sin emparejar").length - 1).toBe(1);
    const filas = [...el.querySelectorAll("tbody tr")];
    const ultima = filas[filas.length - 1]!;
    expect(ultima.textContent).toContain("Total");
    expect(ultima.textContent).toContain("1,000");
    // Un solo dueño de scroll: la tabla no se recorta a su alto por defecto.
    const caja = el.querySelector<HTMLElement>(".cmv2-histv-meta-facultad .pulso-table-scroll")!;
    expect(caja.style.maxHeight).not.toBe("520px");
  });
});
