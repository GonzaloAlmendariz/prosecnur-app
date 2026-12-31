import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { MonitoreoMailchimpEnvio, MonitoreoMailchimpEstado, MonitoreoMailchimpPublico } from "../../../../../../api/monitoreoMailchimp";
import { campanas, csvDeInvalidos, secuenciaDeEnvios, tasasPorPublico, aperturaAutomatica, papelesQueInforman } from "./correoModelo";
import { CorreoVista } from "./Correo";
import { rendimientoPorEnvio } from "./rendimientoPorEnvioModelo";
import { tramosDelPublico } from "../../avanceCorreoEmbudoModelo";

const cifras = (entregados: number, abrieron: number, clics: number, respuestas: number) => ({
  enviados: entregados, entregados, rebotes_duros: 0, rebotes_blandos: 0, aperturas: abrieron, aperturas_sin_proxy: abrieron,
  clics, bajas: 0, quejas: 0, respuestas, tasa_apertura: null, tasa_clic: null, tasa_baja: 0, tasa_queja: 0,
});
const envio = (campaign_id: string, titulo: string, enviado_at: string, orden: number, actor: string, c: ReturnType<typeof cifras>): MonitoreoMailchimpEnvio => ({
  ...c, campaign_id, titulo, asunto: "", enviado_at, etiqueta: "PRUEBA ACREDITA", tipo: orden > 1 ? "recordatorio" : "invitacion", orden, actor, por_actor: [],
});
const publico = (actor: string, universo: number, extra: Partial<MonitoreoMailchimpPublico> = {}): MonitoreoMailchimpPublico => ({
  actor, universo, invitados: null, invalidos: 0, alcanzable: universo, efectivas: null, por_correo: null, otros_canales: [], tasa_universo: null, tasa_alcanzable: null,
  bajas: 0, quejas: 0, envios: 0, ultimo: null, ritmo: "sin_envios", ritmo_motivo: "El público todavía no recibe envíos.", ...extra, control: extra.control ?? null,
});

const envios = [
  envio("eb505ad1d8", "Recordatorio piloto", "2026-10-21T21:02:00Z", 2, "Piloto", cifras(5, 4, 0, 0)),
  envio("6d3c158034", "Invitación piloto", "2026-10-21T18:03:00Z", 1, "Piloto", cifras(7, 7, 2, 2)),
];
const publicos = [
  publico("Estudiantes de pregrado", 22820),
  publico("Piloto", 7, { efectivas: 2, tasa_alcanzable: 0.286, ritmo: "seguir", envios: 2 }),
];
const estado: MonitoreoMailchimpEstado = {
  ok: true, conectado: true, list_id: "e1a9ab97a5", leido_at: "2026-10-22T19:10:00Z", preparando: false,
  umbrales: { baja_espaciar: 0.005, queja_espaciar: 0.001, queja_detener: 0.003 }, avisos: [], publicos, envios,
  invalidos: { total: 0, por_actor: [], filas: [] },
};

