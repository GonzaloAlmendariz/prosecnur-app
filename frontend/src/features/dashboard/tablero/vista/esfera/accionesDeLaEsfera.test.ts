/**
 * Las herramientas de la esfera sobre un gráfico en foco, armadas con las fichas reales del arnés en vivo: las cinco del
 * primer nivel y su orden fijo, lo que hay dentro de cada una, cuáles se apagan con su causa dentro de su grupo (no
 * desaparecen) y qué cambia cada una.
 */
import { describe, expect, it, vi } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../../arnes/vivoDelArnes";
import { escenaDelPaso } from "../../escenas/escenaDelPaso";
import { rotuloPropioDelFiltro } from "../../modelo/bases";
import { conComparar, conFiltro, conResaltada, conTarjeta, preguntasEnVivo, SIN_VIVO, type ContextoEnVivo } from "../../modelo/consultasEnVivo";
import { PASO_DEL_GUION, type Condiciones, type Disposicion } from "../../modelo/exploracion";
import type { Celda, Escena, Resultado, Tablero } from "../../modelo/tipos";
import { CAUSA_NO_SE_COMPARA, CAUSA_SIN_PREGUNTA, condicionesDeLasFichas, modeloDeFichas, type FichaDeFoco } from "../fichas/modeloDeFichas";
import { CAUSA_AL_MENOS_DOS, CAUSA_HASTA_DOCE, type EleccionDeForma, type OfertaDeForma } from "../fichas/modeloDeForma";
import type { HechoDelMenu } from "../opcion/modeloDelMenu";
import {
  accionesDeLaEsfera,
  CAUSA_LADO_CON_TARJETA,
  CAUSA_NADA_QUE_QUITAR,
  CAUSA_SIN_COMPARACION_FORMA,
  CAUSA_SIN_GRUPOS_QUE_ELEGIR,
  CAUSA_SIN_REPARTO,
  opcionesDelResultado,
  PRIMER_NIVEL,
  ROTULO_MAYOR_DEL_TOTAL,
  type EntradaDeAcciones,
} from "./accionesDeLaEsfera";
import type { AccionDeEsfera } from "./tiposDeLaEsfera";

const TABLERO: Tablero = { ...TABLERO_VIVO, cortes: { ...TABLERO_VIVO.cortes, variables: ["E_dist", "E_sex", "E_niv"] } };
const preguntas = new Map(preguntasEnVivo(FUENTE_VIVA.variables, (v) => rotuloPropioDelFiltro(TABLERO, v) ?? "").map((p) => [p.variable, p]));
const ctx: ContextoEnVivo = { tablero: TABLERO, recorrido: TABLERO.recorridos[0], activa: null, preguntas, nombreDe: (b) => preguntas.get(b.consulta?.variables[0] ?? "")?.nombre ?? b.id };
const escena = (id: string): Escena => ESCENAS_VIVAS.find((e) => e.id === id) as Escena;
const FOCO_LAB: Disposicion = { tipo: "foco", clave: "u~b_lab" };
const fichas = (condiciones: Condiciones = SIN_VIVO, disposicion: Disposicion = FOCO_LAB): FichaDeFoco[] =>
  modeloDeFichas({ ctx, escena: escena("s-vivienda"), vista: escenaDelPaso(ctx, escena("s-vivienda"), { ...PASO_DEL_GUION, condiciones, disposicion }, 1) });
/** Las fichas en una escena de un solo gráfico ("s-laboral"). */
const fichasSolo = (condiciones: Condiciones = SIN_VIVO): FichaDeFoco[] =>
  modeloDeFichas({ ctx, escena: escena("s-laboral"), vista: escenaDelPaso(ctx, escena("s-laboral"), { ...PASO_DEL_GUION, condiciones, disposicion: FOCO_LAB }, 1) });
const MUJER = { variable: "E_sex", codigo: "2" };
const MAYOR = { resaltada: { bloque: "b_lab", variable: "L_sit", codigo: "1" }, etiqueta: "Empleo formal" };

const entradaBase = (f: FichaDeFoco[]): EntradaDeAcciones => ({ nivel: "foco", fichas: f, hacer: () => undefined, forma: null, mayor: MAYOR, unSolo: null, escenaCompleta: () => undefined, guardar: null, clave: "u~b_lab", causaSinOrdenar: null });

