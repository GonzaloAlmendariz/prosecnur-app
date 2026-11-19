// @vitest-environment happy-dom
// Las ventanas con velo del perfil de aulas (reemplazo y refuerzo) las monta y quita de golpe su anfitrión: al irse
// dejan una copia inerte del velo que hace la salida y se retira sola. Escape y clic fuera siguen siendo de la ventana.
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { MonitoreoAulasPlanRow } from "../../../../api/monitoreo";
import { SALIDA_MODAL_RESPALDO_MS } from "../../../../components/salidaDeModal";
import { AulasPopoverReemplazo } from "./AulasPopoverReemplazo";
import { AulasPopoverRefuerzo } from "./AulasPopoverRefuerzo";

const fila = (extra: Record<string, unknown>): MonitoreoAulasPlanRow =>
  ({
    faculty: "DERECHO", eligible_n: 20, sex_top_1: "F", sex_top_1_n: 20, sex_top_2_n: 0,
    tasa_efectividad_aula: 0.5, sample_role: "chain_reserve",
    operational_status: "planificada", sample_status: "en_reserva",
    course_name: "Curso", ...extra,
  }) as unknown as MonitoreoAulasPlanRow;
const CAIDO = fila({ operational_code: "CH 1", classroom_id: "CH 1", sample_role: "titular", titular_operational_code: "CH 1", operational_status: "aplicada" });
const PLAN = [CAIDO, fila({ operational_code: "R 1.1", titular_operational_code: "CH 1" })];

function declararAnimacionDeSalida() {
  const estilo = document.createElement("style");
  estilo.textContent = "[data-saliendo] { animation-name: salida-de-prueba; animation-duration: 1s; }";
  document.head.appendChild(estilo);
}

let host: HTMLDivElement;
let root: Root;
let cierres = 0;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  declararAnimacionDeSalida();
  cierres = 0;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  host.remove();
  document.body.innerHTML = "";
  document.head.innerHTML = "";
});

type Cual = "reemplazo" | "refuerzo";
const VELO = { reemplazo: ".aulas-reemplazo-fondo", refuerzo: ".aulas-refuerzo-fondo" } as const;

function Anfitrion({ cual, modo }: { cual: Cual; modo: "desmonta" | "abierto" }) {
  const [abierto, setAbierto] = useState(true);
  const cerrar = () => { cierres += 1; setAbierto(false); };
  return (
    <>
      {cual === "reemplazo" && (modo === "abierto" || abierto) ? (
        <AulasPopoverReemplazo abierto={modo === "abierto" ? abierto : true} caido={CAIDO} filas={PLAN} onCerrar={cerrar} />
      ) : null}
      {cual === "refuerzo" && abierto ? (
        <AulasPopoverRefuerzo facultad="DERECHO" filas={PLAN} deuda={{ mujeres: 2, hombres: 1 }} onCerrar={cerrar} />
      ) : null}
    </>
  );
}

const velos = (cual: Cual) => [...document.querySelectorAll<HTMLElement>(VELO[cual])];

describe.each<[string, Cual, "desmonta" | "abierto"]>([
  ["reemplazo, que el anfitrión desmonta", "reemplazo", "desmonta"],
  ["reemplazo, que pasa a abierto falso", "reemplazo", "abierto"],
  ["refuerzo, que el anfitrión desmonta", "refuerzo", "desmonta"],
])("%s", (_nombre, cual, modo) => {
  test("abierta hay un solo velo y ninguna copia", () => {
    act(() => root.render(<Anfitrion cual={cual} modo={modo} />));
    expect(velos(cual)).toHaveLength(1);
    expect(document.querySelectorAll("[data-saliendo]")).toHaveLength(0);
  });

  test("al cerrar queda una copia inerte, sin diálogo ni dirección de panel, que se retira sola", () => {
    act(() => root.render(<Anfitrion cual={cual} modo={modo} />));
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(cierres).toBeGreaterThan(0);
    const copia = document.querySelector<HTMLElement>("[data-saliendo]");
    expect(copia).not.toBeNull();
    expect(copia?.matches(VELO[cual])).toBe(true);
    expect(copia?.getAttribute("aria-hidden")).toBe("true");
    expect(document.querySelectorAll("[role='dialog'], [data-pulso-panel]")).toHaveLength(0);
    for (const hijo of Array.from(copia?.children ?? [])) expect(hijo.hasAttribute("inert")).toBe(true);
    act(() => { vi.advanceTimersByTime(SALIDA_MODAL_RESPALDO_MS + 20); });
    expect(velos(cual)).toHaveLength(0);
  });
});

describe("clic fuera", () => {
  test("el reemplazo cierra con mousedown sobre el velo", () => {
    act(() => root.render(<Anfitrion cual="reemplazo" modo="desmonta" />));
    act(() => { velos("reemplazo")[0].dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); });
    expect(cierres).toBe(1);
  });
});
