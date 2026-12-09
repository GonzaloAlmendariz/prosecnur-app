import { describe, expect, it } from "vitest";
import { avisoDeSinTerminar, bloquesSinTerminar, conBloquesSinCalcular, loQueFalta, tituloBreve } from "./bloquesSinTerminar";
import type { Bloque, Consulta, ObjetoLibre, Tablero, TipoBloque } from "./tipos";

const consulta = (c: Partial<Consulta>): Consulta =>
  ({ medida: "frecuencia", variables: [], items: [], cruce: null, cortes: true, comparar_total: false, ...c }) as Consulta;

const bloque = (tipo: TipoBloque, c: Partial<Consulta> | null, aspecto: ObjetoLibre = {}, id = "b1"): Bloque => ({
  id,
  tipo,
  posicion: { col: 0, fila: 0, ancho: 4, alto: 4 },
  consulta: c ? consulta(c) : null,
  aspecto,
  interaccion: {},
  animacion: {},
});

describe("lo que le falta a un bloque", () => {
  it("un bloque de datos sin pregunta, una fila sin cifras y un texto, una imagen o un filtro vacíos", () => {
    expect(loQueFalta(bloque("barras", null))).toBe("Sin pregunta");
    expect(loQueFalta(bloque("barras", { variables: [] }))).toBe("Sin pregunta");
    expect(loQueFalta(bloque("fila_cifras", { items: [] }))).toBe("Sin cifras");
    expect(loQueFalta(bloque("texto", null))).toBe("Sin texto");
    expect(loQueFalta(bloque("imagen", null))).toBe("Sin imagen");
    expect(loQueFalta(bloque("corte", null))).toBe("Sin filtro");
  });

  it("un cruce sin segmento, unas líneas sin eje y un mapa de resultado sin la opción que lo colorea", () => {
    expect(loQueFalta(bloque("cruce", { medida: "cruce", variables: ["P1"] }))).toBe("Sin segmento");
    expect(loQueFalta(bloque("lineas", { medida: "cruce", variables: ["P1", "P2"] }))).toBe("Sin eje");
    expect(loQueFalta(bloque("mapa_resultado", { medida: "cruce", variables: ["P1"] }))).toBe("Sin cifra elegida");
    // Radar, Líneas y Mapa de calor parten de una cifra sin elegir (`cifraDePartida`): no les falta.
    expect(loQueFalta(bloque("radar", { variables: ["P1", "P2", "P3"] }))).toBeNull();
    expect(loQueFalta(bloque("mapa_calor", { medida: "cruce", variables: ["P1", "P2"], cruce: "SEXO" }))).toBeNull();
  });

  it("completo no falta nada: con pregunta, con segmento, con opción o promedio, y un conteo sin pregunta", () => {
    expect(loQueFalta(bloque("barras", { variables: ["P1"] }))).toBeNull();
    expect(loQueFalta(bloque("cifra", { medida: "conteo" }))).toBeNull();
    expect(loQueFalta(bloque("mapa_cobertura", { medida: "conteo" }))).toBeNull();
    expect(loQueFalta(bloque("cruce", { medida: "cruce", variables: ["P1"], cruce: "SEXO" }))).toBeNull();
    expect(loQueFalta(bloque("mapa_resultado", { medida: "cruce", variables: ["P1"] }, { codigo: "1" }))).toBeNull();
    expect(loQueFalta(bloque("radar", { medida: "promedio", variables: ["P1", "P2", "P3"] }))).toBeNull();
    expect(loQueFalta(bloque("texto", null, { texto: "Nota" }))).toBeNull();
    expect(loQueFalta(bloque("ficha_tecnica", null))).toBeNull();
  });

  it("los gráficos de resumen completos no faltan: la línea por nivel elige sus series y la brecha su indicador (QA de cierre, defecto 4)", () => {
    // "Comprar en su negocio": una línea por nivel con sus series y sin `aspecto.codigo` se dibuja entera.
    expect(loQueFalta(bloque("lineas", { medida: "cruce", variables: ["P1"], cruce: "EDU", lineas_nivel: { series: ["1", "2"] } }))).toBeNull();
    // Sin series el motor toma la primera agrupación: tampoco le falta nada.
    expect(loQueFalta(bloque("lineas", { medida: "cruce", variables: ["P1"], cruce: "EDU", lineas_nivel: { series: [] } }))).toBeNull();
    // Sin la pregunta de niveles sí le falta el eje.
    expect(loQueFalta(bloque("lineas", { medida: "cruce", variables: ["P1"], lineas_nivel: { series: [] } }))).toBe("Sin eje");
    // La brecha compara la primera agrupación del motor si no se elige indicador.
    expect(loQueFalta(bloque("mapa_calor", { medida: "cruce", variables: ["P1", "P2"], cruce: "SEXO", brecha: true }))).toBeNull();
    expect(loQueFalta(bloque("mapa_calor", { medida: "cruce", variables: ["P1", "P2"], brecha: true }))).toBe("Sin segmento");
    // Panorama, fortalezas, filtro y subpregunta y cobertura, completos.
    expect(loQueFalta(bloque("escala", { variables: ["P1", "P2"], panorama: { referencia: 60 } }))).toBeNull();
    expect(loQueFalta(bloque("escala", { variables: ["P1", "P2"], extremos: { n: 3 } }))).toBeNull();
    expect(loQueFalta(bloque("barras", { variables: ["P1"], salto: { subpregunta: "P2", habilita: ["1"] } }))).toBeNull();
    expect(loQueFalta(bloque("barras", { medida: "conteo", cobertura: true }))).toBeNull();
    // Un panorama de varios públicos lleva sus preguntas en cada base, no en `variables`.
    expect(
      loQueFalta(bloque("escala", { variables: [], panorama: { referencia: 60 }, comparar_bases: [{ base_datos: "a", variable: "P1", variables: ["P1", "P2"] }, { base_datos: "b", variable: "Q1", variables: ["Q1", "Q2"] }] })),
    ).toBeNull();
    // Unas líneas de siempre ya no piden su cifra: parten de la suma favorable o de la primera opción (`cifraDePartida`).
    expect(loQueFalta(bloque("lineas", { medida: "cruce", variables: ["P1"], cruce: "EDU" }))).toBeNull();
    // Una dispersión sí la sigue pidiendo.
    expect(loQueFalta(bloque("dispersion", { medida: "cruce", variables: ["P1", "P2"], cruce: "EDU" }))).toBe("Sin cifra elegida");
  });
});

