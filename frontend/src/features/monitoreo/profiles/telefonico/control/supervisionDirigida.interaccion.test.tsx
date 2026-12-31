// @vitest-environment happy-dom
/**
 * Supervisión dirigida (decisión de Gonzalo, 2026-11-17): la vista previa del
 * diálogo sale del motor, la tabla de casos dice el motivo de cada uno, los
 * marcados se listan con su nota y se quitan, y la ficha marca y desmarca.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MonitoreoAcreditacionReports } from "../../../../../api/client";

const api = vi.hoisted(() => ({
  apiSupervisionPreviaRonda: vi.fn(),
  apiSupervisionMarcados: vi.fn(),
  apiSupervisionMarcar: vi.fn(),
  apiSupervisionDesmarcar: vi.fn(),
  apiSupervisionNuevaRonda: vi.fn(),
  apiSupervisionCortesDeMaterial: vi.fn(),
}));
const estado = vi.hoisted(() => ({ apiMonitoreoState: vi.fn() }));
vi.mock("../../../../../api/monitoreo", async (original) => ({
  ...(await original<typeof import("../../../../../api/monitoreo")>()),
  ...estado,
}));
vi.mock("../../../../../api/monitoreoTelefonico", async (original) => ({
  ...(await original<typeof import("../../../../../api/monitoreoTelefonico")>()),
  ...api,
}));

import { DialogoNuevaRonda, diaDeLaEncuesta } from "./DialogoNuevaRonda";
import { MarcarParaSupervisar } from "./MarcarParaSupervisar";
import { Supervision } from "./Supervision";
import { useMarcadosDeSupervisionStore } from "./marcadosDeSupervision";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  useMarcadosDeSupervisionStore.setState({ marcados: [], cargado: false, enCurso: [], error: null });
  Object.values(api).forEach((fn) => fn.mockReset());
  api.apiSupervisionMarcados.mockResolvedValue({ marcados: [], supervisados: [] });
  estado.apiMonitoreoState.mockReset();
  useMarcadosDeSupervisionStore.setState({ supervisados: [] });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

async function esperar() {
  await act(async () => {
    await vi.runAllTimersAsync();
  });
}

function reportes(bloques: Record<string, Array<Record<string, unknown>>>): MonitoreoAcreditacionReports {
  return {
    generated_at: "2026-11-17T10:00:00",
    sheets: [{ id: "monitoreo_telefonico", blocks: Object.entries(bloques).map(([id, rows]) => ({ id, rows })) }],
  } as unknown as MonitoreoAcreditacionReports;
}

const CORTE = reportes({
  supervision_resumen: [
    { Indicador: "Base", Valor: "40" }, { Indicador: "Declarados", Valor: "12" }, { Indicador: "Casos", Valor: "3" },
    { Indicador: "Semilla", Valor: "11" }, { Indicador: "Hoja", Valor: "sin_hoja" }, { Indicador: "Efectivas sin ronda", Valor: "0" },
    { Indicador: "Cortas sin ronda", Valor: "0" },
  ],
  supervision_rondas: [{
    Ronda: 1, Guardada: "Sí", "Generada el": "2026-11-17T09:00:00", Semilla: 11, Porcentaje: 30, Universo: 40, Casos: 3,
    "Selección": "dirigida", Cortas: 1, "Sin envío": 1, Marcados: 0, "Al azar": 1, Sorteados: 1, Agregados: 0,
  }],
  supervision_casos: [
    { N: 1, CodPulso: "DIR-003", Enumerador: "Op-01", Ronda: 1, Motivo: "corta", Motivos: "corta|marcado", Origen: "sospecha" },
    { N: 2, CodPulso: "DIR-901", Enumerador: "Op-02", Ronda: 1, Motivo: "efectiva_sin_envio", Motivos: "efectiva_sin_envio", Origen: "sospecha" },
    { N: 3, CodPulso: "DIR-010", Enumerador: "Op-03", Ronda: 1, Motivo: "aleatorio", Motivos: "aleatorio", Origen: "sorteo" },
  ],
  supervision_reparto: [{ Enumerador: "Op-03", Efectivas: 20, Casos: 1, "Mínimo": false, Ronda: 1 }],
});

// El diálogo se pinta en un portal sobre document.body.
describe("Diálogo Nueva ronda", () => {
  it("pide la vista previa al motor con el 30 % y pinta la línea de motivos y el reparto del azar", async () => {
    api.apiSupervisionPreviaRonda.mockResolvedValue({
      numero: 2, porcentaje: 30, universo: 0, tamano: 0, casos: 38,
      porMotivo: { corta: 29, efectiva_sin_envio: 9, marcado: 0, sospecha: 0, aleatorio: 0 }, reparto: [], avisos: [],
    });
    act(() => root.render(<DialogoNuevaRonda numero={2} base={[]} nuevas={0} porcentajeInicial={30} onCerrar={() => {}} onHecha={() => {}} />));
    expect(document.body.textContent).toContain("Calculando la ronda");
    await esperar();
    expect(api.apiSupervisionPreviaRonda).toHaveBeenCalledWith({ porcentaje: 30, agregados: [] }, expect.anything());
    expect(document.body.textContent).toContain("Salen 38 casos: 38 por sospecha (29 cortas, 9 sin envío, 0 marcados) y 0 al azar");
  });

  it("con casos marcados que ya eran sospechosos muestra cuántos son, no 0 marcados", async () => {
    api.apiSupervisionPreviaRonda.mockResolvedValue({
      numero: 2, porcentaje: 30, universo: 0, tamano: 0, casos: 38, marcadosConSospecha: 2,
      porMotivo: { corta: 29, efectiva_sin_envio: 9, marcado: 0, sospecha: 0, aleatorio: 0 }, reparto: [], avisos: [],
    });
    act(() => root.render(<DialogoNuevaRonda numero={2} base={[]} nuevas={0} porcentajeInicial={30} onCerrar={() => {}} onHecha={() => {}} />));
    await esperar();
    expect(document.body.textContent).toContain("38 sospechosos (29 cortas, 9 sin envío) y 2 marcados.");
    expect(document.body.textContent).toContain("Los 2 marcados ya están entre los sospechosos y se cuentan una sola vez.");
  });

  it("la búsqueda nombra proGres solo si el estudio trae ese código", async () => {
    api.apiSupervisionPreviaRonda.mockResolvedValue(null);
    const caso = { codigo: "DIR-001", progres: "", enumerador: "Op-01", categoria: "", fecha: "", fechaKobo: "", responseId: "", ronda: null, corta: false };
    const pintar = async (progres: string) => {
      act(() => root.render(<DialogoNuevaRonda numero={2} base={[{ ...caso, progres }]} nuevas={1} porcentajeInicial={30} onCerrar={() => {}} onHecha={() => {}} />));
      await esperar();
      return document.body.querySelector<HTMLInputElement>(".mon-sup-buscar input")?.placeholder;
    };
    expect(await pintar("")).toBe("Buscar por código u operador");
    expect(await pintar("PG-77")).toBe("Buscar por código, proGres u operador");
  });

  it("si los sospechosos superan el tamaño lo dice, y el reparto lista el azar por operador", async () => {
    api.apiSupervisionPreviaRonda.mockResolvedValue({
      numero: 3, porcentaje: 10, universo: 20, tamano: 2, casos: 15,
      porMotivo: { corta: 8, efectiva_sin_envio: 2, marcado: 2, sospecha: 0, aleatorio: 3 },
      reparto: [{ enumerador: "Op-01", efectivas: 6, casos: 1, minimo: true }], avisos: [],
    });
    act(() => root.render(<DialogoNuevaRonda numero={3} base={[]} nuevas={20} porcentajeInicial={10} onCerrar={() => {}} onHecha={() => {}} />));
    await esperar();
    expect(document.body.textContent).toContain("12 por sospecha (8 cortas, 2 sin envío, 2 marcados) y 3 al azar");
    expect(document.body.textContent).toContain("Los sospechosos superan los 2 casos del 10 % y entran todos");
    expect(document.body.querySelector('[aria-label="Al azar por operador"]')?.textContent).toContain("Op-01");
  });
});

describe("Diálogo Nueva ronda con cortes de Material", () => {
  it("lista los cortes, abre con el que pidió Material y manda ese corte en la vista previa y al generar", async () => {
    api.apiSupervisionCortesDeMaterial.mockResolvedValue([
      { id: "corte-2026-12-01", campana: "telefonica.est", campanaNombre: "Llamadas, Estudiantes", publico: "", desde: "2026-12-01", hasta: "2026-12-05", ronda: null },
      { id: "corte-2026-11-20", campana: "telefonica.est", campanaNombre: "Llamadas, Estudiantes", publico: "", desde: "2026-11-20", hasta: "2026-11-25", ronda: 1 },
    ]);
    api.apiSupervisionPreviaRonda.mockResolvedValue({
      numero: 2, porcentaje: 30, universo: 4, tamano: 1, casos: 2,
      porMotivo: { corta: 1, efectiva_sin_envio: 0, marcado: 0, sospecha: 0, aleatorio: 1 }, reparto: [], avisos: [],
    });
    api.apiSupervisionNuevaRonda.mockResolvedValue({ ok: true, rondas: [], marcados: [], supervisados: [], state: null });
    const base = [
      { codigo: "A1", progres: "", enumerador: "Ana", categoria: "", fechaKobo: "2026-12-02 10:00", responseId: "", ronda: null },
      { codigo: "A2", progres: "", enumerador: "Ana", categoria: "", fechaKobo: "2026-12-09 10:00", responseId: "", ronda: null },
    ];
    act(() => root.render(
      <DialogoNuevaRonda numero={2} base={base} nuevas={2} porcentajeInicial={30} corteInicial={{ id: "corte-2026-12-01", campana: "telefonica.est" }} onCerrar={() => {}} onHecha={() => {}} />,
    ));
    await esperar();
    await esperar();
    const radios = [...document.body.querySelectorAll<HTMLInputElement>('input[name="mon-sup-corte"]')];
    expect(radios).toHaveLength(3);
    expect(radios[1].checked).toBe(true);
    // El corte que ya tiene su ronda no se vuelve a elegir.
    expect(radios[2].disabled).toBe(true);
    expect(document.body.textContent).toContain("ya tiene la Ronda 1");
    expect(api.apiSupervisionPreviaRonda).toHaveBeenLastCalledWith(
      expect.objectContaining({ corte: { id: "corte-2026-12-01", campana: "telefonica.est" } }), expect.anything(),
    );
    // Paso 4: sin buscar, se ven las efectivas del corte para elegir; la de otra fecha no.
    const elegir = document.body.querySelector('[aria-label="Casos para elegir"]');
    expect(elegir?.textContent).toContain("A1");
    expect(elegir?.textContent).not.toContain("A2");
    act(() => { (elegir?.querySelector("button") as HTMLButtonElement).click(); });
    expect(document.body.querySelector('[aria-label="Elegidos a mano"]')?.textContent).toContain("A1");
    const generar = [...document.body.querySelectorAll("button")].find((b) => b.textContent?.includes("Generar la Ronda 2"));
    act(() => { generar?.click(); });
    await esperar();
    expect(api.apiSupervisionNuevaRonda).toHaveBeenCalledWith(expect.objectContaining({
      agregados: ["A1"], corte: { id: "corte-2026-12-01", campana: "telefonica.est" },
    }));
  });
});

describe("Diálogo Nueva ronda con un corte pedido que no se resuelve", () => {
  it("no genera sobre todas las efectivas mientras el corte no aparece; elegir las encuestas lo habilita", async () => {
    api.apiSupervisionCortesDeMaterial.mockResolvedValue([]);
    api.apiSupervisionPreviaRonda.mockResolvedValue({
      numero: 2, porcentaje: 30, universo: 4, tamano: 1, casos: 1,
      porMotivo: { corta: 0, efectiva_sin_envio: 0, marcado: 0, sospecha: 0, aleatorio: 1 }, reparto: [], avisos: [],
    });
    api.apiSupervisionPreviaRonda.mockClear();
    act(() => root.render(
      <DialogoNuevaRonda numero={2} base={[]} nuevas={4} porcentajeInicial={30} corteInicial={{ id: "corte-x", campana: "telefonica.est" }} onCerrar={() => {}} onHecha={() => {}} />,
    ));
    await esperar();
    const generar = () => [...document.body.querySelectorAll("button")].find((b) => b.textContent?.includes("Generar la Ronda 2")) as HTMLButtonElement;
    expect(generar().disabled).toBe(true);
    expect(document.body.textContent).toContain("no está entre los cortes de este público");
    expect(api.apiSupervisionPreviaRonda).not.toHaveBeenCalled();
    act(() => { document.body.querySelector<HTMLInputElement>('input[name="mon-sup-corte"]')?.click(); });
    await esperar();
    expect(generar().disabled).toBe(false);
    expect(api.apiSupervisionPreviaRonda).toHaveBeenCalled();
  });

  it("lee dd/mm/aaaa como el motor y deja fuera del corte las efectivas sin fecha", async () => {
    expect(diaDeLaEncuesta("02/12/2026 10:00")).toBe("2026-12-02");
    expect(diaDeLaEncuesta("2026-12-02T10:00:00")).toBe("2026-12-02");
    expect(diaDeLaEncuesta("")).toBeNull();
    api.apiSupervisionCortesDeMaterial.mockResolvedValue([
      { id: "corte-2026-12-01", campana: "telefonica.est", campanaNombre: "", publico: "", desde: "2026-12-01", hasta: "2026-12-05", ronda: null },
    ]);
    const base = [
      { codigo: "D1", progres: "", enumerador: "Ana", categoria: "", fechaKobo: "02/12/2026", responseId: "", ronda: null },
      { codigo: "D2", progres: "", enumerador: "Ana", categoria: "", fechaKobo: "09/12/2026", responseId: "", ronda: null },
      { codigo: "D3", progres: "", enumerador: "Ana", categoria: "", fechaKobo: "", responseId: "", ronda: null },
    ];
    act(() => root.render(
      <DialogoNuevaRonda numero={2} base={base} nuevas={3} porcentajeInicial={30} corteInicial={{ id: "corte-2026-12-01", campana: "telefonica.est" }} onCerrar={() => {}} onHecha={() => {}} />,
    ));
    await esperar();
    const lista = document.body.querySelector('[aria-label="Casos para elegir"]')?.textContent ?? "";
    expect(lista).toContain("D1");
    expect(lista).not.toContain("D2");
    expect(lista).not.toContain("D3");
  });
});

describe("Control › Supervisión", () => {
  it("cada caso dice su motivo, la ronda su línea, y los marcados se listan con su nota y se quitan", async () => {
    api.apiSupervisionMarcados.mockResolvedValue({ marcados: [{ codigo: "DIR-020", nota: "Respuestas repetidas", marcadoEn: "t" }], supervisados: [] });
    api.apiSupervisionDesmarcar.mockResolvedValue([]);
    act(() => root.render(<MemoryRouter><Supervision reports={CORTE} /></MemoryRouter>));
    await esperar();
    const cabeceras = [...host.querySelectorAll(".mon-sup-tabla thead th")].map((th) => th.textContent);
    expect(cabeceras).toContain("Motivo");
    const motivos = [...host.querySelectorAll(".mon-sup-tabla tbody .mon-sup-motivo")].map((td) => td.textContent);
    expect(motivos).toEqual(["Corta", "Efectiva sin envío", "Al azar"]);
    expect(host.querySelector(".mon-sup-motivo.is-corta")?.getAttribute("title")).toBe("Corta; Marcado por el analista");
    expect(host.querySelector(".mon-sup-casos-motivos")?.textContent).toBe("2 por sospecha (1 corta, 1 sin envío, 0 marcados) y 1 al azar");

    const marcados = host.querySelector('[aria-label="Marcados para la próxima ronda"]');
    expect(marcados?.textContent).toContain("DIR-020");
    expect(marcados?.textContent).toContain("Respuestas repetidas");
    const quitar = host.querySelector<HTMLButtonElement>('[aria-label="Quitar DIR-020 de la supervisión"]');
    await act(async () => { quitar?.click(); });
    await esperar();
    expect(api.apiSupervisionDesmarcar).toHaveBeenCalledWith("DIR-020");
    expect(host.querySelector('[aria-label="Marcados para la próxima ronda"]')?.textContent).toContain("Sin casos marcados");
  });
});

describe("Marcar para supervisar", () => {
  it("en la ficha marca con nota y luego ofrece quitar; el error del motor queda en su caso", async () => {
    api.apiSupervisionMarcar.mockResolvedValue([{ codigo: "DIR-901", nota: "Dice Efectivo sin envío", marcadoEn: "t" }]);
    act(() => root.render(<MarcarParaSupervisar codigo="DIR-901" />));
    const input = host.querySelector<HTMLInputElement>(".mon-sup-marcar-campo input");
    expect(input).not.toBeNull();
    const boton = () => host.querySelector<HTMLButtonElement>(".mon-sup-marcar-ficha button");
    expect(boton()?.textContent).toBe("Marcar para supervisar");
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, "Dice Efectivo sin envío");
      input?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => { boton()?.click(); });
    await esperar();
    expect(api.apiSupervisionMarcar).toHaveBeenCalledWith({ codigo: "DIR-901", nota: "Dice Efectivo sin envío" });
    expect(boton()?.textContent).toBe("Quitar de la supervisión");
    expect(boton()?.getAttribute("aria-pressed")).toBe("true");
    expect(host.textContent).toContain('"Dice Efectivo sin envío"');
  });

  it("en la fila es un interruptor compacto que reconoce el código en clave y muestra el 422 del motor", async () => {
    useMarcadosDeSupervisionStore.setState({ marcados: [{ codigo: "DSC-001", nota: "", marcadoEn: "t" }], cargado: true });
    act(() => root.render(<><MarcarParaSupervisar codigo="DSC001" compacto /><MarcarParaSupervisar codigo="NO-ES" compacto /></>));
    const [primero, segundo] = [...host.querySelectorAll<HTMLButtonElement>(".mon-sup-marcar.is-compacto")];
    expect(primero.textContent).toBe("Marcado");
    expect(primero.getAttribute("aria-label")).toBe("Quitar de la supervisión: DSC001");
    expect(segundo.getAttribute("aria-label")).toBe("Marcar para supervisar: NO-ES");
    const { ApiError } = await import("../../../../../api/core");
    api.apiSupervisionMarcar.mockRejectedValue(new ApiError("E_MONITOREO_SUPERVISION_MARCADO_DESCONOCIDO", "El caso NO-ES no está en el corte."));
    await act(async () => { segundo.click(); });
    await esperar();
    expect(api.apiSupervisionMarcar).toHaveBeenCalledWith({ codigo: "NO-ES" });
    expect(segundo.getAttribute("title")).toBe("El caso NO-ES no está en el corte.");
    expect(primero.getAttribute("title")).not.toContain("no está en el corte");
  });
});

describe("Marcados de otro proyecto", () => {
  it("al cargar se vacían de inmediato, antes de que responda el motor", async () => {
    let responder: (valor: unknown) => void = () => {};
    api.apiSupervisionMarcados.mockReturnValue(new Promise((resolver) => { responder = resolver; }));
    useMarcadosDeSupervisionStore.setState({ marcados: [{ codigo: "OTRO-1", nota: "", marcadoEn: "t" }], cargado: true });
    const pendiente = useMarcadosDeSupervisionStore.getState().cargar();
    expect(useMarcadosDeSupervisionStore.getState().marcados).toEqual([]);
    expect(useMarcadosDeSupervisionStore.getState().cargado).toBe(false);
    responder({ marcados: [{ codigo: "PROPIO-1", nota: "", marcadoEn: "t" }], supervisados: [] });
    await pendiente;
    expect(useMarcadosDeSupervisionStore.getState().marcados.map((m) => m.codigo)).toEqual(["PROPIO-1"]);
  });
});

const CORTE_DIRIGIDO = reportes({
  supervision_resumen: [
    { Indicador: "Base", Valor: "228" }, { Indicador: "Declarados", Valor: "0" }, { Indicador: "Casos", Valor: "39" },
    { Indicador: "Semilla", Valor: "11" }, { Indicador: "Hoja", Valor: "sin_hoja" }, { Indicador: "Efectivas sin ronda", Valor: "0" },
  ],
  supervision_rondas: [{
    Ronda: 2, Guardada: "Sí", Porcentaje: 30, Universo: 0, Casos: 3, "Selección": "dirigida",
    Cortas: 2, "Sin envío": 1, Marcados: 0, "Al azar": 0, Sorteados: 0, Agregados: 0,
  }],
  supervision_casos: [
    { N: 1, CodPulso: "TEL0761", Enumerador: "Hugo Quispe", Ronda: 2, Motivo: "corta", Origen: "sospecha" },
    { N: 2, CodPulso: "TEL0772", Enumerador: "Hugo Quispe", Ronda: 2, Motivo: "corta", Origen: "sospecha" },
    { N: 3, CodPulso: "TEL0901", Enumerador: "Ines Cardenas", Ronda: 2, Motivo: "efectiva_sin_envio", Origen: "sospecha" },
  ],
  supervision_reparto: [
    { Enumerador: "Hugo Quispe", Efectivas: 0, Casos: 2, "Mínimo": false, "Por sospecha": 2, "Al azar": 0, Ronda: 2 },
    { Enumerador: "Ines Cardenas", Efectivas: 0, Casos: 1, "Mínimo": false, "Por sospecha": 1, "Al azar": 0, Ronda: 2 },
  ],
});

describe("Por operador en una ronda dirigida", () => {
  it("reparte todos los casos de la ronda por operador, aunque no haya azar", async () => {
    act(() => root.render(<MemoryRouter><Supervision reports={CORTE_DIRIGIDO} /></MemoryRouter>));
    await esperar();
    const panel = host.querySelector('[aria-label="Por operador"]');
    expect(panel?.querySelector(".mon-ctl-panel-cabecera span")?.textContent).toBe("2 con casos");
    const filas = [...(panel?.querySelectorAll(".mon-sup-lista li") ?? [])].map((li) => li.textContent);
    expect(filas[0]).toContain("Hugo Quispe");
    expect(filas[0]).toContain("2 y 0");
    expect(filas[1]).toContain("Ines Cardenas");
  });
});

describe("Un caso que ya salió en una ronda", () => {
  it("dice en qué ronda está y no ofrece marcarlo, en la fila y en la ficha", async () => {
    useMarcadosDeSupervisionStore.setState({ marcados: [], supervisados: [{ codigo: "TEL-0761", ronda: 2 }], cargado: true });
    act(() => root.render(<><MarcarParaSupervisar codigo="TEL0761" compacto /><MarcarParaSupervisar codigo="TEL0761" /></>));
    expect(host.querySelectorAll("button")).toHaveLength(0);
    expect(host.querySelector(".mon-sup-marcar-ronda")?.textContent).toBe("Ronda 2");
    expect(host.textContent).toContain("En la Ronda 2");
  });
});

describe("Generar la ronda", () => {
  it("cierra el diálogo al guardar y pide el estado detrás, con el scope del corte", async () => {
    api.apiSupervisionPreviaRonda.mockResolvedValue({
      numero: 3, porcentaje: 30, universo: 0, tamano: 0, casos: 1,
      porMotivo: { corta: 0, efectiva_sin_envio: 0, marcado: 1, sospecha: 0, aleatorio: 0 }, reparto: [], avisos: [],
    });
    api.apiSupervisionNuevaRonda.mockResolvedValue({ ok: true, rondas: [], marcados: [], supervisados: [], state: null });
    let entregar: (valor: unknown) => void = () => {};
    estado.apiMonitoreoState.mockReturnValue(new Promise((resolver) => { entregar = resolver; }));
    const cambios: unknown[] = [];
    const corte = { ...CORTE_DIRIGIDO, report_scope: "phone_summary" } as MonitoreoAcreditacionReports;
    act(() => root.render(
      <MemoryRouter initialEntries={["/monitoreo?panel=nueva-ronda"]}>
        <Supervision reports={corte} onStateChange={(s) => cambios.push(s)} />
      </MemoryRouter>,
    ));
    await esperar();
    const generar = [...document.body.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.startsWith("Generar"));
    expect(generar).toBeTruthy();
    await act(async () => { generar?.click(); });
    await esperar();
    // El diálogo ya se cerró aunque el estado no haya llegado.
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(estado.apiMonitoreoState).toHaveBeenCalledWith({ includeReports: true, reportScope: "phone_summary", force: true });
    expect(cambios).toHaveLength(0);
    await act(async () => { entregar({ ok: true }); });
    expect(cambios).toEqual([{ ok: true }]);
  });
});