describe("Control › Correo", () => {
  it("arma la secuencia por público en el orden de envío, con la siguiente columna vacía", () => {
    const secuencia = secuenciaDeEnvios(publicos, envios);
    expect(secuencia.columnas).toBe(3);
    expect(secuencia.filas[0].publico.actor).toBe("Piloto");
    expect(secuencia.filas[0].celdas.map((celda) => celda?.entregados ?? null)).toEqual([7, 5, null]);
    expect(secuencia.filas[1].celdas.every((celda) => celda === null)).toBe(true);
  });

  it("dice de qué invitación es recordatorio cada campaña", () => {
    const lista = campanas(publicos, envios);
    expect(lista.map((campana) => campana.campaignId)).toEqual(["6d3c158034", "eb505ad1d8"]);
    expect(lista[0].papeles).toEqual([{ publico: "Piloto", posicion: 1, rotulo: "Invitación", recordatorioDe: null }]);
    expect(lista[1].papeles[0]).toMatchObject({ rotulo: "Recordatorio 1", recordatorioDe: "Invitación piloto" });
  });

  it("ordena la tasa sobre la base alcanzable con los sin dato al final", () => {
    expect(tasasPorPublico(publicos).map((item) => item.publico)).toEqual(["Piloto", "Estudiantes de pregrado"]);
  });

  it("exporta inválidos solo con tokens y rótulos legibles", () => {
    const csv = csvDeInvalidos([{ token: "t1", actor: "Piloto", motivo: "rebote_duro", campaign_id: "6d3c158034", fecha: "2026-10-21" }], new Map([["6d3c158034", "Invitación piloto"]]), () => "Rebote");
    expect(csv.split("\n")[1]).toBe("t1,Piloto,Rebote,Invitación piloto,2026-10-21");
  });

  it("dibuja matriz, embudos, campañas y la columna derecha sin claves técnicas", () => {
    const html = renderToStaticMarkup(
      <CorreoVista estado={estado} audiencias={[{ id: "e1a9ab97a5", name: "PULSO PUCP", member_count: 7 }]} foco="Piloto" lectura={null} onElegirPublico={() => {}} onLeer={() => {}} onCambiarAudiencia={() => {}} />,
    );
    for (const texto of ["Secuencia de envíos por público", "Invitación", "Recordatorio 1", "Campañas", "PULSO PUCP", "Umbrales de ritmo", "Tasa sobre la base alcanzable", "Correos inválidos", "Sin envío"]) {
      expect(html).toContain(texto);
    }
    expect(html).toContain("Base alcanzable de 7");
    expect(html).not.toMatch(/sin_envios|rebote_duro|tasa_alcanzable|>seguir</);
  });

  it("las respuestas de otro canal van aparte y no figuran en ningún envío", () => {
    const conLlamadas = publico("Piloto", 7, {
      efectivas: 5, por_correo: 2, otros_canales: [{ canal: "Telefónico", n: 2 }, { canal: "Sin canal", n: 1 }], ritmo: "seguir", envios: 2,
    });
    const aportes = rendimientoPorEnvio(tramosDelPublico(envios, "Piloto"), conLlamadas).aportes;
    expect(aportes.map((a) => [a.rotulo, a.valor])).toEqual([
      ["Invitación", 2], ["Respondieron por teléfono", 2], ["Respondieron sin canal registrado", 1], ["Sin respuesta", 2],
    ]);
    const html = renderToStaticMarkup(
      <CorreoVista estado={{ ...estado, publicos: [conLlamadas] }} audiencias={[]} foco="Piloto" lectura={null} onElegirPublico={() => {}} onLeer={() => {}} onCambiarAudiencia={() => {}} />,
    );
    expect(html).toContain("<dt>Respuestas por correo</dt><dd class=\"acr-av-num\">2</dd>");
    expect(html).toContain("2 por teléfono, no se atribuyen a un envío");
    expect(html).toContain("1 sin canal registrado, no se atribuye a un envío");
  });

  it("una apertura casi total no se lee como lectura, y el papel sólo se dice cuando informa", () => {
    expect(aperturaAutomatica(21808, 22811)).toBe(true);
    expect(aperturaAutomatica(1727, 11230)).toBe(false);
    expect(aperturaAutomatica(null, 100)).toBe(false);
    const lista = campanas(publicos, envios);
    expect(papelesQueInforman(lista[0])).toEqual([]);
    expect(papelesQueInforman(lista[1])).toHaveLength(1);
  });
});

