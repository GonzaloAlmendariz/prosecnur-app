import { describe, expect, it } from "vitest";

import {
  normalizarDocumentoDeIndicadores,
  normalizarResumenDeIndicador,
  type ResumenDeIndicador,
} from "../../../../api/indicadores";
import {
  TIPOS_DE_ANALISIS,
  analisisNuevo,
  brechas,
  claveDePedido,
  cuadrantes,
  diferencias,
  distribucionPorGrupo,
  mediana,
  pedidosDe,
  resumenDeBrechas,
  resumenDeCuadrantes,
  resumenDeDistribucion,
  normalizarAnalisis,
  analisisDelDocumento,
  valorPublicado,
  type AnalisisBrechas,
  type AnalisisCuadrantes,
  type AnalisisDiferencias,
  type AnalisisDistribucion,
  type BuscarCifra,
  type PedidoDeCifra,
} from "./modeloDeAnalisis";

const doc = normalizarDocumentoDeIndicadores({
  revision: 1,
  documento: {
    indicadores: [
      { id: "tec", nombre: "Competencias técnicas", tipo: "puntaje", columna: "ind_tec", decimales: 1, lectura: { tipo: "meta", meta: 70, linea_base: 60 } },
      { id: "fin", nombre: "Gestión financiera", tipo: "puntaje", columna: "ind_fin", decimales: 1 },
      { id: "mision", nombre: "Conoce la misión", tipo: "porcentaje", columna: "ind_mision", unidad: "%" },
      { id: "nivel", nombre: "Nivel", tipo: "clasificacion", columna: "satisf", niveles: [{ codigo: "1" }] },
    ],
  },
});
const porId = new Map(doc.indicadores.map((i) => [i.id, i]));
const grupos = [{ codigo: "1", etiqueta: "Mujer" }, { codigo: "2", etiqueta: "Hombre" }];

/** Una respuesta del motor: total y, si van, grupos; los estados se respetan tal cual. */
function resumen(total: Record<string, unknown>, porGrupo: Record<string, Record<string, unknown>> = {}): ResumenDeIndicador {
  const celda = (columna: string, c: Record<string, unknown>) => ({ columna, etiqueta: columna, estado: "ok", n: 40, excluidos: {}, ...c });
  return normalizarResumenDeIndicador({
    total: celda("total", total),
    grupos: Object.entries(porGrupo).map(([k, c]) => celda(k, c)),
  });
}

function motor(respuestas: Record<string, ResumenDeIndicador>): BuscarCifra {
  return (p: PedidoDeCifra) => respuestas[`${typeof p.indicador === "string" ? p.indicador : `${String(p.indicador.id)}:${String(p.indicador.resumen)}`}|${p.cruce ?? ""}`] ?? null;
}

describe("galería de análisis", () => {
  it("los que piden correlaciones se ven con su causa y no se crean", () => {
    const sinMotor = TIPOS_DE_ANALISIS.filter((t) => t.falta !== null).map((t) => t.tipo);
    expect(sinMotor).toEqual(["resultado", "relaciones"]);
  });

  it("un análisis nuevo nace vacío: el analista elige indicadores y grupos", () => {
    const a = analisisNuevo("brechas", [], "sexo");
    expect(a).toMatchObject({ id: "analisis_1", nombre: "Brechas nuevas", indicadores: [], grupoA: null, grupoB: null, corte: "sexo" });
    expect(analisisNuevo("brechas", [a], null).nombre).toBe("Brechas nuevas 2");
  });
});

describe("qué se pide al motor", () => {
  it("pide cada cifra una vez, con cruce solo cuando va por grupo", () => {
    const a: AnalisisCuadrantes = { ...(analisisNuevo("cuadrantes", [], "sexo") as AnalisisCuadrantes), indicadores: ["tec", "fin"], ejeX: "valor", ejeY: "diferencia_grupos" };
    expect(pedidosDe(a, porId).map((p) => [p.indicador, p.cruce])).toEqual([["tec", null], ["tec", "sexo"], ["fin", null], ["fin", "sexo"]]);
    const d: AnalisisDistribucion = { ...(analisisNuevo("distribucion", [], "sexo") as AnalisisDistribucion), indicador: "tec" };
    const pd = pedidosDe(d, porId);
    expect(pd.map((p) => [typeof p.indicador === "string" ? p.indicador : p.indicador.resumen, p.cruce, p.distribucion])).toEqual([["promedio", "sexo", true], ["mediana", "sexo", false]]);
    expect(new Set(pd.map(claveDePedido)).size).toBe(2);
    // Un porcentaje no tiene distribución: no se pide nada.
    expect(pedidosDe({ ...d, indicador: "mision" }, porId)).toEqual([]);
  });
});

