import { describe, expect, it } from "vitest";
import { pesoLegible } from "../../../../components/entregables/generacionModelo";
import { normalizarResumenDelPaquete } from "../modelo/normalizar";
import {
  causaCortaDelFallo,
  causaDelFallo,
  cifrasDelEfecto,
  combinacionesDeFiltros,
  detalleDeEtapa,
  estadoDeEtapa,
  etapaDelMensaje,
  falloPrevisto,
  lineaDelEfecto,
  porcentajeDelArmado,
  siguienteAvance,
  textoDelPeso,
  textoDelArmado,
  textoDelTiempo,
} from "./modeloPublicacion";

const resumen = (extra: Record<string, unknown> = {}) =>
  normalizarResumenDelPaquete({
    paginas: 2, bloques: 11, filtros: { variables: ["M5_district", "E2_sex"], cruzar_dos: false }, estados: 10, tope: 1000,
    pasa_tope: false, archivos_de_datos: 20, archivos_js: 22, peso_estimado_bytes: 196608, segundos_estimados: 4.4,
    efecto: { modo: "aviso", grupos: 9, umbral: 30, suprimir: null, base_pequena: 1, sin_casos: 0 },
    recorridos: { total: 0, recorridos: [] }, omitidos: [],
    ...extra,
  });

describe("etapas del armado según el mensaje del motor", () => {
  it("lee cada tramo y la cuenta del cálculo", () => {
    expect(etapaDelMensaje("Preparando la base")?.etapa).toBe("base");
    expect(etapaDelMensaje("Calculando estados: 3 de 20")).toEqual({ etapa: "cifras", hechos: 3, total: 20 });
    expect(etapaDelMensaje("Verificando la lista de lo que puede viajar")?.etapa).toBe("revision");
    expect(etapaDelMensaje("Revisando datos personales")?.etapa).toBe("revision");
    expect(etapaDelMensaje("Comprimiendo")?.etapa).toBe("comprimir");
    expect(etapaDelMensaje("Trabajando...")).toBeNull();
  });

  it("no retrocede de tramo y un mensaje desconocido conserva el anterior", () => {
    const enCifras = siguienteAvance(null, "Calculando estados: 5 de 10");
    expect(siguienteAvance(enCifras, "Trabajando...")).toBe(enCifras);
    expect(siguienteAvance(enCifras, "Base preparada")).toBe(enCifras);
    expect(siguienteAvance(enCifras, "Comprimiendo").etapa).toBe("comprimir");
  });

  it("porcentaje total por tramos, estado y detalle de cada tramo", () => {
    const a = siguienteAvance(null, "Calculando estados: 10 de 20");
    expect(porcentajeDelArmado(a)).toBe(45);
    expect(porcentajeDelArmado(a, true)).toBe(100);
    expect(estadoDeEtapa("base", a, null)).toBe("hecha");
    expect(estadoDeEtapa("cifras", a, null)).toBe("en_curso");
    expect(estadoDeEtapa("comprimir", a, null)).toBe("pendiente");
    expect(estadoDeEtapa("cifras", a, "fallo")).toBe("fallida");
    expect(estadoDeEtapa("cifras", a, "cancelado")).toBe("cancelada");
    expect(estadoDeEtapa("comprimir", a, "hecho")).toBe("hecha");
    expect(detalleDeEtapa("cifras", a)).toBe("10 de 20 archivos");
    expect(detalleDeEtapa("base", a)).toBeNull();
  });
});

describe("peso y tiempo", () => {
  it("el peso se escribe como en el resultado del kit de entregables, y el tiempo en palabras", () => {
    // QA desde el disco (2026-11-24, defecto 7): el mismo zip decía "378 KB" en el resultado y "377.5 kB" en Publicados.
    expect(textoDelPeso(386562)).toBe("378 KB");
    expect(textoDelPeso(386562)).toBe(pesoLegible(386562));
    expect(textoDelPeso(426598)).toBe(pesoLegible(426598));
    expect(textoDelPeso(3 * 1024 * 1024)).toBe("3.0 MB");
    expect(textoDelPeso(0)).toBe("0 KB");
    expect(textoDelTiempo(4.4)).toBe("Menos de un minuto");
    expect(textoDelTiempo(130)).toBe("Unos 2 minutos");
    expect(textoDelArmado(4.4)).toBe("Se arma en 1 min o menos");
    expect(textoDelArmado(130)).toBe("Se arma en unos 2 min");
  });
});