function armar(cambios: Partial<EntradaDeAcciones> = {}, condiciones: Condiciones = SIN_VIVO) {
  const hechos: HechoDelMenu[] = [];
  const otras = { escena: vi.fn(), guardar: vi.fn(), uno: vi.fn() };
  const l = accionesDeLaEsfera({
    nivel: "foco",
    fichas: fichas(condiciones),
    hacer: (h) => hechos.push(h),
    forma: null,
    mayor: MAYOR,
    unSolo: null,
    escenaCompleta: otras.escena,
    guardar: { rotulo: "Guardar como escena", hacer: otras.guardar, causa: null },
    clave: "u~b_lab",
    causaSinOrdenar: null,
    ...cambios,
  });
  return { l, hechos, otras };
}
const de = (l: readonly AccionDeEsfera[], id: string): AccionDeEsfera => {
  const a = l.find((x) => x.id === id);
  if (!a) throw new Error(`no está ${id}: ${l.map((x) => x.id).join()}`);
  return a;
};
/** Una herramienta del segundo nivel de un grupo. */
const dentro = (l: readonly AccionDeEsfera[], grupo: string, id: string): AccionDeEsfera => de(de(l, grupo).sub?.() ?? [], id);
const idsDe = (l: readonly AccionDeEsfera[], grupo: string): string[] => (de(l, grupo).sub?.() ?? []).map((a) => a.id);
const estadoDe = (h: HechoDelMenu | undefined): Condiciones => {
  if (h?.tipo !== "estado") throw new Error("no es un estado");
  return h.estado;
};

describe("qué herramientas hay", () => {
  it("cinco en el primer nivel, siempre las mismas y en el mismo orden", () => {
    const { l } = armar();
    expect(l.map((a) => a.id)).toEqual([...PRIMER_NIVEL]);
    expect(l.map((a) => a.rotulo)).toEqual(["Comparar", "Filtro", "Forma", "Dos gráficos", "Más"]);
    // Con todo puesto siguen siendo las mismas cinco: lo que se suma (Quitar la comparación) va dentro de su grupo.
    const c = conResaltada(conFiltro(conComparar(SIN_VIVO, "E_niv"), MUJER), { bloque: "b_lab", variable: "L_sit", codigo: "1" });
    expect(armar({}, { ...c, orden: true }).l.map((a) => a.id)).toEqual([...PRIMER_NIVEL]);
    expect(armar({ nivel: "dos", unSolo: vi.fn() }).l.map((a) => a.id)).toEqual([...PRIMER_NIVEL]);
  });
  it("lo demás va dentro de su grupo, en un orden que tampoco cambia", () => {
    const { l } = armar();
    expect(idsDe(l, "comparar").slice(-1)).toEqual(["grupos"]);
    expect(idsDe(l, "dos")[0]).toBe("gemelo");
    expect(idsDe(l, "forma")).toEqual(["forma:otra", "reparto", "ordenar"]);
    expect(idsDe(l, "otras")).toEqual(["resaltar", "total", "diferencias", "guardar", "alTotal", "escena"]);
    expect((de(l, "otras").sub?.() ?? []).map((a) => a.rotulo)).toEqual(["Resaltar el mayor", "Frente al total", "Diferencias", "Guardar como escena", "Volver al total", "Escena completa"]);
  });
  it("una herramienta apagada no ocupa el primer nivel: está dentro de su grupo con su causa", () => {
    const { l } = armar();
    // Sin comparación: ninguna de las cinco está apagada; lo que no se puede lo dice cada herramienta por dentro.
    expect(l.filter((a) => a.causa).map((a) => a.id)).toEqual([]);
    expect(dentro(l, "forma", "forma:otra").causa).toBe(CAUSA_SIN_COMPARACION_FORMA);
    expect(dentro(l, "forma", "reparto").causa).toBe(CAUSA_SIN_REPARTO);
    expect(dentro(l, "comparar", "grupos").causa).toBe(CAUSA_SIN_GRUPOS_QUE_ELEGIR);
    expect(dentro(l, "otras", "alTotal").causa).toBe(CAUSA_NADA_QUE_QUITAR);
    expect(dentro(l, "otras", "alTotal").hacer).toBeUndefined();
  });
  it("un grupo en el que nada se puede queda apagado en su sitio, con la causa", () => {
    // Forma: sin comparación, sin tabla al lado y sin orden posible.
    const { l } = armar({ causaSinOrdenar: "El orden es el de la escala." });
    expect(l.map((a) => a.id)).toEqual([...PRIMER_NIVEL]);
    expect(de(l, "forma").causa).toBe(CAUSA_SIN_COMPARACION_FORMA);
    expect(de(l, "forma").sub).toBeUndefined();
    // Dos gráficos: con la tarjeta de diferencias abierta no cabe otro.
    const t = conTarjeta(SIN_VIVO, { bloque: "b_lab", lado: null, variable: "L_sit", codigo: "1", segmento: null });
    expect(de(armar({}, t).l, "dos").causa).toBe(CAUSA_LADO_CON_TARJETA);
    // Sin fichas (nada que comparar ni filtrar): Comparar y Filtro no desaparecen, quedan apagados en su sitio.
    const sin = armar({ fichas: [] }).l;
    expect(sin.map((a) => a.id)).toEqual([...PRIMER_NIVEL]);
    expect(de(sin, "comparar").causa).toBe(CAUSA_NO_SE_COMPARA);
    expect(de(sin, "filtro").causa).toBe(CAUSA_SIN_PREGUNTA);
    expect(de(sin, "comparar").sub).toBeUndefined();
  });
  it("lo que está puesto se nota en su grupo y lo dice su nombre", () => {
    const { l } = armar({}, conFiltro(conComparar(SIN_VIVO, "E_niv"), MUJER));
    expect([de(l, "comparar").puesta, de(l, "comparar").nombre]).toEqual([true, "Comparar, ahora por nivel educativo"]);
    expect([de(l, "filtro").puesta, de(l, "filtro").nombre]).toEqual([true, "Filtro, ahora Sexo: Mujer"]);
    expect(de(armar().l, "comparar").puesta).toBeUndefined();
  });
  it("en dos gráficos, Un solo gráfico en lugar de Dos gráficos", () => {
    const uno = vi.fn();
    const { l } = armar({ nivel: "dos", unSolo: uno });
    expect(de(l, "dos").rotulo).toBe("Un solo gráfico");
    de(l, "dos").hacer?.();
    expect(uno).toHaveBeenCalledOnce();
  });
});

