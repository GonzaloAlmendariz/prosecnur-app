/**
 * Z24 (ADR 0149): la manzana es la ficha de un encuestador y el reemplazo la sustituye. El motor publica
 * `advance.manzana_en_uso`; Avance › UMP dice por qué cada UMP usa esa manzana, atribuye la UMP al encuestador asignado
 * con "Llegaron" aparte, ofrece sustituir, deshacer y decidir, y la bandeja lista las consultas. Sin esas claves
 * (corte viejo) no aparece nada nuevo.
 */

import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import {
  normalizeTerritorialConsultaDeManzana,
  normalizeTerritorialConsultasDeManzana,
  normalizeTerritorialManzanaEnUso,
  type MonitoreoTerritorialDashboard,
} from "../../../../../api/client";
import { CORTE_DE_CUOTAS } from "./fixtures/corteDeCuotas";
import { construirFaltante } from "./faltanteModel";
import { construirFichaDeUmp } from "./fichaUmpModel";
import {
  accionesDeUmp,
  focoDeAccion,
  leerFocoDeAccion,
  manzanaEnUsoDelCorte,
  pedidoDeAccion,
  resumenDeManzanaEnUso,
  rotuloDeOrigen,
  textoDeEncuestador,
  textoDeLlegaron,
} from "./manzanaEnUsoModelo";
import { RecorridoPorGpsTab } from "../recorrido/RecorridoPorGpsTab";
import { construirUmps, filtrarUmps } from "./umpsModel";
import { construirBandeja } from "../control/bandejaModel";

const OPCIONES = [
  { decision: "descartar", rotulo: "Descartar los casos de la manzana fuera de uso" },
  { decision: "reservar", rotulo: "Reservarlos para subsanación (no suman a la UMP)" },
  { decision: "complementar", rotulo: "Complementar la manzana en uso" },
];

const UMP7 = {
  ump_id: "150103014000020",
  titular_id_manzana: "150103014000020",
  reemplazo_id_manzana: "150103007000100",
  reemplazos: ["150103007000100"],
  manzana_en_uso: "150103007000100",
  en_uso_tipo: "reemplazo",
  sustitucion_origen: "inferido",
  declarado: null,
  declarado_fuente: "",
  declarado_motivo: "",
  inferido: true,
  discrepancia: false,
  casos_titular: 0,
  casos_reemplazo: 8,
  casos_fuera_de_uso: 0,
  cuentan: 8,
  consulta: {},
  encuestador: { codigo: "P375", nombre: "", origen: "asignado" },
  llegaron: [{ codigo: "P375", nombre: "Diana Palacios", casos: 6 }, { codigo: "P298", nombre: "Ricardo Palacios", casos: 2 }],
  llegaron_texto: "Llegaron: P375 Diana Palacios (6), P298 Ricardo Palacios (2)",
  avisos: [],
};

const UMP143 = {
  ump_id: "150135063000590",
  titular_id_manzana: "150135063000590",
  reemplazo_id_manzana: "150135063000600",
  manzana_en_uso: "150135063000590",
  en_uso_tipo: "titular",
  sustitucion_origen: "sin_declaracion",
  declarado: null,
  discrepancia: false,
  casos_titular: 8,
  casos_reemplazo: 6,
  casos_fuera_de_uso: 6,
  cuentan: 14,
  consulta: { estado: "pendiente", decision: "", motivo: "", at: "", manzana_fuera_de_uso: "150135063000600", casos_fuera_de_uso: 6, opciones: OPCIONES },
  encuestador: { codigo: "P132", nombre: "Aplicadora de Prueba", origen: "asignado" },
  llegaron: [{ codigo: "P132", nombre: "Aplicadora de Prueba", casos: 14 }],
  llegaron_texto: "Llegaron: P132 Aplicadora de Prueba (14)",
  avisos: [{ level: "warn", code: "W_MONITOREO_CASOS_EN_AMBAS_MANZANAS", message: "La UMP tiene casos en la titular (8) y en su reemplazo (6)." }],
};

const UMP35 = {
  ump_id: "150108035000200",
  titular_id_manzana: "150108035000200",
  reemplazo_id_manzana: "150108040000350",
  manzana_en_uso: "150108035000200",
  en_uso_tipo: "titular",
  sustitucion_origen: "sin_sustitucion",
  declarado: null,
  discrepancia: false,
  consulta: null,
  encuestador: { codigo: "P824", nombre: "Eduardo Loayza", origen: "asignado" },
  llegaron: [{ codigo: "P824", nombre: "Eduardo Loayza", casos: 8 }],
  llegaron_texto: "Llegaron: P824 Eduardo Loayza (8)",
  avisos: [{ level: "warn", code: "W_MONITOREO_REEMPLAZO_OTRO_ENCUESTADOR", message: "El reemplazo está asignado a P900 y la titular a P824." }],
};

