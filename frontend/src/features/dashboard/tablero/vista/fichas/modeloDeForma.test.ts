/**
 * "Ver como" y los grupos de un gráfico comparado (diseño de comparar gráficos, 3.2 y 3.4; prototipo `formas.js`,
 * `verComo` y `gruposElegidos`, y `navegador.js`, `abrirVer` y `abrirGrupos`). Los casos son los del prototipo:
 * `casos-del-prototipo.md` de la tanda 7.
 */
import { describe, expect, it } from "vitest";
import { LUGARES, type ContextoDeForma } from "../../escenas/formaComparada";
import {
  alternarGrupo,
  avisosDeLoGuardado,
  CAUSA_AL_MENOS_DOS,
  CAUSA_HASTA_DOCE,
  CAUSA_SIN_CASOS,
  eleccionConForma,
  eleccionConGrupos,
  eleccionDeLaEntrada,
  entradaConEleccion,
  formaLlena,
  formaParaGuardar,
  formasDeLaLista,
  gruposDeLaLista,
  gruposDePartida,
  gruposLlenos,
  hayFichaDeForma,
  seDibuja,
  textoDeLaForma,
  textoDeLosGrupos,
  type GrupoOfrecido,
  type OfertaDeForma,
} from "./modeloDeForma";

const ctx = (c: Partial<ContextoDeForma> & Pick<ContextoDeForma, "tipo" | "g" | "k">): ContextoDeForma => ({ w: LUGARES.foco.w, h: LUGARES.foco.h, letras: [5, 6], palabra: 6, ...c });
const oferta = (contexto: ContextoDeForma, dibujada: OfertaDeForma["dibujada"], extra: Partial<OfertaDeForma> = {}): OfertaDeForma => ({ clave: "u~b1", variable: "SEXO", contexto, dibujada, porPartes: false, grupos: [], vistos: [], ...extra });

/** Los 16 barrios del prototipo (`datos-comparar.js`): las bases de los 12 primeros son las de la captura `05-grupos`; las de los 4 últimos, menores, del arnés. */
const BARRIOS: GrupoOfrecido[] = [
  ["Alameda", 150], ["Balcones", 110], ["Campo Alto", 101], ["Dos Puentes", 130], ["El Carmen", 93], ["Fátima", 111], ["Girasoles", 85], ["Higuera", 74],
  ["Industrial", 77], ["Juncal", 67], ["La Loma", 77], ["Mirasol", 68], ["Nogales", 41], ["Olivos", 33], ["Pinar", 58], ["Quinta", 52],
].map(([etiqueta, base], i) => ({ codigo: String(i + 1), etiqueta: String(etiqueta), base: Number(base) })); // prettier-ignore