describe("qué hace cada una", () => {
  it("Comparar abre el segundo nivel con las preguntas; elegir una compara", () => {
    const { l, hechos } = armar();
    const sub = de(l, "comparar").sub?.() ?? [];
    // Los filtros del tablero primero; después, las demás preguntas.
    expect(sub.slice(0, 3).map((a) => a.rotulo)).toEqual(["Distrito", "Sexo", "Nivel educativo"]);
    sub[1].hacer?.();
    expect(estadoDe(hechos[0]).comparar).toBe("E_sex");
  });
  it("Filtro lleva a las preguntas y cada una a sus opciones", () => {
    const { l, hechos } = armar();
    const preguntas = de(l, "filtro").sub?.() ?? [];
    const sexo = preguntas.find((a) => a.rotulo === "Sexo");
    const mujer = sexo?.sub?.().find((a) => a.rotulo === "Mujer");
    mujer?.hacer?.();
    expect(estadoDe(hechos[0]).filtro).toEqual([MUJER]);
  });
  it("con un filtro puesto, Filtro lo ofrece para cambiarlo o quitarlo y deja Otro filtro", () => {
    const { l } = armar({}, conFiltro(SIN_VIVO, MUJER));
    expect((de(l, "filtro").sub?.() ?? []).map((a) => a.rotulo)).toEqual(["Sexo: Mujer", "Otro filtro"]);
  });
  it("Resaltar el mayor resalta su opción; con algo resaltado, lo quita", () => {
    const { l, hechos } = armar();
    dentro(l, "otras", "resaltar").hacer?.();
    expect(estadoDe(hechos[0]).resaltada).toEqual(MAYOR.resaltada);
    const conUna = armar({}, conResaltada(SIN_VIVO, { bloque: "b_lab", variable: "L_sit", codigo: "2" }));
    expect(dentro(conUna.l, "otras", "resaltar").rotulo).toBe("Quitar el resaltado");
    dentro(conUna.l, "otras", "resaltar").hacer?.();
    expect(estadoDe(conUna.hechos[0]).resaltada ?? null).toBeNull();
  });
  it("Resaltar el mayor sin una opción mayor se apaga con su causa", () => {
    const { l } = armar({ mayor: { causa: "Las cifras del gráfico todavía no llegan." } });
    expect(dentro(l, "otras", "resaltar").causa).toBe("Las cifras del gráfico todavía no llegan.");
    expect(dentro(l, "otras", "resaltar").hacer).toBeUndefined();
  });
  it("comparando: Quitar la comparación, dentro de Comparar, y Volver al total, que quita comparación, filtro y resaltado de una vez", () => {
    const c = conResaltada(conFiltro(conComparar(SIN_VIVO, "E_niv"), MUJER), { bloque: "b_lab", variable: "L_sit", codigo: "1" });
    const { l, hechos } = armar({}, c);
    const quitar = dentro(l, "comparar", "comparar:quitar:quitar");
    expect(quitar.rotulo).toBe("Quitar la comparación");
    // La pregunta con que se compara va marcada entre las demás.
    expect((de(l, "comparar").sub?.() ?? []).filter((a) => a.marcada).map((a) => a.rotulo)).toEqual(["Nivel educativo"]);
    quitar.hacer?.();
    expect(estadoDe(hechos[0]).comparar).toBeNull();
    dentro(l, "otras", "alTotal").hacer?.();
    const fin = estadoDe(hechos[1]);
    expect([fin.comparar, fin.filtro, fin.resaltada ?? null, fin.conTotal]).toEqual([null, [], null, false]);
  });
  it("Escena completa y Guardar como escena llaman a lo suyo", () => {
    const { l, otras } = armar();
    dentro(l, "otras", "escena").hacer?.();
    dentro(l, "otras", "guardar").hacer?.();
    expect(otras.escena).toHaveBeenCalledOnce();
    expect(otras.guardar).toHaveBeenCalledOnce();
  });
  it("cada herramienta que cambia algo dice hacia dónde viaja", () => {
    const lugar = { left: 0, top: 0, right: 10, bottom: 10 };
    const pedidos: string[] = [];
    const { l } = armar({ lugarDe: (x) => (pedidos.push(x), lugar) });
    expect(dentro(l, "otras", "total").destino?.()).toEqual(lugar);
    expect(dentro(l, "otras", "resaltar").destino?.()).toEqual(lugar);
    (de(l, "comparar").sub?.() ?? [])[0].destino?.();
    expect(pedidos).toEqual(["total", "grafico", "comparar"]);
  });
});