describe("efecto en el estudio", () => {
  it("con la regla de partida: combinaciones, base pequeña y sin casos", () => {
    const r = resumen();
    expect(cifrasDelEfecto(r.efecto!).map((c) => [c.id, c.valor, c.tono])).toEqual([["grupos", 9, null], ["base_pequena", 1, "aviso"], ["sin_casos", 0, null]]);
    expect(lineaDelEfecto(r.efecto)).toBe("1 de 9 combinaciones de filtros tiene base pequeña (menos de 30 casos) y lleva la nota. Ninguna cifra se oculta.");
    expect(lineaDelEfecto({ ...r.efecto!, base_pequena: 0 })).toBe("Las 9 combinaciones de filtros tienen 30 casos o más.");
    expect(lineaDelEfecto(null)).toBe("El tablero no declara filtros: cada cifra es del estudio completo.");
  });

  it("con la regla estricta: las tres categorías del mínimo", () => {
    const e = { modo: "estricta" as const, grupos: 1311, umbral: 30, suprimir: 5, base_pequena: null, sin_casos: null, completas: 838, base_insuficiente: 181, sin_publicar: 292 };
    expect(cifrasDelEfecto(e).map((c) => c.valor)).toEqual([1311, 838, 181, 292]);
    expect(lineaDelEfecto(e)).toBe("292 de 1,311 combinaciones de filtros no muestran cifras por tener menos de 5 casos.");
  });
});

describe("fallos en llano", () => {
  it("el tope dice cuántas combinaciones serían y qué hacer", () => {
    const r = resumen({ estados: 1240, pasa_tope: true, filtros: { variables: ["a", "b"], cruzar_dos: true } });
    expect(falloPrevisto(r)).toBe("E_TABLERO_PAQUETE_TOPE");
    expect(causaDelFallo("E_TABLERO_PAQUETE_TOPE", "x", r).causa).toBe(
      "El tablero tendría 1,239 combinaciones de filtros y el máximo es 999. Quita la combinación de dos filtros o declara menos filtros en Datos.",
    );
  });

  it("un recorrido con láminas rotas pide la lista y un código sin traducción deja la causa del motor", () => {
    const r = resumen({ recorridos: { total: 2, recorridos: [] } });
    expect(falloPrevisto(r)).toBe("E_TABLERO_RECORRIDO");
    expect(causaDelFallo("E_TABLERO_RECORRIDO", "x", r).conRecorridos).toBe(true);
    // Los pasos de un recorrido se nombran escenas (QA desde el disco, defecto 6).
    expect(causaCortaDelFallo("E_TABLERO_RECORRIDO", r)).toBe("Un recorrido tiene escenas por corregir");
    expect(causaDelFallo("E_TABLERO_RECORRIDO", "x", r).causa).toBe(
      "Un recorrido tiene escenas que apuntan a algo que ya no está en el tablero o en la base. Corrígelas en Recorridos y vuelve a publicar.",
    );
    expect(causaDelFallo("E_OTRO", "La base no está lista.", null).causa).toBe("La base no está lista.");
    expect(falloPrevisto(resumen())).toBeNull();
    expect(falloPrevisto(resumen({ paginas: 0 }))).toBe("E_TABLERO_PAQUETE_VACIO");
  });

  it("un tablero con páginas y sin bloques tampoco se publica, y la causa dice qué falta", () => {
    const sinBloques = resumen({ paginas: 1, bloques: 0, estados: 1, efecto: null });
    expect(falloPrevisto(sinBloques)).toBe("E_TABLERO_PAQUETE_VACIO");
    expect(causaDelFallo("E_TABLERO_PAQUETE_VACIO", "", sinBloques).causa).toBe("El tablero no tiene bloques: no hay nada que publicar. Añade al menos un bloque en el Dashboard.");
    expect(causaDelFallo("E_TABLERO_PAQUETE_VACIO", "", resumen({ paginas: 0, bloques: 0 })).causa).toBe("El tablero no tiene páginas: no hay nada que publicar. Arma al menos una página en el Dashboard.");
  });
});

describe("combinaciones de filtros: una sola definición", () => {
  it("cuenta las combinaciones con al menos un filtro, la misma cifra del efecto en el estudio", () => {
    // El motor cuenta además la vista sin filtro en `estados` (10); la pantalla dice 9 en todas partes.
    const r = resumen();
    expect(combinacionesDeFiltros(r)).toBe(9);
    expect(combinacionesDeFiltros(r)).toBe(cifrasDelEfecto(r.efecto!)[0].valor);
  });

  it("sin el efecto, descuenta la vista sin filtro; sin filtros o sin nada, cero", () => {
    expect(combinacionesDeFiltros(resumen({ efecto: null, estados: 10 }))).toBe(9);
    expect(combinacionesDeFiltros(resumen({ efecto: null, estados: 1 }))).toBe(0);
    expect(combinacionesDeFiltros(resumen({ efecto: null, estados: 0 }))).toBe(0);
  });
});
