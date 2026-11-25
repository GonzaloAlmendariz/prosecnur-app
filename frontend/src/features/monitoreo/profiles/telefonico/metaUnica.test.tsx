import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { MonitoreoAcreditacionReports, MonitoreoGoal } from "../../../../api/client";
import { phoneQuotaCardsForDashboard } from "./TelefonicoMonitoreoPage";
import { CuotasFaltanteDelCorte } from "./avance/CuotasFaltanteDelCorte";
import { conSerieDeMetaUnica, entradaDeCuotasFaltante } from "./avance/entradaDeCuotas";
import { Ritmo } from "./avance/Ritmo";
import { notaSinCategoria, serieDiariaDelCorte } from "./avance/ritmoModel";
import { Barrido } from "./control/Barrido";
import { construirBarrido } from "./control/barridoModel";
import { ROTULO_DE_META_UNICA, VARIABLE_DE_META_UNICA, esMetaUnica, esVariableDeMetaUnica, universoDeMetaUnica } from "./metaUnica";
import { Cuotas } from "./modelo/Cuotas";
import { validarMetaUnica } from "./modelo/cuotasModel";
import { configDeMetaUnica, configEsMetaUnica, metaUnicaDelEditor, metasQueSeQuitan } from "./modelo/metaUnicaDelEditor";
import { rotuloDeVariable, variablesDeCuotaOfrecidas } from "./modelo/variablesDeCuota";
import { indicadoresDelModo, resumenDelModo } from "./navegacion/barraTelefonica";
import { rotuloDelSegmento, variableDeCuotas } from "./segmentoDeCuotas";

function reportes(bloques: Record<string, Array<Record<string, unknown>>>): MonitoreoAcreditacionReports {
  return {
    schema: "test", generated_at: "", reference_tabs: [],
    sheets: [{ id: "monitoreo_telefonico", title: "Telefónico", blocks: Object.entries(bloques).map(([id, rows]) => ({ id, title: id, columns: [], rows })) }],
  } as unknown as MonitoreoAcreditacionReports;
}

// PDM InfoACNUR 2026 Q4 tal como lo publica el motor: una fila, Actor "Total".
const CUOTA_UNICA = [
  { Actor: "Total", Variable: ".meta_unica", Valor: "Total", Universo: 400, Meta: 400, Efectivas: 6, "No barridos": 388, Rechazos: 1, Origen: "kobo" },
];
const META_UNICA = reportes({
  cuotas_variable: CUOTA_UNICA,
  avance_efectivo_variable_dia: [
    { Variable: ".meta_unica", Valor: "Total", Fecha: "2026-11-23", Efectivas: 2, "Efectivas Kobo": 2 },
    { Variable: ".meta_unica", Valor: "Total", Fecha: "2026-11-24", Efectivas: 4, "Efectivas Kobo": 4 },
  ],
  avance_efectivo_dia: [
    { Fecha: "2026-11-23", "Efectivas Kobo": 2 },
    { Fecha: "2026-11-24", "Efectivas Kobo": 4 },
  ],
  resumen_telefonico: [
    { Indicador: "Casos barridos", Casos: 12 },
    { Indicador: "No barridos", Casos: 388 },
    { Indicador: "Total telefónico", Casos: 400 },
  ],
});

// El mismo estudio con el eje inventado de antes: el canal, con un solo valor.
const CON_EJE = reportes({
  cuotas_variable: [{ Actor: "Total", Variable: "Canal", Valor: "Telefónico", Universo: 400, Meta: 400, Efectivas: 6, "No barridos": 388, Rechazos: 1 }],
  avance_efectivo_variable_dia: [
    { Variable: "Canal", Valor: "Telefónico", Fecha: "2026-11-23", Efectivas: 2, "Efectivas Kobo": 2 },
    { Variable: "Canal", Valor: "Telefónico", Fecha: "2026-11-24", Efectivas: 4, "Efectivas Kobo": 4 },
  ],
  resumen_telefonico: [{ Indicador: "Total telefónico", Casos: 400 }],
});

const enRuta = (ruta: string, nodo: React.ReactNode) => renderToStaticMarkup(<MemoryRouter initialEntries={[ruta]}>{nodo}</MemoryRouter>);