describe("las condiciones del paso, leídas de las fichas", () => {
  it("la ficha del total las lleva conmutadas: conmutarla otra vez las devuelve", () => {
    for (const c of [SIN_VIVO, conFiltro(SIN_VIVO, MUJER), conComparar(SIN_VIVO, "E_niv"), { ...conFiltro(SIN_VIVO, MUJER), conTotal: true }]) {
      const leidas = condicionesDeLasFichas(fichas(c));
      expect(leidas).toEqual({ ...c, conTotal: "conTotal" in c && c.conTotal === true });
    }
    expect(condicionesDeLasFichas([])).toBeNull();
  });
});

describe("las herramientas nuevas del prototipo", () => {
  it("Ordenar pone el orden y, ordenado, Orden original lo quita; apagado, dice su causa", () => {
    const { l, hechos } = armar();
    expect(dentro(l, "forma", "ordenar").rotulo).toBe("Ordenar");
    dentro(l, "forma", "ordenar").hacer?.();
    expect(estadoDe(hechos[0]).orden).toBe(true);
    const ordenado = armar({}, { ...SIN_VIVO, orden: true });
    expect(dentro(ordenado.l, "forma", "ordenar").rotulo).toBe("Orden original");
    dentro(ordenado.l, "forma", "ordenar").hacer?.();
    expect(estadoDe(ordenado.hechos[0]).orden ?? false).toBe(false);
    // Apagado, dentro de Forma y con su causa (el reparto, que no pide cifras, mantiene el grupo abierto).
    const apagado = armar({ causaSinOrdenar: "El orden es el de la escala.", reparto: { pedido: null, motivo: null, elegir: vi.fn() } });
    expect(dentro(apagado.l, "forma", "ordenar").causa).toBe("El orden es el de la escala.");
    expect(dentro(apagado.l, "forma", "ordenar").hacer).toBeUndefined();
  });
  it("Dos gráficos ofrece el mismo gráfico comparado, el otro de la escena y Traer un gráfico; Comparar ya no lo repite", () => {
    const sin = armar();
    expect(idsDe(sin.l, "comparar")).not.toContain("gemelo");
    // Sin comparación en ningún lado, el gemelo compara por la primera pregunta que ofrece Comparar.
    expect((de(sin.l, "dos").sub?.() ?? []).map((a) => a.rotulo)).toEqual(["Mismo gráfico comparado", "Vivienda", "Traer un gráfico"]);
    dentro(sin.l, "dos", "gemelo").hacer?.();
    const h0 = sin.hechos[0];
    expect(h0?.tipo === "estado" ? [h0.disposicion, h0.estado.comparar !== null] : null).toEqual([{ tipo: "gemelo", clave: "u~b_lab" }, true]);
    // Comparando, con la pregunta que se compara.
    const con = armar({}, conComparar(SIN_VIVO, "E_niv"));
    dentro(con.l, "dos", "gemelo").hacer?.();
    const h = con.hechos[0];
    expect(h?.tipo === "estado" ? [h.disposicion, h.estado.comparar] : null).toEqual([{ tipo: "gemelo", clave: "u~b_lab" }, "E_niv"]);
    // Sin comparar ahora, con la de la escena.
    const deLaEscena = armar({ comparaLaEscena: "E_dist" });
    dentro(deLaEscena.l, "dos", "gemelo").hacer?.();
    expect(estadoDe(deLaEscena.hechos[0]).comparar).toBe("E_dist");
  });
  it("sin otro gráfico en la escena, el otro es el primero que se trae y Traer lleva los demás", () => {
    const l = armar({ fichas: fichasSolo() }).l;
    const sub = de(l, "dos").sub?.() ?? [];
    const traidos = de(sub, "traer").sub?.() ?? [];
    expect(sub[0].id).toBe("gemelo");
    // El otro es un gráfico (no un grupo) y no se repite dentro de Traer.
    const otro = sub.find((a) => a.id !== "gemelo" && a.id !== "traer");
    expect(otro?.sub).toBeUndefined();
    // Es el vecino del gráfico en su página (la vivienda, justo después del empleo), no la primera pregunta del estudio.
    expect(otro?.id.endsWith("traer:V_viv")).toBe(true);
    expect(traidos.map((a) => a.id)).not.toContain(otro?.id);
  });
  it("si solo queda Traer un gráfico, Dos gráficos abre directo su lista", () => {
    // Un gráfico que no se compara: no hay gemelo. Y si tampoco hay otro en la escena, solo se trae.
    const f = fichasSolo().map((x) => (x.clave === "comparar" ? { ...x, causa: CAUSA_NO_SE_COMPARA, llena: false, lista: null } : x));
    const sub = de(armar({ fichas: f }).l, "dos").sub?.() ?? [];
    // Sin gemelo, el otro y Traer: dos entradas, ninguna de ellas un grupo de una sola.
    expect(sub.map((a) => a.id)).not.toContain("gemelo");
    expect(sub.length).toBe(2);
    // Si todos los que se traen están apagados (el tope de preguntas), no hay otro: solo Traer, y va directo su lista.
    const topados = f.map((x): FichaDeFoco => {
      const lista = x.lista;
      if (x.clave !== "lado" || !lista) return x;
      return { ...x, lista: () => { const m = lista(); return { ...m, grupos: m.grupos.map((g) => (g.clave === "otros" ? { ...g, acciones: g.acciones.map((y) => ({ ...y, causa: "Para traer un gráfico quita un filtro" })) } : g)) }; } };
    });
    const directo = de(accionesDeLaEsfera({ ...entradaBase(topados) }), "dos").sub?.() ?? [];
    expect(directo.length).toBeGreaterThan(1);
    expect(directo.every((y) => y.id.startsWith("traer:"))).toBe(true);
  });
  it("Volver al total quita también el orden y el reparto; en dos gráficos vuelve a uno", () => {
    const c: Condiciones = { ...conComparar(SIN_VIVO, "E_niv"), orden: true, reparto: "tabla" };
    const { l, hechos } = armar({}, c);
    dentro(l, "otras", "alTotal").hacer?.();
    const fin = estadoDe(hechos[0]);
    expect([fin.comparar, fin.orden ?? false, fin.reparto ?? null]).toEqual([null, false, null]);
    const soloOrden = armar({}, { ...SIN_VIVO, orden: true });
    expect(dentro(soloOrden.l, "otras", "alTotal").causa).toBeNull();
    const dos = armar({ nivel: "dos", unSolo: vi.fn() }, c);
    dentro(dos.l, "otras", "alTotal").hacer?.();
    const h = dos.hechos[0];
    expect(h?.tipo === "estado" ? h.disposicion : null).toEqual({ tipo: "foco", clave: "u~b_lab" });
  });
  it("Reparto, dentro de Forma, abre Gráfico, Ambos y Tabla con el pedido marcado; apagado, la causa del gráfico", () => {
    const elegir = vi.fn();
    const { l } = armar({ reparto: { pedido: "tabla", motivo: null, elegir } });
    const sub = dentro(l, "forma", "reparto").sub?.() ?? [];
    expect(sub.map((a) => [a.rotulo, a.marcada])).toEqual([
      ["Gráfico", false],
      ["Ambos", false],
      ["Tabla", true],
    ]);
    sub[1].hacer?.();
    expect(elegir).toHaveBeenCalledWith("ambos");
    const apagado = armar({ reparto: { pedido: null, motivo: "Las cifras ya están en sus celdas.", elegir } });
    expect(dentro(apagado.l, "forma", "reparto").causa).toBe("Las cifras ya están en sus celdas.");
    expect(dentro(apagado.l, "forma", "reparto").sub).toBeUndefined();
  });
  it("comparado, la mayor es la del total y el rótulo lo dice", () => {
    const { l } = armar({ mayor: { ...MAYOR, delTotal: true } });
    expect(dentro(l, "otras", "resaltar").rotulo).toBe(ROTULO_MAYOR_DEL_TOTAL);
  });
  it("Diferencias abre la tarjeta; abierta, la cierra; sin capacidad, apagada con su causa", () => {
    const abrir = vi.fn();
    expect(dentro(armar({ diferencias: { abierta: false, causa: null, hacer: abrir } }).l, "otras", "diferencias").hacer).toBe(abrir);
    expect(dentro(armar({ diferencias: { abierta: true, causa: null, hacer: abrir } }).l, "otras", "diferencias").rotulo).toBe("Cerrar las diferencias");
    const apagada = dentro(armar({ diferencias: { abierta: false, causa: "No viene.", hacer: null } }).l, "otras", "diferencias");
    expect([apagada.causa, apagada.hacer]).toEqual(["No viene.", undefined]);
  });
});

