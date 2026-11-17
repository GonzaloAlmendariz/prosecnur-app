import { describe, expect, it } from "vitest";
import { rotuloDeCiudad } from "../../../hojasRuta/mapa/territorio/ciudades";
import { atrasoPorDistrito, claveCortaDelUmbral, estaAtrasado, textoDelUmbral, umbralDeAtraso } from "./avance/atrasoDeAvance";
import { construirFaltante, porUrgencia, textoSinExcedente } from "./avance/faltanteModel";
import { CORTE_DE_CUOTAS } from "./avance/fixtures/corteDeCuotas";
import { construirUmps, textoDeCuota } from "./avance/umpsModel";
import { cuantasCiudades, type CiudadDelRecorrido } from "./recorrido/ciudadesDelRecorrido";
import { distritosDelCampo, tonoDelDistrito, type DistritoDelCampo } from "./recorrido/modeloRecorrido";
import { nombreDeDistrito } from "./rotulos";

/**
 * Lo que el supervisor lee para decidir en el control territorial (pasada de QA del 17 nov 2026): una ciudad con un
 * solo nombre, el color de alerta en los atrasados, una sola cifra de falta por UMP y el orden por urgencia.
 */

describe("N4: una ciudad, un rótulo", () => {
  it("la provincia del estrato se nombra como la ciudad, con la provincia entre paréntesis donde hace falta", () => {
    expect(rotuloDeCiudad("0218", "SANTA", true)).toBe("Chimbote (Santa)");
    expect(rotuloDeCiudad("0218", "SANTA")).toBe("Chimbote");
    expect(rotuloDeCiudad("2501", "CORONEL PORTILLO", true)).toBe("Pucallpa (Coronel Portillo)");
    expect(rotuloDeCiudad("1508", "HUAURA", true)).toBe("Huacho (Huaura)");
    expect(rotuloDeCiudad("2111", "SAN ROMAN", true)).toBe("Juliaca (San Román)");
    expect(rotuloDeCiudad("2209", "SAN MARTIN", true)).toBe("Tarapoto (San Martín)");
    // Mismo nombre: sin paréntesis, y con tilde.
    expect(rotuloDeCiudad("1001", "HUANUCO", true)).toBe("Huánuco");
    expect(rotuloDeCiudad("0608", "Jaen", true)).toBe("Jaén");
    // Lima y Callao no son una ciudad del índice por provincia: conservan su nombre.
    expect(rotuloDeCiudad("1501", "LIMA", true)).toBe("Lima");
    expect(rotuloDeCiudad("0701", "CALLAO", true)).toBe("Callao");
  });

  it("los distritos del avance llevan sus tildes", () => {
    expect(["CALLERIA", "SAN ANDRES", "SAN SEBASTIAN", "HUANUCO", "JAEN", "SAN ROMAN"].map(nombreDeDistrito))
      .toEqual(["Callería", "San Andrés", "San Sebastián", "Huánuco", "Jaén", "San Román"]);
  });

  it("Recorrido cuenta Lima y Callao como dos ciudades aunque compartan un mapa", () => {
    const distrito = (ubigeo: string): DistritoDelCampo => ({ ubigeo, nombre: ubigeo, completas: 0, subsanadas: 0, pendientes: 1, sinIniciar: 0, sinParte: 0, total: 1 });
    const ciudad = (codigo: string, ubigeos: string[]): CiudadDelRecorrido => ({
      codigo, nombre: codigo, distritos: ubigeos.map(distrito), completas: 0, subsanadas: 0, pendientes: ubigeos.length, sinIniciar: 0, sinParte: 0, total: ubigeos.length,
    });
    expect(cuantasCiudades([ciudad("lima", ["150101", "150132", "070101"]), ciudad("0218", ["021801"]), ciudad("0401", ["040101"])])).toBe(4);
  });
});

