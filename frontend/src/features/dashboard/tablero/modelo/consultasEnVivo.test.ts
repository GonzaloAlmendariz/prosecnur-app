/**
 * Responder en vivo (contrato de escenas, 4.1): qué escena se dibuja y qué consultas se piden al filtrar, comparar,
 * traer un gráfico y conectar gráficos, con el tope de dos preguntas por cifra y el fijo de la página en el corte.
 */
import { describe, expect, it } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../arnes/vivoDelArnes";
import {
  conComparar,
  conectar,
  conFiltro,
  conTraido,
  consultasEnVivo,
  escenaDelGuion,
  escenaEnVivo,
  excedeElTope,
  graficoTraidoDePartida,
  hayVivo,
  preguntasEnVivo,
  puedeTraer,
  SIN_VIVO,
  titularEnVivo,
  type ContextoEnVivo,
} from "./consultasEnVivo";
import { graficoTraidoDeDiseno } from "../estado/graficoTraido";
import { rotuloPropioDelFiltro } from "./bases";
import type { Escena, Tablero } from "./tipos";

// Como en la app: el rótulo de la pregunta en el tablero o, sin él, el recorte de su enunciado.
const preguntas = new Map(preguntasEnVivo(FUENTE_VIVA.variables, (v) => rotuloPropioDelFiltro(TABLERO_VIVO, v) ?? "").map((p) => [p.variable, p]));
const ctxDe = (t: Tablero = TABLERO_VIVO): ContextoEnVivo => ({
  tablero: t,
  recorrido: t.recorridos[0],
  activa: null,
  preguntas,
  nombreDe: (b) => preguntas.get(b.consulta?.variables[0] ?? "")?.nombre ?? b.id,
});
const ctx = ctxDe();
const escena = (id: string): Escena => ESCENAS_VIVAS.find((e) => e.id === id) as Escena;
const laboral = escena("s-laboral");
const MUJER = { variable: "E_sex", codigo: "2" };