describe("meta única: detección y rótulo", () => {
  it("reconoce la variable del motor y nunca la muestra", () => {
    expect(esVariableDeMetaUnica(VARIABLE_DE_META_UNICA)).toBe(true);
    expect(esVariableDeMetaUnica(" .META_UNICA ")).toBe(true);
    expect(esVariableDeMetaUnica("Canal")).toBe(false);
    expect(rotuloDeVariable(".meta_unica")).toBe(ROTULO_DE_META_UNICA);
    expect(rotuloDelSegmento(".meta_unica")).toBe("Meta única");
    expect(rotuloDeVariable("dim_actor")).toBe("Actor");
  });

  it("el corte es de meta única sólo con la fila del motor y sin otra variable con meta", () => {
    expect(esMetaUnica(CUOTA_UNICA)).toBe(true);
    expect(esMetaUnica([{ Variable: "Canal", Meta: 400 }])).toBe(false);
    expect(esMetaUnica([])).toBe(false);
    expect(esMetaUnica([...CUOTA_UNICA, { Variable: "Sede", Valor: "SJL", Meta: 100 }])).toBe(false);
    // Una variable sin metas (sólo universo) no quita la meta única.
    expect(esMetaUnica([...CUOTA_UNICA, { Variable: "Sede", Valor: "SJL", Universo: 100 }])).toBe(true);
    expect(universoDeMetaUnica(CUOTA_UNICA)).toBe(400);
    expect(universoDeMetaUnica([{ Variable: "Canal", Universo: 400 }])).toBeNull();
  });

  it("no se ofrece entre los ejes de cuota", () => {
    expect(variablesDeCuotaOfrecidas([".meta_unica", "Sede", "Sexo"], [], [])).toEqual(["Sede", "Sexo"]);
  });
});

describe("meta única: la configuración", () => {
  const POR_SEDE: MonitoreoGoal[] = [{ filters: { Sede: "SJL" }, meta: 100 }, { filters: { Sede: "SMP" }, meta: 300 }];
  const POR_ACTOR: MonitoreoGoal = { filters: { Actor: "Docentes" }, meta: 50 };

  it("lo es con objetivo total, sin eje y sin metas por variable", () => {
    expect(configEsMetaUnica({ objetivo_total: 400, control_vars: [], goals: [] })).toBe(true);
    expect(configEsMetaUnica({ objetivo_total: 400, control_vars: [], goals: [POR_ACTOR] })).toBe(true);
    expect(configEsMetaUnica({ objetivo_total: null, control_vars: [], goals: [] })).toBe(false);
    expect(configEsMetaUnica({ objetivo_total: 0, control_vars: [], goals: [] })).toBe(false);
    expect(configEsMetaUnica({ objetivo_total: 400, control_vars: ["Sede"], goals: [] })).toBe(false);
    expect(configEsMetaUnica({ objetivo_total: 400, control_vars: [], goals: POR_SEDE })).toBe(false);
    expect(configEsMetaUnica(null)).toBe(false);
  });

  it("al usarla se guarda sin eje ni metas por variable y con el objetivo", () => {
    expect(configDeMetaUnica({ goals: [...POR_SEDE, POR_ACTOR] }, 400)).toEqual({ control_vars: [], goals: [POR_ACTOR], objetivo_total: 400 });
    expect(configDeMetaUnica({ goals: POR_SEDE }, null)).toBeNull();
    expect(configDeMetaUnica({ goals: POR_SEDE }, 0)).toBeNull();
    expect(metasQueSeQuitan([...POR_SEDE, POR_ACTOR])).toBe(2);
  });

  it("el editor recibe lo guardado, el universo del corte y cómo guardarla", () => {
    const guardados: unknown[] = [];
    const { metaUnica } = metaUnicaDelEditor({ control_vars: ["Sede"], goals: POR_SEDE, objetivo_total: 400 }, CUOTA_UNICA, (patch) => guardados.push(patch));
    expect(metaUnica).toMatchObject({ guardada: false, universo: 400, metasQueSeQuitan: 2 });
    metaUnica.usar(null);
    expect(guardados).toEqual([]);
    metaUnica.usar(400);
    expect(guardados).toEqual([{ control_vars: [], goals: [], objetivo_total: 400 }]);
  });

  it("valida que haya objetivo y que el listado lo cubra", () => {
    expect(validarMetaUnica({ objetivoTotal: null, universo: 400 })).toEqual([{ tono: "aviso", texto: "Falta el objetivo total." }]);
    expect(validarMetaUnica({ objetivoTotal: 400, universo: 2296 })).toEqual([{ tono: "ok", texto: "El listado de 2,296 casos cubre el objetivo total de 400." }]);
    expect(validarMetaUnica({ objetivoTotal: 400, universo: 300 })[0]).toEqual({ tono: "aviso", texto: "El objetivo total de 400 supera el listado de 300 casos." });
    expect(validarMetaUnica({ objetivoTotal: 400, universo: null })[0].tono).toBe("ok");
  });
});