describe("la forma y los grupos del gráfico comparado", () => {
  const BARRIOS = Array.from({ length: 16 }, (_x, i) => ({ codigo: String(i + 1), etiqueta: `Barrio ${i + 1}`, base: 160 - i * 7 }));
  const oferta = (o: Partial<OfertaDeForma> = {}): OfertaDeForma => ({
    clave: "u~b_lab",
    variable: "BARRIO",
    contexto: { tipo: "barras", g: 12, k: 5, w: 1136, h: 496, letras: BARRIOS.slice(0, 12).map((b) => b.etiqueta.length), palabra: 6 },
    dibujada: "calor",
    porPartes: false,
    grupos: BARRIOS,
    vistos: BARRIOS.slice(0, 12).map((b) => b.codigo),
    ...o,
  });
  const conForma = (o: OfertaDeForma, mas: Partial<NonNullable<EntradaDeAcciones["forma"]>> = {}) => {
    const elegir = vi.fn<(e: EleccionDeForma | null) => void>();
    const { l } = armar({ forma: { oferta: o, eleccion: null, elegir, ...mas } }, conComparar(SIN_VIVO, "E_niv"));
    return { l, elegir };
  };

  it("Forma: las formas con la que se ve marcada y las que no se pueden apagadas con su causa; elegir pide la forma", () => {
    const { l, elegir } = conForma(oferta());
    const formas = (de(l, "forma").sub?.() ?? []).filter((a) => a.id.startsWith("forma:"));
    expect(formas.map((a) => a.rotulo)).toEqual(["Barras pegadas", "Puntos", "Barras apiladas", "Mapa de calor", "Tabla"]);
    expect(formas[0].causa).toBe("Hasta 4 grupos.");
    expect(formas.filter((a) => a.marcada).map((a) => a.rotulo)).toEqual(["Mapa de calor"]);
    formas[4].hacer?.();
    expect(elegir).toHaveBeenCalledWith({ variable: "BARRIO", forma: "tabla", grupos: null });
    // Después de las formas, siempre Reparto y Ordenar.
    expect(idsDe(l, "forma").slice(-2)).toEqual(["reparto", "ordenar"]);
  });

  it("Grupos, dentro de Comparar: casillas en el orden del cuestionario, con el tope y el mínimo dichos", () => {
    const { l, elegir } = conForma(oferta());
    const grupos = dentro(l, "comparar", "grupos");
    expect([grupos.causa, grupos.nombre, grupos.puesta]).toEqual([null, "Grupos, 12 de 16 grupos", true]);
    const lista = grupos.sub?.() ?? [];
    expect(lista).toHaveLength(16);
    expect(lista.every((a) => a.casilla === true)).toBe(true);
    expect(lista.map((a) => a.marcada)).toEqual([...Array<boolean>(12).fill(true), ...Array<boolean>(4).fill(false)]);
    // Con 12 a la vista no entra uno más; se dice por qué.
    expect(lista[12].causa).toBe(CAUSA_HASTA_DOCE);
    // La base de cada grupo la dice su nombre accesible (la que publica el motor: no se calcula).
    expect(lista[0].nombre).toBe("Barrio 1, 160 casos");
    lista[0].hacer?.();
    expect(elegir).toHaveBeenCalledWith({ variable: "BARRIO", forma: null, grupos: ["2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"] });
    // Con dos a la vista no se quita ninguno.
    const dos = conForma(oferta({ grupos: BARRIOS.slice(0, 3), vistos: ["1", "2"] }));
    expect((dentro(dos.l, "comparar", "grupos").sub?.() ?? []).map((a) => a.causa)).toEqual([CAUSA_AL_MENOS_DOS, CAUSA_AL_MENOS_DOS, null]);
  });

  it("los grupos se leen de la elección de cada momento: tras marcar uno, la lista lo muestra sin cerrar la esfera", () => {
    let ahora: EleccionDeForma | null = null;
    const { l } = conForma(oferta(), { ahora: () => ahora });
    const grupos = dentro(l, "comparar", "grupos");
    expect((grupos.sub?.() ?? []).filter((a) => a.marcada)).toHaveLength(12);
    ahora = { variable: "BARRIO", forma: null, grupos: ["2", "3", "4"] };
    const despues = grupos.sub?.() ?? [];
    expect(despues.filter((a) => a.marcada).map((a) => a.rotulo)).toEqual(["Barrio 2", "Barrio 3", "Barrio 4"]);
    // Con menos de doce, los que no se veían ya se pueden marcar.
    expect(despues[12].causa).toBeNull();
  });

  it("donde elegirlo pediría cifras que no hay (el tablero publicado), el grupo y la forma se apagan con esa causa", () => {
    const CAUSA = "Este grupo no viene en el tablero publicado.";
    const causaDe = vi.fn((e: EleccionDeForma | null) => (e?.grupos?.includes("16") || e?.forma === "tabla" ? CAUSA : null));
    const { l, elegir } = conForma(oferta({ vistos: ["1", "2", "3"] }), { causaDe });
    const lista = dentro(l, "comparar", "grupos").sub?.() ?? [];
    expect(lista[15].causa).toBe(CAUSA);
    expect(lista[3].causa).toBeNull();
    const formas = (de(l, "forma").sub?.() ?? []).filter((a) => a.id.startsWith("forma:"));
    expect(formas.find((a) => a.rotulo === "Tabla")?.causa).toBe(CAUSA);
    expect(elegir).not.toHaveBeenCalled();
  });

  it("con una pregunta de un solo grupo, Grupos se apaga con su causa", () => {
    const { l } = conForma(oferta({ grupos: BARRIOS.slice(0, 1), vistos: ["1"] }));
    expect(dentro(l, "comparar", "grupos").causa).toBe("La pregunta tiene un solo grupo.");
  });
});

describe("cuántas opciones tiene un resultado", () => {
  const celda = (codigo: string | null, valor: number | null, cambios: Partial<Celda> = {}): Celda => ({
    codigo,
    etiqueta: `op ${codigo}`,
    segmento_codigo: null,
    segmento_etiqueta: null,
    valor,
    n: 10,
    denominador: 100,
    estado: "publicable",
    estado_crudo: null,
    valor_total: null,
    diferencia: null,
    ...cambios,
  });
  const res = (celdas: Celda[]) => ({ celdas }) as unknown as Resultado;
  it("cuenta las publicables sin grupo", () => {
    const r = res([celda("1", 0.2), celda("2", 0.5), celda("3", 0.7, { segmento_codigo: "x" }), celda("4", 0.9, { estado: "suprimida" }), celda(null, 0.95)]);
    expect(opcionesDelResultado(r)).toBe(2);
  });
});
