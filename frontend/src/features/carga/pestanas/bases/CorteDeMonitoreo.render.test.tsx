// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { normalizarComparacion, type ComparacionConElCorte } from "../../../../api/cargaCorteMonitoreo";
import { CorteDeMonitoreo, resumenDeDiferencias } from "./CorteDeMonitoreo";

const cruda = (base: Record<string, unknown>) => ({
  corte: "2026-12-10T23:00:00Z", pendiente: false,
  bases: [{ base: "default", respuestas: 480, corte_respuestas: 495, coincide: false, identificador: {}, nuevas: {}, no_cuentan: {}, retiradas: {}, casos: [], de_monitoreo: false, source_id: "", mantenida: false, ...base }],
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

const montar = (comparacion: ComparacionConElCorte, extra: { comparar?: () => void; onActualizar?: () => void } = {}) => act(() => root.render(
  <MemoryRouter>
    <CorteDeMonitoreo
      base="default" etiqueta="Base única" ocupado={false} onActualizar={extra.onActualizar ?? (() => undefined)}
      leido={{ comparacion, comparando: false, error: "", comparar: extra.comparar ?? (() => undefined), marcarMantenida: () => undefined }}
    />
  </MemoryRouter>,
));
const boton = (texto: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.includes(texto));

describe("Corte de Monitoreo en el inspector de la base", () => {
  it("muestra las dos cifras y, sin identificador común, dice que solo se compararon los totales", () => {
    montar(normalizarComparacion(cruda({})));
    expect(host.textContent).toContain("480 respuestas");
    expect(host.textContent).toContain("495 respuestas que cuentan");
    expect(host.textContent).toContain("Distinta del corte de Monitoreo");
    act(() => boton("Ver las diferencias")?.click());
    expect(document.body.textContent).toContain("Solo se compararon los totales");
    expect(boton("Actualizar la base")).toBeUndefined();
  });

  it("si coinciden deja solo el estado, sin acciones", () => {
    montar(normalizarComparacion(cruda({ corte_respuestas: 480, coincide: true })));
    expect(host.textContent).toContain("Al día con el corte");
    expect(host.querySelectorAll("button")).toHaveLength(0);
  });

  it("lista los casos distintos, también si es uno solo, y actualiza la base que creó Monitoreo", () => {
    const onActualizar = vi.fn();
    montar(normalizarComparacion(cruda({ identificador: "_uuid", nuevas: 0, no_cuentan: 1, retiradas: 0, de_monitoreo: true, casos: { caso: "u2", cambio: "no_cuenta", motivo: "No aprobadas en Kobo" } })), { onActualizar });
    act(() => boton("Ver las diferencias")?.click());
    expect(document.body.textContent).toContain("1 que dejó de contar.");
    expect(document.body.textContent).toContain("No aprobadas en Kobo");
    act(() => boton("Actualizar la base")?.click());
    expect(onActualizar).toHaveBeenCalledOnce();
  });

  it("si comparar tarda, espera a que se pida", () => {
    const comparar = vi.fn();
    montar({ corte: "2026-12-10T23:00:00Z", pendiente: true, bases: [] }, { comparar });
    act(() => boton("Comparar con el corte")?.click());
    expect(comparar).toHaveBeenCalledOnce();
  });

  it("resume solo los cambios que hay", () => {
    expect(resumenDeDiferencias({ nuevas: 15, noCuentan: 3, retiradas: 1 })).toBe("15 nuevas, 3 que dejaron de contar y 1 que ya no está");
    expect(resumenDeDiferencias({ nuevas: 1, noCuentan: 0, retiradas: 0 })).toBe("1 nueva");
  });
});