describe("meta única: Modelo, Cuotas", () => {
  const base = {
    variable: "Sede",
    etiquetaDeVariable: "Sede",
    candidatas: [{ name: "Sede", label: "Sede", categories: 2, universe: 400, meta: 0, enUso: false }],
    onElegir: () => undefined,
    onUsar: () => undefined,
    variableGuardada: false,
    filas: [{ value: "SJL", universe: 250, meta: null, effective: 0 }, { value: "SMP", universe: 150, meta: null, effective: 0 }],
    pendientes: {},
    onMeta: () => undefined,
    cambiadas: 0,
    etiquetaConfirmar: "Confirmar",
    onConfirmar: () => undefined,
    onDescartar: () => undefined,
    onQuitar: () => undefined,
    onAgregar: () => undefined,
    objetivoTotal: 400,
    onObjetivoTotal: () => undefined,
    filtro: "",
    calendario: { ventana: "", reporte: "", fases: 0, dias: [], nota: "" },
    estado: null,
  };
  const metaUnica = (guardada: boolean) => ({ guardada, universo: 400, metasQueSeQuitan: 0, usar: () => undefined });

  it("guardada: sólo el objetivo total y el universo, sin tabla ni categorías", () => {
    const html = enRuta("/monitoreo?seccion=modelo&pestana=cuotas", <Cuotas {...base} metaUnica={metaUnica(true)} />);
    expect(html).toContain('aria-label="Meta única"');
    expect(html).toContain("Solo objetivo total, en uso");
    expect(html).toContain('aria-label="Objetivo total"');
    expect(html).toContain("El listado de 400 casos cubre el objetivo total de 400.");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("reparto proporcional");
    expect(html).not.toContain("Otra categoría");
    expect(html).not.toContain("Referencial");
    expect(html).not.toContain("para cuotas");
    expect(html).not.toContain(".meta_unica");
  });

  it("con un eje guardado la opción se ofrece y la vista sigue siendo la tabla", () => {
    const html = enRuta("/monitoreo?seccion=modelo&pestana=cuotas", <Cuotas {...base} variableGuardada metaUnica={metaUnica(false)} />);
    expect(html).toContain("Solo objetivo total</em>");
    expect(html).toContain("<table");
    expect(html).toContain("Metas por sede");
  });

  it("sin la prop, la vista es la de siempre y no ofrece la opción", () => {
    const html = enRuta("/monitoreo?seccion=modelo&pestana=cuotas", <Cuotas {...base} />);
    expect(html).not.toContain("Meta única");
    expect(html).toContain("<table");
  });
});

describe("meta única: la barra del modo", () => {
  it('dice "Meta única" sin contar valores y conserva lo que falta', () => {
    const cuotas = phoneQuotaCardsForDashboard(META_UNICA);
    expect(cuotas).toHaveLength(1);
    const resumen = resumenDelModo({ cuotas, variables: CUOTA_UNICA.map((fila) => ({ variable: fila.Variable, meta: fila.Meta })), porRevisar: null });
    const [eje, faltan] = indicadoresDelModo(resumen);
    expect(eje).toMatchObject({ etiqueta: "Eje de cuota", valor: "Meta única" });
    expect(faltan).toMatchObject({ etiqueta: "Faltan", valor: "394 de 400" });
  });

  it("con un eje real sigue contando sus valores", () => {
    const resumen = resumenDelModo({ cuotas: phoneQuotaCardsForDashboard(CON_EJE), variables: [{ variable: "Canal", meta: 400 }], porRevisar: null });
    expect(indicadoresDelModo(resumen)[0].valor).toBe("Canal, 1 valor");
  });
});