describe("cifras de los análisis", () => {
  it("la mediana es la de las cifras publicadas", () => {
    expect(mediana([3, 1, 2])).toBe(2);
    expect(mediana([4, 1, 2, 3])).toBe(2.5);
    expect(mediana([])).toBeNull();
  });

  it("cuadrantes: un punto sin cifra publicada queda fuera con su nombre, nunca en cero", () => {
    const a: AnalisisCuadrantes = { ...(analisisNuevo("cuadrantes", [], null) as AnalisisCuadrantes), indicadores: ["tec", "fin", "mision"], ejeX: "valor", ejeY: "dispersion" };
    const r = cuadrantes(a, porId, grupos, motor({
      "tec|": resumen({ valor: 70, desviacion: 15 }),
      "fin|": resumen({ valor: 60, desviacion: 25 }),
      "mision|": resumen({ estado: "insuf", n: 12, valor: null }),
    }));
    expect(r.puntos.map((p) => [p.nombre, p.x, p.y, p.cuadrante])).toEqual([["Competencias técnicas", 70, 15, 3], ["Gestión financiera", 60, 25, 0]]);
    expect(r.fuera).toEqual(["Conoce la misión"]);
    expect([r.corteX, r.corteY]).toEqual([65, 20]);
    expect(r.nombres[1]).toBe("Mayor valor, mayor dispersión");
    expect(resumenDeCuadrantes(r)).toEqual(["Menor valor, mayor dispersión: Gestión financiera.", "Mayor valor, menor dispersión: Competencias técnicas."]);
    // El nombre que pone el analista reemplaza al de por defecto.
    expect(cuadrantes({ ...a, nombres: ["", "", "", "Fortaleza"] }, porId, grupos, motor({ "tec|": resumen({ valor: 70, desviacion: 15 }) })).nombres[3]).toBe("Fortaleza");
  });

  it("cuadrantes por grupos: cada grupo es un punto con las cifras de los dos indicadores", () => {
    const a: AnalisisCuadrantes = { ...(analisisNuevo("cuadrantes", [], "sexo") as AnalisisCuadrantes), puntos: "grupos", indicadorX: "tec", indicadorY: "fin", corteX: { modo: "fijo", valor: "65" }, corteY: { modo: "fijo", valor: "60" } };
    const r = cuadrantes(a, porId, grupos, motor({
      "tec|sexo": resumen({ valor: 68 }, { 1: { valor: 72 }, 2: { valor: 64 } }),
      "fin|sexo": resumen({ valor: 60 }, { 1: { valor: 58 }, 2: { estado: "insuf", valor: null } }),
    }));
    expect(r.puntos.map((p) => [p.nombre, p.cuadrante])).toEqual([["Mujer", 3]]);
    expect(r.fuera).toEqual(["Hombre"]);
    expect([r.corteX, r.corteY]).toEqual([65, 60]);
  });

  it("brechas entre dos grupos: resta y orden por la diferencia; sin cifra, al final y sin diferencia", () => {
    const a: AnalisisBrechas = { ...(analisisNuevo("brechas", [], "sexo") as AnalisisBrechas), indicadores: ["tec", "fin", "mision"], grupoA: "1", grupoB: "2", umbral: "5" };
    const r = brechas(a, porId, grupos, motor({
      "tec|sexo": resumen({ valor: 68 }, { 1: { valor: 60 }, 2: { valor: 70 } }),
      "fin|sexo": resumen({ valor: 60 }, { 1: { valor: 59 }, 2: { valor: 61 } }),
      "mision|sexo": resumen({ valor: 50 }, { 1: { estado: "insuf", valor: null }, 2: { valor: 55 } }),
    }));
    expect(r.filas.map((f) => [f.ind.id, f.diferencia, f.alta])).toEqual([["tec", 10, true], ["fin", 2, false], ["mision", null, false]]);
    expect([r.rotuloA, r.rotuloB]).toEqual(["Mujer", "Hombre"]);
    expect(resumenDeBrechas(r, a.umbral)).toEqual([
      "La mayor diferencia está en competencias técnicas: +10.0 (hombre menos mujer).",
      "1 de 2 indicadores llegan al umbral de 5.0.",
    ]);
  });

  it("brechas contra la meta: solo los indicadores con meta; los demás se nombran aparte", () => {
    const a: AnalisisBrechas = { ...(analisisNuevo("brechas", [], null) as AnalisisBrechas), contra: "meta", indicadores: ["tec", "fin"] };
    const r = brechas(a, porId, grupos, motor({ "tec|": resumen({ valor: 66 }) }));
    expect(r.filas.map((f) => [f.ind.id, f.a, f.b, f.diferencia])).toEqual([["tec", 70, 66, -4]]);
    expect(r.sinReferencia).toEqual(["Gestión financiera"]);
  });

  it("diferencias: cada grupo menos el total; una celda sin cifra no tiene diferencia", () => {
    const a: AnalisisDiferencias = { ...(analisisNuevo("diferencias", [], "sexo") as AnalisisDiferencias), indicadores: ["tec"] };
    const [f] = diferencias(a, porId, grupos, motor({ "tec|sexo": resumen({ valor: 68 }, { 1: { valor: 72 }, 2: { estado: "sin", n: null, valor: null } }) }));
    expect(f.celdas.map((c) => c.diferencia)).toEqual([4, null]);
    expect(f.mayor).toBe(4);
  });

  it("distribución por grupo: media y desviación del promedio, mediana de su pedido; una base insuficiente no publica cifras", () => {
    const a: AnalisisDistribucion = { ...(analisisNuevo("distribucion", [], "sexo") as AnalisisDistribucion), indicador: "tec" };
    const { filas } = distribucionPorGrupo(a, porId, grupos, motor({
      "tec:promedio|sexo": resumen({ valor: 68, desviacion: 12 }, { 1: { valor: 70, desviacion: 10 }, 2: { estado: "insuf", n: 9, valor: null } }),
      "tec:mediana|sexo": resumen({ valor: 69 }, { 1: { valor: 71 }, 2: { estado: "insuf", n: 9, valor: null } }),
    }));
    expect(filas.map((f) => [f.nombre, f.n, f.media, f.mediana, f.desviacion, f.estado])).toEqual([
      ["Total", 40, 68, 69, 12, "ok"],
      ["Mujer", 40, 70, 71, 10, "ok"],
      ["Hombre", 9, null, null, null, "insuf"],
    ]);
  });
});