const MANZANA_EN_USO = {
  schema: "monitoreo_territorial_manzana_uso_v1",
  resumen: { ump: 3, sustituidas: 1, declaradas: 0, inferidas: 1, sin_declaracion: 1, discrepancias: 0, casos_en_ambas: 1, consultas_pendientes: 1, casos_fuera_de_uso: 6 },
  por_manzana: {},
  avisos: [
    { level: "info", code: "I_MONITOREO_REEMPLAZO_HOJA_DISTINTA", message: "17 reemplazos tienen otro número de hoja." },
    { level: "warn", code: "W_MONITOREO_REEMPLAZO_SIN_TITULAR", message: "1 reemplazo no dice cuál es su titular: no se agrupa." },
  ],
  ump: [UMP7, UMP143, UMP35],
};

const CON_USO = {
  ...CORTE_DE_CUOTAS,
  active_route_phase: "field",
  advance: { ...CORTE_DE_CUOTAS.advance, manzana_en_uso: MANZANA_EN_USO },
} as unknown as MonitoreoTerritorialDashboard;

describe("manzana en uso por UMP (Z24, ADR 0149)", () => {
  it("normaliza con defensa: la consulta vacía es null y un corte sin la clave no trae nada", () => {
    expect(normalizeTerritorialConsultaDeManzana({})).toBeNull();
    expect(normalizeTerritorialManzanaEnUso(undefined)).toBeNull();
    expect(manzanaEnUsoDelCorte(CORTE_DE_CUOTAS)).toBeNull();
    const datos = normalizeTerritorialManzanaEnUso(MANZANA_EN_USO);
    expect(datos?.umps.map((u) => u.origen)).toEqual(["inferido", "sin_declaracion", "sin_sustitucion"]);
    expect(datos?.umps[1].consulta?.opciones.map((o) => o.decision)).toEqual(["descartar", "reservar", "complementar"]);
  });

  it("dice el origen en llano y el encuestador asignado con Llegaron aparte", () => {
    const corte = manzanaEnUsoDelCorte(CON_USO);
    const [u7, u143, u35] = corte?.datos.umps ?? [];
    expect(rotuloDeOrigen(u7)).toBe("Sin declarar: la titular no tiene casos");
    expect(rotuloDeOrigen(u143)).toBe("Sin declarar: sigue la titular");
    expect(rotuloDeOrigen(u35)).toBe("");
    expect(textoDeEncuestador(u7)).toBe("P375, Diana Palacios");
    expect(textoDeLlegaron(u7)).toBe("Llegaron: P375 Diana Palacios (6), P298 Ricardo Palacios (2)");
    expect(textoDeLlegaron(u35)).toBe("");
  });

  it("Faltante, UMP y la ficha atribuyen la UMP al encuestador asignado, no a quien llenó", () => {
    const faltante = construirFaltante(CON_USO);
    expect(faltante.filas.find((fila) => fila.ump === "7")?.aplicador).toBe("P375, Diana Palacios");
    expect(faltante.filas.find((fila) => fila.ump === "35")?.aplicador).toBe("P824, Eduardo Loayza");
    const ficha = construirFichaDeUmp(CON_USO, null, "7");
    expect(ficha).toMatchObject({ tipo: "Reemplazo", origen: "Sin declarar: la titular no tiene casos" });
    expect(ficha?.llegaron).toContain("P298");
  });

  it("las acciones de la fila: sustituir, decidir y deshacer, según lo declarado y la consulta", () => {
    const corte = manzanaEnUsoDelCorte(CON_USO);
    const [u7, u143, u35] = corte?.datos.umps ?? [];
    expect(accionesDeUmp(u7).map((a) => a.rotulo)).toEqual(["Declarar la sustitución"]);
    expect(accionesDeUmp(u143).map((a) => a.clave)).toEqual(["decidir", "sustituir", "mantener"]);
    expect(accionesDeUmp({ ...u35, origen: "sin_titular" })).toEqual([]);
    expect(accionesDeUmp(u35).map((a) => a.rotulo)).toEqual(["Sustituir por el reemplazo"]);
    // Una UMP completa no ofrece pasar al reemplazo; sí lo hace mientras está pendiente.
    expect(accionesDeUmp(u35, { umpCompleta: true }).map((a) => a.rotulo)).toEqual([]);
    expect(accionesDeUmp(u35, { umpCompleta: false }).map((a) => a.rotulo)).toEqual(["Sustituir por el reemplazo"]);
    expect(accionesDeUmp(u7, { umpCompleta: true }).map((a) => a.rotulo)).toEqual(["Declarar la sustitución"]);
    const declarado = { ...u7, declarado: true, declaradoFuente: "monitoreo", origen: "declarado" as const };
    expect(accionesDeUmp(declarado).map((a) => a.rotulo)).toEqual(["Deshacer la sustitución"]);
    expect(rotuloDeOrigen(declarado)).toBe("Declarado por coordinación");
    // Lo que se declaró en el registro de coordinación no se deshace desde Monitoreo.
    expect(accionesDeUmp({ ...declarado, declaradoFuente: "registro" })).toEqual([]);
  });

  it("el pedido exige motivo para sustituir y una opción para decidir", () => {
    expect(pedidoDeAccion("sustituir", "X", "field", { motivo: " ", decision: "" })).toEqual({ falta: "Escribe el motivo de la sustitución." });
    expect(pedidoDeAccion("sustituir", "X", "field", { motivo: "Manzana demolida", decision: "" })).toEqual({
      pedido: { fase: "field", accion: "declarar", ump_id: "X", sustituir: true, motivo: "Manzana demolida" },
    });
    expect(pedidoDeAccion("decidir", "X", undefined, { motivo: "", decision: "" })).toEqual({ falta: "Elige qué hacer con esos casos." });
    expect(pedidoDeAccion("decidir", "X", undefined, { motivo: "", decision: "reservar" })).toEqual({ pedido: { accion: "decidir", ump_id: "X", decision: "reservar" } });
    expect(pedidoDeAccion("deshacer-decision", "X", "pilot", { motivo: "", decision: "" })).toEqual({ pedido: { fase: "pilot", accion: "deshacer", ump_id: "X", que: "decision" } });
    expect(pedidoDeAccion("mantener", "X", "field", { motivo: "", decision: "" })).toEqual({ pedido: { fase: "field", accion: "declarar", ump_id: "X", sustituir: false } });
    expect(leerFocoDeAccion(focoDeAccion("decidir", "150135063000590"))).toEqual({ clave: "decidir", umpId: "150135063000590" });
    expect(leerFocoDeAccion("143")).toBeNull();
  });

  it("el resumen sobre la tabla y el filtro Por decidir", () => {
    const modelo = construirUmps(CON_USO);
    expect(modelo.manzanaEnUso?.lineas).toEqual([
      "1 UMP usa su reemplazo: 1 porque la titular no tiene casos.",
      "1 UMP tiene casos en la titular y en su reemplazo: suman mientras coordinación decide.",
    ]);
    expect(modelo.manzanaEnUso?.avisos).toEqual(["1 reemplazo no dice cuál es su titular: no se agrupa."]);
    expect(modelo.conteos["por-decidir"]).toBe(1);
    expect(filtrarUmps(modelo.filas, "por-decidir").map((fila) => fila.ump)).toEqual(["143"]);
    expect(resumenDeManzanaEnUso({ ...normalizeTerritorialManzanaEnUso(MANZANA_EN_USO)!, resumen: { ump: 3, sustituidas: 0, declaradas: 0, inferidas: 0, provisionales: 0, sinDeclaracion: 0, discrepancias: 0, consultasPendientes: 0, casosFueraDeUso: 0 } })).toEqual([]);
  });

  it("la tabla de UMP del recorrido pinta el origen, Llegaron, el aviso de otro encuestador y las acciones", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/monitoreo?modo=territorial&seccion=avance&pestana=recorrido&panel=tabla"]}>
        <RecorridoPorGpsTab avance={CON_USO} validacion={null} />
      </MemoryRouter>,
    );
    expect(html).toContain("Sin declarar: la titular no tiene casos");
    expect(html).toContain("Llegaron: P375 Diana Palacios (6), P298 Ricardo Palacios (2)");
    expect(html).toContain("Reemplazo con otro encuestador");
    expect(html).toContain("Casos en las dos manzanas: se usa la titular y 6 casos quedan en el reemplazo. Suman a la UMP hasta que se decida.");
    expect(html).toContain("Decidir los casos de la otra manzana");
    expect(html).toContain(">Coordinación</th>");
    expect(html).not.toContain("·");
  });

  it("sin manzana en uso en el corte la tabla no cambia", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/monitoreo?modo=territorial&seccion=avance&pestana=recorrido&panel=tabla"]}>
        <RecorridoPorGpsTab avance={CORTE_DE_CUOTAS} validacion={null} />
      </MemoryRouter>,
    );
    expect(html).not.toContain("Coordinación");
    expect(html).not.toContain("Llegaron");
    expect(html).not.toContain("Por decidir");
  });

  it("la bandeja lista las UMP con casos en las dos manzanas", () => {
    const consultas = {
      ...CORTE_DE_CUOTAS,
      internal_queries: {
        review_cases: [],
        ump_consultas_manzana: [{
          id: "ump:casos_en_ambas_manzanas:150108026000590", ump_id: "150108026000590", ump: "43", district: "CHORRILLOS",
          manzana_en_uso: "150108026000590", en_uso_tipo: "titular", manzana_fuera_de_uso: "150108040000350",
          casos_en_uso: 8, casos_fuera_de_uso: 6, opciones: OPCIONES,
        }],
      },
    } as unknown as MonitoreoTerritorialDashboard;
    const bandeja = construirBandeja(consultas);
    expect(bandeja.consultasDeManzana).toMatchObject([{ umpRotulo: "43", distritoRotulo: "Chorrillos", casosFueraDeUso: 6 }]);
    expect(normalizeTerritorialConsultasDeManzana(undefined)).toEqual([]);
    expect(construirBandeja(CORTE_DE_CUOTAS).consultasDeManzana).toEqual([]);
  });
});