describe("Control › Correo con el plan de Material de campo", () => {
  const delPlan = (id: string, at: string, orden: number, rotulo: string, grupo: string, c: ReturnType<typeof cifras>): MonitoreoMailchimpEnvio => ({
    ...envio(id, `Campaña ${id}`, at, orden, "Piloto", c), campana: "cm1", send_id: orden === 1 ? "invitacion" : "recordatorio-1", rotulo, grupo,
  });
  const conGrupos = [
    delPlan("inv", "2026-10-21T18:00:00Z", 1, "Invitación", "", cifras(7, 7, 2, 2)),
    delPlan("ga", "2026-10-23T13:00:00Z", 2, "Último aviso", "A", cifras(3, 2, 1, 1)),
    delPlan("gb", "2026-10-23T20:00:00Z", 2, "Último aviso", "B", cifras(2, 1, 0, 0)),
  ];

  it("los dos grupos de la prueba de horarios ocupan una sola columna y suman sus cifras", () => {
    const secuencia = secuenciaDeEnvios(publicos, conGrupos);
    const fila = secuencia.filas.find((f) => f.publico.actor === "Piloto");
    expect(fila?.celdas.map((celda) => celda?.entregados ?? null)).toEqual([7, 5, null]);
    expect(fila?.celdas[1]?.campaignIds).toEqual(["ga", "gb"]);
  });

  it("un público minoritario cuenta los grupos como un envío y no deja huecos", () => {
    const mixto = (e: MonitoreoMailchimpEnvio): MonitoreoMailchimpEnvio => ({ ...e, actor: "Pregrado", por_actor: [{ ...cifras(1, 1, 0, 0), actor: "Pregrado" }, { ...cifras(1, 0, 0, 0), actor: "Piloto" }] });
    const r2 = { ...delPlan("r2", "2026-10-26T13:00:00Z", 3, "Recordatorio 2", "", cifras(2, 1, 0, 0)), send_id: "recordatorio-2" };
    const lista = [...conGrupos, r2].map(mixto);
    const fila = secuenciaDeEnvios(publicos, lista).filas.find((f) => f.publico.actor === "Piloto");
    expect(fila?.celdas.map((celda) => celda?.posicion ?? null)).toEqual([1, 2, 3, null]);
  });

  it("cada campaña lleva el rótulo del plan con su grupo", () => {
    const lista = campanas(publicos, conGrupos);
    expect(lista.map((c) => c.papeles[0]?.rotulo)).toEqual(["Invitación", "Último aviso, grupo A", "Último aviso, grupo B"]);
    expect(lista[2].papeles[0]).toMatchObject({ posicion: 2, recordatorioDe: "Campaña inv" });
  });

  it("la vista titula cada envío con el del plan, no con el orden de salida", () => {
    const html = renderToStaticMarkup(
      <CorreoVista estado={{ ...estado, envios: conGrupos }} audiencias={[]} foco="Piloto" lectura={null} onElegirPublico={() => {}} onLeer={() => {}} onCambiarAudiencia={() => {}} />,
    );
    expect(html).toContain("<strong>Último aviso</strong>");
    expect(html).toContain("Piloto: último aviso, grupo A de");
    expect(html).toContain("Los recordatorios sumaron 1 respuesta ");
    expect(html).not.toContain("Recordatorio 2");
  });

  it("el rendimiento por envío suma los grupos en una fila y reparte la base alcanzable", () => {
    const piloto = publico("Piloto", 10, { efectivas: 4, envios: 2 });
    const r = rendimientoPorEnvio(tramosDelPublico(conGrupos, piloto.actor), piloto);
    expect(r.filas.map((f) => [f.rotulo, f.recibieron, f.abrieron, f.clic, f.respondieron, f.grupos.join("")])).toEqual([
      ["Invitación", 7, 7, 2, 2, ""],
      ["Último aviso", 5, 3, 1, 1, "AB"],
    ]);
    expect(r.base).toBe(10);
    expect(r.aportes.map((t) => [t.tipo, t.valor, t.tono])).toEqual([["envio", 2, 0], ["envio", 1, 1], ["sin_envio", 1, 0], ["sin_respuesta", 6, 0]]);
    expect(r.aportes.reduce((s, t) => s + t.proporcion, 0)).toBeCloseTo(1);
    expect(r.deRecordatorios).toEqual({ respuestas: 1, parte: 1 / 3 });
  });

  it("una cifra que falta en un grupo deja la suma sin dato, y sin base no hay barra de aportes", () => {
    const sinClic = conGrupos.map((e) => (e.grupo === "B" ? { ...e, clics: null } : e));
    const r = rendimientoPorEnvio(tramosDelPublico(sinClic, "Piloto"), publico("Piloto", 0));
    expect(r.filas[1].clic).toBeNull();
    expect(r.base).toBeNull();
    expect(r.aportes).toEqual([]);
  });

  it("la vista dibuja un sobre y una fila por envío del plan", () => {
    const html = renderToStaticMarkup(
      <CorreoVista estado={{ ...estado, envios: conGrupos }} audiencias={[]} foco="Piloto" lectura={null} onElegirPublico={() => {}} onLeer={() => {}} onCambiarAudiencia={() => {}} />,
    );
    expect(html.match(/class="acr-re-fila"/g)).toHaveLength(2);
    expect(html.match(/acr-re-sobre is-envio-/g)).toHaveLength(2);
    expect(html).toContain("grupos A y B");
    expect(html).toContain("Aporte de cada envío a la base alcanzable de 7");
  });
});