describe("valorPublicado", () => {
  it("una celda con base insuficiente o sin cifra no entrega su valor, aunque lo traiga", () => {
    expect(valorPublicado({ estado: "insuf", valor: 61.2, n: 12 } as never)).toBeNull();
    expect(valorPublicado({ estado: "sin", valor: 0, n: null } as never)).toBeNull();
    expect(valorPublicado({ estado: "ok", valor: 61.2, n: 40 } as never)).toBe(61.2);
  });
});

describe("cuartiles en Distribución", () => {
  it("toma P25, P75, mínimo y máximo de la celda publicada; con base insuficiente no muestra ninguno aunque vengan", () => {
    const a: AnalisisDistribucion = { ...(analisisNuevo("distribucion", [], "sexo") as AnalisisDistribucion), indicador: "tec" };
    const { filas } = distribucionPorGrupo(a, porId, grupos, motor({
      "tec:promedio|sexo": resumen(
        { valor: 68, desviacion: 12, p25: 55, p75: 80, minimo: 10, maximo: 100 },
        { 1: { valor: 70, p25: 60, p75: 82, minimo: 20, maximo: 100 }, 2: { estado: "insuf", n: 9, valor: null, p25: 40, p75: 70, minimo: 0, maximo: 90 } },
      ),
      "tec:mediana|sexo": resumen({ valor: 69 }, { 1: { valor: 71 }, 2: { estado: "insuf", n: 9, valor: null } }),
    }));
    expect(filas.map((f) => [f.nombre, f.p25, f.p75, f.minimo, f.maximo])).toEqual([
      ["Total", 55, 80, 10, 100],
      ["Mujer", 60, 82, 20, 100],
      ["Hombre", null, null, null, null],
    ]);
    expect(resumenDeDistribucion(porId.get("tec")!, filas)[0]).toBe("La mitad central de los casos está entre 55.0 y 80.0.");
  });
});

describe("análisis guardados en el documento", () => {
  it("vuelven con su configuración; un campo con otra forma toma el valor de un análisis nuevo", () => {
    const a = normalizarAnalisis({
      id: "analisis_3", nombre: " Brechas por sexo ", tipo: "brechas", contra: "meta", corte: "sexo",
      grupoA: "1", grupoB: null, indicadores: ["tec", 7, "fin"], umbral: "5", extra: true,
    });
    expect(a).toEqual({ id: "analisis_3", nombre: "Brechas por sexo", tipo: "brechas", contra: "meta", corte: "sexo", grupoA: "1", grupoB: null, indicadores: ["tec", "fin"], umbral: "5" });
    expect(normalizarAnalisis({ id: "x", nombre: "X", tipo: "brechas", contra: "otro" })).toMatchObject({ contra: "grupos" });
  });

  it("sin id, sin nombre o de un tipo que la pantalla no calcula no se muestra", () => {
    expect(normalizarAnalisis({ nombre: "X", tipo: "brechas" })).toBeNull();
    expect(normalizarAnalisis({ id: "x", nombre: " ", tipo: "brechas" })).toBeNull();
    expect(analisisDelDocumento([{ id: "r", nombre: "Relación", tipo: "relaciones" }, { id: "d", nombre: "Dist", tipo: "distribucion", indicador: "tec" }]))
      .toEqual([{ id: "d", nombre: "Dist", tipo: "distribucion", indicador: "tec", corte: null }]);
  });
});