describe("N12: el color de alerta va en los atrasados", () => {
  it("atrasado es menos de tres cuartos del avance del estudio, con los porcentajes que se leen", () => {
    // Lima: 498 de 800 (62 %); tres cuartos son 46.5, el umbral es 47 %.
    const lima = umbralDeAtraso(498, 800);
    expect(lima).toEqual({ delEstudio: 62, umbral: 47 });
    expect(estaAtrasado(7, 24, lima)).toBe(true); // Miraflores, 29 %
    expect(estaAtrasado(24, 80, lima)).toBe(true); // Santiago de Surco, 30 %
    expect(estaAtrasado(59, 120, lima)).toBe(false); // Ate, 49 %
    expect(textoDelUmbral(lima!)).toBe("Atrasado: menos de 47 % de avance, tres cuartos del 62 % del estudio");
    // Nacional: 575 de 1,800 (32 %), umbral 24 %. Un distrito que se lee "24 %" no sale atrasado.
    const nacional = umbralDeAtraso(575, 1800);
    expect(nacional?.umbral).toBe(24);
    expect(estaAtrasado(17, 72, nacional)).toBe(false);
    expect(estaAtrasado(10, 48, nacional)).toBe(true);
    expect(estaAtrasado(0, 88, nacional)).toBe(true);
  });

  it("sin avance del estudio o sin meta no hay contra qué comparar", () => {
    expect(umbralDeAtraso(0, 800)).toBeNull();
    expect(umbralDeAtraso(10, null)).toBeNull();
    expect(estaAtrasado(0, 10, null)).toBe(false);
  });

  it("el mapa de Recorrido marca los mismos distritos atrasados que la tabla", () => {
    const corte = {
      advance: {
        district_progress: [
          { ubigeo: "150122", distrito: "MIRAFLORES", validas: 7, meta: 24 },
          { ubigeo: "150140", distrito: "SANTIAGO DE SURCO", validas: 24, meta: 80 },
          { ubigeo: "150103", distrito: "ATE", validas: 59, meta: 120 },
          { ubigeo: "150132", distrito: "SAN JUAN DE LURIGANCHO", validas: 408, meta: 576 },
        ],
      },
    } as unknown as Parameters<typeof atrasoPorDistrito>[0];
    const atraso = atrasoPorDistrito(corte);
    expect(atraso.umbral).toEqual({ delEstudio: 62, umbral: 47 });
    expect([...atraso.atrasados].sort()).toEqual(["150122", "150140"]);
    expect(claveCortaDelUmbral(atraso.umbral!)).toBe("Atrasado (menos de 47 % de avance)");
    expect(tonoDelDistrito({ pendientes: 0 }, true)).toBe("completo");
    expect(tonoDelDistrito({ pendientes: 3 }, true)).toBe("atrasado");
    expect(tonoDelDistrito({ pendientes: 3 }, false)).toBe("en-curso");
  });
});

describe("N7: una sola cifra de falta por UMP", () => {
  it("con casos en las dos manzanas, la lista dice lo que dice la ficha (meta menos lo que cuenta)", () => {
    const cuota = CORTE_DE_CUOTAS.route_quota_progress!;
    const corte = {
      ...CORTE_DE_CUOTAS,
      route_quota_progress: {
        ...cuota,
        ump_groups: cuota.ump_groups!.map((grupo) => (grupo.ump === "143" ? { ...grupo, validas: 11, cuenta_fuera: true } : grupo)),
      },
    } as typeof CORTE_DE_CUOTAS;
    const fila = construirFaltante(corte).filas.find((item) => item.ump === "143")!;
    expect(fila.sumanDeLaOtra).toBeGreaterThan(0);
    expect(fila.faltaDeLaUmp).toBe(Math.max(0, fila.meta - fila.logrado));
    const enLista = construirUmps(corte).filas.find((item) => item.ump === "143")!;
    expect(enLista.cuota).toBe(fila.faltaDeLaUmp > 0 ? `Falta ${fila.faltaDeLaUmp}` : "Manzana por decidir");
  });

  it("sin casos en la otra manzana la cifra es la del motor", () => {
    expect(textoDeCuota({ falta: 4, faltaDeLaUmp: 4, estado: "pendiente" })).toBe("Falta 4");
    expect(textoDeCuota({ falta: 4, faltaDeLaUmp: 1, estado: "pendiente" })).toBe("Falta 1");
    expect(textoDeCuota({ falta: 4, faltaDeLaUmp: 0, estado: "pendiente" })).toBe("Manzana por decidir");
    expect(textoDeCuota({ falta: 0, faltaDeLaUmp: 0, estado: "completa" })).toBe("Completa");
  });
});

describe("N13: orden por urgencia", () => {
  it("más faltante primero; a igual falta, sin iniciar antes que en curso; luego por número", () => {
    const fila = (ump: string, faltaDeLaUmp: number, sinIniciar: boolean, estado: "pendiente" | "completa" = "pendiente") => ({ ump, faltaDeLaUmp, sinIniciar, estado });
    const filas = [fila("4", 4, false), fila("5", 8, false), fila("6", 8, true), fila("1", 0, false, "completa"), fila("7", 4, true)];
    expect([...filas].sort(porUrgencia).map((item) => item.ump)).toEqual(["6", "5", "7", "4", "1"]);
  });

  it("Recorrido lista primero los distritos atrasados (Miraflores con 0 de 3 arriba)", () => {
    const umps = construirUmps(CORTE_DE_CUOTAS).filas;
    const distritos = distritosDelCampo(umps);
    const avance = distritos.map((distrito) => (distrito.completas + distrito.subsanadas) / distrito.total);
    expect(avance).toEqual([...avance].sort((a, b) => a - b));
  });

  it("la falta de excedente se dice una vez", () => {
    expect(textoSinExcedente(52, 52)).toBe("Ninguna de las 52 UMP con celda pendiente tiene excedente compatible cerca.");
    expect(textoSinExcedente(12, 52)).toBe("12 de las 52 UMP con celda pendiente no tienen excedente compatible cerca.");
    expect(textoSinExcedente(1, 52)).toBe("1 de las 52 UMP con celda pendiente no tiene excedente compatible cerca.");
  });
});