describe("aviso de bloques sin terminar", () => {
  const tablero = {
    paginas: [
      { id: "p1", nombre: "Panorama", bloques: [bloque("barras", { variables: ["P1"] }, {}, "a")] },
      {
        id: "p2",
        nombre: "Territorio",
        bloques: [
          bloque("mapa_resultado", { medida: "cruce", variables: ["P9"] }, { titulo: "Las personas refugiadas suelen huir de su país debido a violencia, conflictos o persecución." }, "m"),
          bloque("texto", null, {}, "t"),
        ],
      },
    ],
  } as unknown as Tablero;
  const titulo = (b: Bloque) => (typeof b.aspecto.titulo === "string" ? b.aspecto.titulo : "Texto");

  it("lista cada bloque por su título y su página, en el orden de las páginas", () => {
    const lista = bloquesSinTerminar(tablero, titulo);
    expect(lista.map((b) => [b.id, b.pagina, b.falta])).toEqual([
      ["m", "Territorio", "Sin cifra elegida"],
      ["t", "Territorio", "Sin texto"],
    ]);
    expect(avisoDeSinTerminar(lista.slice(0, 1))).toEqual({
      titulo: "1 bloque sin terminar",
      detalle: "Las personas refugiadas suelen huir de su…, página Territorio",
    });
    expect(avisoDeSinTerminar(lista)?.titulo).toBe("2 bloques sin terminar");
  });

  it("sin bloques por completar no hay aviso", () => {
    expect(avisoDeSinTerminar([])).toBeNull();
    expect(bloquesSinTerminar({ paginas: [tablero.paginas[0]] } as unknown as Tablero, titulo)).toEqual([]);
  });

  it("con más de cuatro nombra cuatro y cuenta el resto", () => {
    const seis = Array.from({ length: 6 }, (_, i) => ({ id: String(i), titulo: `Bloque ${i + 1}`, pagina: "Uno", paginaId: "p1", falta: "Sin pregunta" }));
    expect(avisoDeSinTerminar(seis)?.detalle).toBe("Bloque 1, página Uno; Bloque 2, página Uno; Bloque 3, página Uno; Bloque 4, página Uno y 2 más");
  });

  it("el título se acorta entre palabras", () => {
    expect(tituloBreve("Sexo")).toBe("Sexo");
    expect(tituloBreve("La mayoría de las personas refugiadas pueden integrarse exitosamente", 30)).toBe("La mayoría de las personas…");
  });
});

describe("bloques que el motor no calcula", () => {
  it("se suman a la lista con su título y su página, sin repetir los que ya faltan", () => {
    const t = { paginas: [{ id: "p1", nombre: "Resumen", bloques: [bloque("fila_cifras", { items: [] }, {}, "b1"), bloque("barras", { variables: ["P1"] }, {}, "b2")] }] } as unknown as Tablero;
    const titulo = (b: Bloque) => `Bloque ${b.id}`;
    const base = bloquesSinTerminar(t, titulo);
    expect(base.map((b) => b.id)).toEqual(["b1"]);
    const con = conBloquesSinCalcular(base, t, { b1: {}, b2: {}, b9: {} }, titulo);
    expect(con.map((b) => [b.id, b.falta])).toEqual([["b1", "Sin cifras"], ["b2", "No se calcula"]]);
    expect(avisoDeSinTerminar(con)?.titulo).toBe("2 bloques sin terminar");
  });
});