describe("Ver como: la lista de formas", () => {
  it("barras por 2 grupos: pegadas (automática), puntos, apiladas, mapa de calor y tabla; ninguna apagada", () => {
    const l = formasDeLaLista(oferta(ctx({ tipo: "barras", g: 2, k: 5 }), "pegadas"));
    expect(l.map((x) => x.nombre)).toEqual(["Barras pegadas", "Puntos", "Barras apiladas", "Mapa de calor", "Tabla"]);
    expect(l.filter((x) => x.automatica).map((x) => x.forma)).toEqual(["pegadas"]);
    expect(l.filter((x) => x.marcada).map((x) => x.forma)).toEqual(["pegadas"]);
    expect(l.every((x) => x.causa === null)).toBe(true);
  });

  it("dona por 8 grupos (captura 05-ver-dona-8): donas, pegadas y puntos apagadas con su causa; apiladas automática", () => {
    const l = formasDeLaLista(oferta(ctx({ tipo: "dona", g: 8, k: 3, letras: [24, 30, 28, 30, 30, 22, 30, 7] }), "apiladas"));
    const causa = Object.fromEntries(l.map((x) => [x.forma, x.causa]));
    expect(causa.donas).toBe("Hasta 3 grupos.");
    expect(causa.pegadas).toBe("Hasta 4 grupos.");
    expect(causa.puntos).toBe("Hasta 5 grupos.");
    expect(causa.apiladas).toBeNull();
    expect(l.find((x) => x.automatica)?.forma).toBe("apiladas");
  });

  it("una múltiple: apiladas apagadas porque no suman 100 %", () => {
    const l = formasDeLaLista(oferta(ctx({ tipo: "multiple", g: 2, k: 9, multiple: true }), "puntos"));
    expect(l.find((x) => x.forma === "apiladas")?.causa).toBe("Cada persona pudo marcar varias respuestas: no suman 100 %.");
    expect(l.some((x) => x.forma === "donas")).toBe(false);
  });

  it("solo ofrece lo que la app dibuja: un mapa por partes no ofrece la tabla; una fila de cifras no tiene ficha", () => {
    const mapa = oferta(ctx({ tipo: "mapa", g: 2, k: 6 }), "paneles", { porPartes: true });
    expect(formasDeLaLista(mapa).map((x) => x.forma)).not.toContain("tabla");
    expect(seDibuja("tabla", "mapa", true)).toBe(false);
    expect(seDibuja("tabla", "barras", false)).toBe(true);
    expect(hayFichaDeForma(oferta(ctx({ tipo: "fila", g: 2, k: 3, items: 3 }), "tabla", { porPartes: true }))).toBe(false);
    expect(hayFichaDeForma(mapa)).toBe(true);
  });

  it("la ficha dice la forma que se ve y va llena si no es la automática", () => {
    const c = ctx({ tipo: "barras", g: 2, k: 5 });
    expect(textoDeLaForma(oferta(c, "pegadas"))).toBe("Barras pegadas");
    expect(formaLlena(oferta(c, "pegadas"))).toBe(false);
    expect(formaLlena(oferta(c, "puntos"))).toBe(true);
    expect(textoDeLaForma(oferta(c, "calorGirado"))).toBe("Mapa de calor");
  });
});

describe("Ver como: los grupos", () => {
  it("de partida, los 12 de mayor base en el orden del cuestionario; nunca por su cifra", () => {
    const partida = gruposDePartida(BARRIOS);
    expect(partida).toHaveLength(12);
    expect(partida).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]);
  });

  it("dice '12 de 16 grupos' y va llena; con todos, '2 grupos'", () => {
    const o = { grupos: BARRIOS, vistos: gruposDePartida(BARRIOS) };
    expect(textoDeLosGrupos(o)).toBe("12 de 16 grupos");
    expect(gruposLlenos(o)).toBe(true);
    const dos = { grupos: BARRIOS.slice(0, 2), vistos: ["1", "2"] };
    expect(textoDeLosGrupos(dos)).toBe("2 grupos");
    expect(gruposLlenos(dos)).toBe(false);
  });

  it("la lista: marcados los que se ven, con sus casos; los demás, apagados con el tope; uno sin casos lo dice", () => {
    const grupos = [...BARRIOS.slice(0, 15), { codigo: "16", etiqueta: "Quinta", base: 0 }];
    const l = gruposDeLaLista({ grupos, vistos: gruposDePartida(grupos) });
    expect(l[0]).toEqual({ codigo: "1", etiqueta: "Alameda", detalle: "150 casos", marcado: true, causa: null });
    expect(l[12].causa).toBe(CAUSA_HASTA_DOCE);
    expect(l[15].causa).toBe(CAUSA_SIN_CASOS);
    const dos = gruposDeLaLista({ grupos: BARRIOS.slice(0, 3), vistos: ["1", "3"] });
    expect(dos.map((x) => x.causa)).toEqual([CAUSA_AL_MENOS_DOS, null, CAUSA_AL_MENOS_DOS]);
  });

  it("marcar y desmarcar: en el orden del cuestionario; volver a los de partida no se recuerda", () => {
    const o = { grupos: BARRIOS, vistos: gruposDePartida(BARRIOS) };
    const sinAlameda = alternarGrupo(o, "1");
    expect(sinAlameda).toEqual(["2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]);
    const conNogales = alternarGrupo({ grupos: BARRIOS, vistos: sinAlameda ?? [] }, "13");
    expect(conNogales?.at(-1)).toBe("13");
    expect(alternarGrupo({ grupos: BARRIOS, vistos: sinAlameda ?? [] }, "1")).toBeNull();
    // Un cambio que no se puede deja la lista como estaba.
    expect(alternarGrupo(o, "13")).toEqual(o.vistos);
  });
});