describe("meta única: Avance, Cuotas", () => {
  it("la fila con Actor Total llega al modelo con su serie diaria", () => {
    const { modelo } = entradaDeCuotasFaltante(META_UNICA, null, phoneQuotaCardsForDashboard(META_UNICA));
    expect(modelo.metaUnica).toBe(true);
    expect(modelo.segmento).toBe("Meta única");
    expect(modelo.filas).toHaveLength(1);
    expect(modelo.total).toMatchObject({ meta: 400, efectivas: 6, faltan: 394, sinLlamar: 388, universo: 400 });
    expect(modelo.ritmo).toEqual({ porDia: 3, dias: 2 });
    expect(modelo.faltanteDiario.series[0].valores).toEqual([398, 394]);
    expect(modelo.selector).toBeNull();
  });

  it("la serie se cruza por la variable y no toca un corte con más de una cuota", () => {
    const cuota = { id: "a", actor: "Total", universe: 400, effective: 6, partial: 0, refusals: 1, pending: 388, meta: 400, dailyPoints: [] };
    const diario = [{ Variable: ".meta_unica", Fecha: "2026-11-23", Efectivas: 2, "Efectivas Kobo": 2 }, { Variable: "Canal", Fecha: "2026-11-23", Efectivas: 9, "Efectivas Kobo": 9 }];
    expect(conSerieDeMetaUnica([cuota], diario)[0].dailyPoints).toEqual([{ date: "2026-11-23", effective: 2 }]);
    expect(conSerieDeMetaUnica([cuota, { ...cuota, id: "b" }], diario).every((item) => item.dailyPoints.length === 0)).toBe(true);
  });

  it("pinta una ficha: sin categoría, sin Total, sin Referenciales y el listado sin eje", () => {
    const html = enRuta("/monitoreo?seccion=avance&pestana=cuotas", <CuotasFaltanteDelCorte reports={META_UNICA} state={null} tarjetas={phoneQuotaCardsForDashboard} />);
    expect(html).toContain("es-meta-unica");
    expect(html).toContain("<b>Avance de la meta</b>");
    expect(html).toContain('aria-label="Listado"');
    expect(html).toContain("Faltan para la meta");
    expect(html).toContain("De dónde sale la cifra");
    expect(html).toContain("Sin llamar");
    expect(html.match(/role="row"/g)).toHaveLength(2);
    expect(html).not.toContain("<b>Total</b>");
    expect(html).not.toContain("Referenciales");
    expect(html).not.toContain("Listado por");
    expect(html).not.toContain("cuánto falta por");
    expect(html).not.toContain("por meta única");
    expect(html).not.toContain(".meta_unica");
  });

  it("con un eje real la vista conserva la tabla, el Total y Referenciales", () => {
    const { modelo } = entradaDeCuotasFaltante(CON_EJE, null, phoneQuotaCardsForDashboard(CON_EJE));
    expect(modelo.metaUnica).toBe(false);
    const html = enRuta("/monitoreo?seccion=avance&pestana=cuotas", <CuotasFaltanteDelCorte reports={CON_EJE} state={null} tarjetas={phoneQuotaCardsForDashboard} />);
    expect(html).not.toContain("es-meta-unica");
    expect(html).toContain("cuánto falta por canal");
    expect(html).toContain("<b>Total</b>");
    expect(html).toContain("Referenciales");
    expect(html).toContain("Listado por canal");
  });
});

describe("meta única: Avance, Ritmo", () => {
  it("la serie del corte es la de la meta única y lo declara", () => {
    const corte = serieDiariaDelCorte(META_UNICA);
    expect(corte.metaUnica).toBe(true);
    expect(corte.serie.total).toBe(6);
    expect(corte.serie.categorias).toEqual([{ nombre: "Total", total: 6 }]);
    expect(serieDiariaDelCorte(CON_EJE).metaUnica).toBe(false);
    expect(variableDeCuotas(CUOTA_UNICA.map((fila) => ({ variable: fila.Variable, meta: fila.Meta })))).toBe(".meta_unica");
  });

  it("una efectiva fuera de la serie no se dice sin meta única", () => {
    expect(notaSinCategoria(1, "Meta única")).toBe("1 efectiva de la plataforma no entra a la serie");
    expect(notaSinCategoria(1, "Actor")).toBe("1 efectiva de la plataforma sin actor no entra a la serie");
  });

  it("no pinta la tabla por categoría y día ni nombra el eje en el título", () => {
    const html = enRuta("/monitoreo?seccion=avance&pestana=ritmo", <Ritmo reports={META_UNICA} state={null} tarjetas={phoneQuotaCardsForDashboard} />);
    expect(html).toContain("<strong>Efectivas de la plataforma por día</strong>");
    expect(html).not.toContain("mon-cadencia-calor");
    expect(html).not.toContain("meta única");
    expect(html).not.toContain(".meta_unica");
    const conEje = enRuta("/monitoreo?seccion=avance&pestana=ritmo", <Ritmo reports={CON_EJE} state={null} tarjetas={phoneQuotaCardsForDashboard} />);
    expect(conEje).toContain("Efectivas de la plataforma por día y canal");
    expect(conEje).toContain("Efectivas por canal y día");
  });
});

describe("meta única: Control, Barrido", () => {
  const cuotas = [{ actor: "Total", universe: 400, effective: 6, partial: 0, refusals: 1, pending: 388 }];

  it("el modelo lo declara y la vista no pinta el listado por categoría", () => {
    const modelo = construirBarrido({ reports: META_UNICA, reglas: [], cuotas });
    expect(modelo.metaUnica).toBe(true);
    expect(modelo.listado).toBe(400);
    const html = renderToStaticMarkup(<Barrido modelo={modelo} segmento="Meta única" />);
    expect(html).not.toContain("mon-barrido-matriz");
    expect(html).not.toContain("Listado por");
    expect(html).toContain("Embudo del barrido");
    expect(html).toContain("Status del cliente");
  });

  it("con un eje real el listado por categoría sigue", () => {
    const modelo = construirBarrido({ reports: CON_EJE, reglas: [], cuotas: [{ ...cuotas[0], actor: "Telefónico" }] });
    expect(modelo.metaUnica).toBe(false);
    expect(renderToStaticMarkup(<Barrido modelo={modelo} segmento="Canal" />)).toContain("Listado por canal");
  });
});