describe("la escena viva", () => {
  it("sin nada en vivo es la del guion, tal cual", () => {
    const v = escenaEnVivo(ctx, laboral, SIN_VIVO);
    expect(v.escena).toBe(laboral);
    expect(hayVivo(SIN_VIVO)).toBe(false);
  });

  it("filtrar: el filtro se suma al de la escena, el titular nombra lo que se ve y el apoyo se retira", () => {
    const v = escenaEnVivo(ctx, laboral, conFiltro(SIN_VIVO, MUJER), 4);
    expect(v.escena.estado.filtro).toEqual([MUJER]);
    expect(v.escena.titular).toBe("Situación laboral");
    expect(v.escena.apoyo).toBe("");
    expect(v.escena.id).not.toBe(laboral.id);
    expect(escenaDelGuion(v.escena.id)).toBe(laboral.id);
  });

  it("filtrar reemplaza el filtro del guion en la misma pregunta", () => {
    const puerto = escena("s-puerto");
    const v = escenaEnVivo(ctx, puerto, conFiltro(SIN_VIVO, { variable: "E_dist", codigo: "1" }));
    expect(v.escena.estado.filtro).toEqual([{ variable: "E_dist", codigo: "1" }]);
  });

  it("el mismo par otra vez quita el filtro", () => {
    expect(conFiltro(conFiltro(SIN_VIVO, MUJER), MUJER).filtro).toEqual([]);
  });

  it("comparar por: la consulta del bloque pasa a cruce por esa pregunta (1.10)", () => {
    const v = escenaEnVivo(ctx, laboral, conComparar(SIN_VIVO, "E_niv"));
    const [c] = consultasEnVivo(ctx, v);
    expect(c.comparado).toBe(true);
    expect(c.consulta).toMatchObject({ medida: "cruce", variables: ["L_sit"], cruce: "E_niv" });
  });

  it("traer un gráfico: la escena pasa de uno a dos y el gráfico traído es un gráfico propio con la consulta de partida", () => {
    const v = escenaEnVivo(ctx, laboral, conTraido(SIN_VIVO, "S_seg"));
    expect(v.escena.composicion).toBe("dos-lado");
    expect(v.escena.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_lab", "envivo_1"]);
    expect(v.recorrido.graficos.find((g) => g.id === "envivo_1")?.consulta).toMatchObject({ variables: ["S_seg"], cruce: null });
    expect(v.escena.titular).toBe("Situación laboral y seguridad");
  });

  it("traer: hasta cuatro gráficos; la vista general y la comparación no reciben gráficos", () => {
    let vivo = SIN_VIVO;
    for (const v of ["S_seg", "C_vec", "M_ser"]) vivo = conTraido(vivo, v);
    const cuatro = escenaEnVivo(ctx, laboral, vivo);
    expect(cuatro.escena.composicion).toBe("cuatro-rejilla");
    expect(puedeTraer(cuatro.escena)).toBe("lleno");
    expect(puedeTraer(escena("s-pagina"))).toBe("pagina");
  });

  it("conectar: el clic en una opción filtra la escena; una opción que ya es el filtro del guion no cambia nada", () => {
    const vivienda = escena("s-vivienda");
    const alquilada = { variable: "V_viv", codigo: "2" };
    const vivo = conectar(vivienda, SIN_VIVO, alquilada);
    expect(vivo.filtro).toEqual([alquilada]);
    expect(conectar(vivienda, vivo, alquilada).filtro).toEqual([]);
    const puerto = escena("s-puerto");
    expect(conectar(puerto, SIN_VIVO, { variable: "E_dist", codigo: "3" })).toBe(SIN_VIVO);
  });

  it("conectar: el gráfico pulsado no se filtra a sí mismo (marca la opción); los demás sí", () => {
    const vivienda = escena("s-vivienda");
    const alquilada = { variable: "V_viv", codigo: "2" };
    const v = escenaEnVivo(ctx, vivienda, conectar(vivienda, SIN_VIVO, alquilada));
    const porBloque = Object.fromEntries(consultasEnVivo(ctx, v).map((c) => [c.bloque, c]));
    expect(porBloque.b_viv.corte).toEqual([]);
    expect(porBloque.b_viv.propios).toEqual([alquilada]);
    expect(porBloque.b_lab.corte).toEqual([alquilada]);
  });

  it("el titular fuera del guion: uno, dos o más gráficos", () => {
    expect(titularEnVivo(["Sexo"], null)).toBe("Sexo");
    expect(titularEnVivo(["Vivienda", "Situación laboral"], null)).toBe("Vivienda y situación laboral");
    expect(titularEnVivo(["A", "B", "C"], null)).toBe("A y 2 gráficos más");
    expect(titularEnVivo(["A"], "Panorama")).toBe("Panorama");
  });
});

describe("tope de dos preguntas por cifra", () => {
  it("un filtro y la comparación caben; dos filtros y la comparación no", () => {
    const uno = conComparar(conFiltro(SIN_VIVO, MUJER), "E_niv");
    expect(excedeElTope(ctx, escenaEnVivo(ctx, laboral, uno))).toBe(false);
    const dos = conFiltro(uno, { variable: "E_dist", codigo: "1" });
    expect(excedeElTope(ctx, escenaEnVivo(ctx, laboral, dos))).toBe(true);
  });

  it("tres filtros no caben aunque el corte solo lea dos", () => {
    let v = conFiltro(SIN_VIVO, MUJER);
    v = conFiltro(v, { variable: "E_niv", codigo: "1" });
    expect(excedeElTope(ctx, escenaEnVivo(ctx, laboral, v))).toBe(false);
    v = conFiltro(v, { variable: "V_viv", codigo: "1" });
    expect(excedeElTope(ctx, escenaEnVivo(ctx, laboral, v))).toBe(true);
  });

  it("el filtro fijo de la página cuenta, viaja en el corte de la consulta suelta y el del bloque va dentro de su consulta", () => {
    const t: Tablero = {
      ...TABLERO_VIVO,
      paginas: TABLERO_VIVO.paginas.map((p) =>
        p.id === "panorama"
          ? { ...p, filtro: { variable: "E_dist", codigo: "1" }, bloques: p.bloques.map((b) => (b.id === "b_lab" && b.consulta ? { ...b, consulta: { ...b.consulta, filtro: { variable: "E_niv", codigo: "3" } } } : b)) }
          : p,
      ),
    };
    const c2 = ctxDe(t);
    const v = escenaEnVivo(c2, laboral, conFiltro(SIN_VIVO, MUJER));
    const [c] = consultasEnVivo(c2, v);
    expect(c.corte).toContainEqual({ variable: "E_dist", codigo: "1" });
    expect(c.corte).not.toContainEqual({ variable: "E_niv", codigo: "3" });
    expect(c.consulta.filtro).toEqual({ variable: "E_niv", codigo: "3" });
    // Fijo de la página, fijo del bloque y el filtro en vivo: tres preguntas.
    expect(c.excede).toBe(true);
  });
});

describe("la escena viva deja a sus gráficos el espacio que necesitan (revisión del 2026-11-23)", () => {
  it("comparada: la cifra destacada del total se retira (contradiría las barras por grupo) y el gráfico pasa a todo el ancho", () => {
    expect(laboral.composicion).toBe("uno-texto");
    expect(laboral.elementos.some((el) => el.tipo === "cifra")).toBe(true);
    const v = escenaEnVivo(ctx, laboral, conComparar(SIN_VIVO, "E_dist"));
    expect(v.escena.composicion).toBe("uno-ancho");
    expect(v.escena.elementos.some((el) => el.tipo === "cifra")).toBe(false);
  });

  it("filtrada sin comparar: la cifra destacada se queda (se lee con el mismo filtro que el gráfico)", () => {
    const v = escenaEnVivo(ctx, laboral, conFiltro(SIN_VIVO, MUJER));
    expect(v.escena.composicion).toBe("uno-texto");
    expect(v.escena.elementos.some((el) => el.tipo === "cifra")).toBe(true);
  });

  it("dos gráficos uno sobre otro, comparados, pasan a lado a lado: cada uno con todo el alto", () => {
    const sobre: Escena = { ...escena("s-vivienda"), composicion: "dos-sobre" };
    const v = escenaEnVivo(ctx, sobre, conComparar(SIN_VIVO, "E_niv"));
    expect(v.escena.composicion).toBe("dos-lado");
  });

  it("con un gráfico traído, las anotaciones del guion (escritas para otro reparto) se retiran", () => {
    const anotada: Escena = { ...laboral, elementos: [...laboral.elementos, { id: "a1", tipo: "anotacion", bloque: "b_lab", estilo: "llamada", ancla: "1", ancla_fin: null, texto: "Empleo formal", dx: 0, dy: 0, lado: null }] };
    const soloFiltro = escenaEnVivo(ctx, anotada, conFiltro(SIN_VIVO, MUJER));
    expect(soloFiltro.escena.elementos.some((el) => el.tipo === "anotacion")).toBe(true);
    const traida = escenaEnVivo(ctx, anotada, conTraido(SIN_VIVO, "S_seg"));
    expect(traida.escena.elementos.some((el) => el.tipo === "anotacion")).toBe(false);
  });
});

// El gráfico de una pregunta traída lo arma la fábrica del contexto: la de Diseño en la app; sin ella, la de partida, que
// no carga las reglas de Diseño (el tablero publicado no las lleva).
describe("la fábrica del gráfico traído", () => {
  const traido = { id: "envivo_1", variable: "S_seg" };
  const multiple = { variable: "D1", nombre: "Medios", enunciado: "¿Dónde vio los mensajes?", tipo: "multiple" as const, opciones: [{ codigo: "1", etiqueta: "Radio" }], corte: false };

  it("sin las reglas de Diseño, una pregunta de respuesta única se trae igual que con ellas", () => {
    for (const p of preguntas.values()) {
      expect(p.tipo, p.variable).toBe("unica");
      expect(graficoTraidoDePartida({ id: "envivo_1", variable: p.variable }, p), p.variable).toEqual(graficoTraidoDeDiseno({ id: "envivo_1", variable: p.variable }, p));
    }
    const viva = escenaEnVivo(ctx, laboral, { ...SIN_VIVO, traidos: [traido] });
    const conDiseno = escenaEnVivo({ ...ctx, traer: graficoTraidoDeDiseno }, laboral, { ...SIN_VIVO, traidos: [traido] });
    expect(viva).toEqual(conDiseno);
    expect(viva.recorrido.graficos.map((g) => g.id)).toEqual(["envivo_1"]);
  });

  it("de otro tipo no se adivina el gráfico: sin la fábrica de Diseño no se trae; con ella, sí", () => {
    expect(graficoTraidoDePartida({ id: "envivo_1", variable: "D1" }, multiple)).toBeNull();
    const conMultiple: ContextoEnVivo = { ...ctx, preguntas: new Map(preguntas).set("D1", multiple) };
    const sin = escenaEnVivo(conMultiple, laboral, { ...SIN_VIVO, traidos: [{ id: "envivo_1", variable: "D1" }] });
    expect(sin.recorrido.graficos).toEqual([]);
    expect(sin.escena.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_lab"]);
    const con = escenaEnVivo({ ...conMultiple, traer: graficoTraidoDeDiseno }, laboral, { ...SIN_VIVO, traidos: [{ id: "envivo_1", variable: "D1" }] });
    expect(con.recorrido.graficos).toHaveLength(1);
    expect(con.recorrido.graficos[0]).toMatchObject({ id: "envivo_1", consulta: { medida: "multiple", variables: ["D1"] } });
    expect(con.escena.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_lab", "envivo_1"]);
  });

  it("un gráfico de una página del tablero entra con su id y no pasa por la fábrica (lo que trae el publicado)", () => {
    let llamadas = 0;
    const cuenta: ContextoEnVivo = { ...ctx, preguntas: new Map(), traer: () => ((llamadas += 1), null) };
    const viva = escenaEnVivo(cuenta, laboral, { ...SIN_VIVO, traidos: [{ id: "b_viv", variable: "V_viv" }] });
    expect(llamadas).toBe(0);
    expect(viva.escena.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_lab", "b_viv"]);
    // No se inventa un gráfico propio con el id de un bloque de la página.
    expect(viva.recorrido.graficos).toEqual([]);
  });
});