describe("Ver como: lo elegido", () => {
  const pegadas = { forma: "pegadas", nombre: "Barras pegadas", causa: null, automatica: true, marcada: false } as const;
  const puntos = { forma: "puntos", nombre: "Puntos", causa: null, automatica: false, marcada: false } as const;

  it("la automática no se recuerda; otra sí, con los grupos que ya había", () => {
    expect(eleccionConForma(null, "SEXO", pegadas)).toBeNull();
    expect(eleccionConForma(null, "SEXO", puntos)).toEqual({ variable: "SEXO", forma: "puntos", grupos: null });
    expect(eleccionConForma({ variable: "SEXO", forma: null, grupos: ["1", "2"] }, "SEXO", pegadas)).toEqual({ variable: "SEXO", forma: null, grupos: ["1", "2"] });
    // Lo elegido con otra pregunta de comparar no pasa a esta.
    expect(eleccionConForma({ variable: "ZONA", forma: null, grupos: ["1", "2"] }, "SEXO", pegadas)).toBeNull();
    expect(eleccionConGrupos({ variable: "SEXO", forma: "puntos", grupos: null }, "SEXO", null)).toEqual({ variable: "SEXO", forma: "puntos", grupos: null });
  });

  it("la forma y los grupos se guardan en la entrada: el mapa de calor girado como calor, la automática sin clave", () => {
    const e = { bloque: "b1", lado: null, filtro: [], forma: null, item: null, tramo: null };
    expect(formaParaGuardar("calorGirado")).toBe("calor");
    expect(formaParaGuardar("emparejados")).toBeNull();
    const nada = { ...e, comparar_forma: null, comparar_grupos: null };
    expect(entradaConEleccion(e, { variable: "SEXO", forma: "calorGirado", grupos: ["1", "2"] }, "SEXO")).toEqual({ ...e, comparar_forma: "calor", comparar_grupos: ["1", "2"] });
    expect(entradaConEleccion({ ...e, comparar_forma: "donas" }, { variable: "SEXO", forma: null, grupos: null }, "SEXO")).toEqual(nada);
    // Una elección de otra pregunta no se escribe; tampoco sin comparar.
    expect(entradaConEleccion(e, { variable: "ZONA", forma: "puntos", grupos: null }, "SEXO")).toEqual(nada);
    expect(entradaConEleccion(e, { variable: "SEXO", forma: "puntos", grupos: null }, null)).toEqual(nada);
    expect(eleccionDeLaEntrada({ comparar_forma: "puntos", comparar_grupos: null }, "SEXO")).toEqual({ variable: "SEXO", forma: "puntos", grupos: null });
    expect(eleccionDeLaEntrada({}, "SEXO")).toBeNull();
    expect(eleccionDeLaEntrada({ comparar_forma: "puntos" }, null)).toBeNull();
  });

  it("Armar dice en llano por qué no se ve lo guardado", () => {
    const tres: GrupoOfrecido[] = [{ codigo: "1", etiqueta: "Hombre", base: 0 }, { codigo: "2", etiqueta: "Mujer", base: 655 }, { codigo: "3", etiqueta: "Otro", base: 40 }];
    const o = oferta(ctx({ tipo: "dona", g: 4, k: 5 }), "puntos", { grupos: tres });
    expect(avisosDeLoGuardado({ comparar_forma: "donas" }, o, false)).toEqual(["La forma guardada (Donas) no se puede aquí: Hasta 3 grupos. Se ve la automática."]);
    expect(avisosDeLoGuardado({ comparar_forma: "puntos" }, o, false)).toEqual([]);
    expect(avisosDeLoGuardado({ comparar_grupos: ["1", "2"] }, o, true)).toEqual(["De los grupos guardados solo Mujer tiene casos con este filtro: se ven los de partida."]);
    expect(avisosDeLoGuardado({ comparar_grupos: ["2", "9"] }, o, false)).toEqual(["Un grupo guardado ya no está en la pregunta de comparar.", "De los grupos guardados solo Mujer tiene casos: se ven los de partida."]);
    expect(avisosDeLoGuardado({ comparar_grupos: ["2", "3"] }, o, false)).toEqual([]);
    expect(avisosDeLoGuardado({ comparar_forma: "donas" }, null, false)).toEqual([]);
  });
});
