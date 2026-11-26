/**
 * Las fichas de condición de un gráfico en foco (diseño, secciones 3 y 6; prototipo, `fichas.js`): "Comparar por", los
 * filtros puestos y el lugar del siguiente, "Al lado" y "Frente al total". Estado y mando son la misma pieza: vacía dice
 * qué es; puesta, su valor. Cada una abre su lista o se conmuta, y apagada dice su causa.
 *
 * Son el modelo de lo que el paso tiene puesto y de lo que se puede cambiar. Desde el 2026-11-25 no se dibujan como una fila
 * de botones entre el título y el gráfico: con ellas se arman las herramientas de la esfera (`esfera/accionesDeLaEsfera.ts`)
 * y la línea de estado del marco (`estadoDelFoco.ts`).
 *
 * - El orden no depende de lo puesto: "Comparar por" va primero, los filtros en el medio y "Al lado" y "Frente al total" al
 *   final.
 * - Un filtro que no parte a ningún gráfico a la vista (el de su propia pregunta) no es una ficha: su opción se ve marcada.
 * - Un filtro o una comparación del guion cambian de categoría o de pregunta y no se quitan.
 * - El tope de dos preguntas por cifra se cuenta con los gráficos a la vista.
 *
 * Las listas se arman al abrirse. Ninguna cifra se calcula. Archivo puro: lo prueba `modeloDeFichas.test.ts`.
 */

import { resolverEscena } from "../../escenas/entradas";
import { escenaDelPaso, type EscenaDelPaso } from "../../escenas/escenaDelPaso";
import { filtroEfectivo } from "../../escenas/marco";
import { motivoSinComparar } from "../../modelo/consultaComparada";
import {
  compararFueraDeLaActiva,
  conFiltro,
  daGrupos,
  excedeElTope,
  puedeTraer,
  rotuloDeFiltroEnVivo,
  sinFiltro,
  sinTarjeta,
  ubicar,
  type ContextoEnVivo,
  type PreguntaEnVivo,
} from "../../modelo/consultasEnVivo";
import { variablesPropias } from "../../modelo/corteDeBloque";
import { disposicionAlLado, type Condiciones, type Disposicion } from "../../modelo/exploracion";
import { causaSinTotal } from "../../modelo/frenteAlTotal";
import type { Bloque, Escena, Filtro } from "../../modelo/tipos";
import { accionesDeTraer, CAUSA_BASE, nombreEnElBuscador, preguntasParaCortar, textosDistintos, vecinosPrimero } from "../preguntasParaCortar";
import { nombresDistintos, recodificadasPrimero } from "./nombresDistintos";
import { CAUSA_COMPARACION, CAUSA_CUATRO_GRAFICOS, CAUSA_DEL_TOPE, CAUSA_PAGINA, type AccionDelMenu, type GrupoDelMenu, type HechoDelMenu, type ModeloDelMenu } from "../opcion/modeloDelMenu";

export type IconoDeFicha = "comparar" | "filtro" | "mas" | "lado" | "total";

export type FichaDeFoco = {
  clave: string;
  icono: IconoDeFicha;
  /** Lo que dice vacía. */
  rotulo: string;
  /** Lo que dice puesta, o `null`. */
  valor: string | null;
  llena: boolean;
  /** Apagada: por qué. */
  causa: string | null;
  /** La lista que abre, armada al abrirla. */
  lista: (() => ModeloDelMenu) | null;
  /** Se conmuta en vez de abrir una lista. */
  hecho: HechoDelMenu | null;
};

export type EntradaDeFichas = {
  ctx: ContextoEnVivo;
  /** La escena del guion. */
  escena: Escena;
  /** El paso que se ve. */
  vista: EscenaDelPaso;
};

export const CAUSA_NO_SE_COMPARA = "Este gráfico no se compara por grupos.";
export const CAUSA_UN_FILTRO = "Con la comparación solo cabe un filtro.";
export const CAUSA_SIN_PREGUNTA = "No hay otra pregunta con que filtrar.";
export const CAUSA_SIN_GRUPOS = "No hay otra pregunta con que comparar.";
export const CAUSA_FILTRO_DE_LA_ESCENA = "La escena trae este filtro.";
export const CAUSA_COMPARACION_DE_LA_ESCENA = "La escena trae esta comparación.";
export const CAUSA_FILTRO_DEL_LADO = "Es el filtro de este lado de la comparación.";
export const CAUSA_SIN_OTRO = "No hay otro gráfico que poner al lado.";

const minuscula = (t: string): string => t.charAt(0).toLocaleLowerCase("es") + t.slice(1);

/** Las condiciones al comparar por una pregunta: la comparación quita la tarjeta y la raya del total. */
export const comparandoPor = (c: Condiciones, variable: string | null): Condiciones => ({ ...c, comparar: variable, ...(variable ? { tarjeta: null, conTotal: false } : {}) });

/** Las condiciones con otra categoría de un filtro: la del guion, si se vuelve a elegir, no se repite en vivo. */
export function conCategoria(c: Condiciones, escena: Pick<Escena, "estado">, f: Filtro): Condiciones {
  if (escena.estado.filtro.some((x) => x.variable === f.variable && x.codigo === f.codigo)) return { ...c, ...sinFiltro(c, f.variable) };
  const hay = c.filtro.some((x) => x.variable === f.variable);
  return { ...c, filtro: hay ? c.filtro.map((x) => (x.variable === f.variable ? { ...f } : x)) : [...c.filtro, { ...f }] };
}

/** La raya del total, puesta o quitada. */
export const alternandoTotal = (c: Condiciones): Condiciones => ({ ...c, conTotal: !c.conTotal });

/** Por qué la escena a la vista no marca el total, o `null`. El principal dice la causa: el destino de una relación o el primero. */
export function causaDelTotal(vista: Pick<EscenaDelPaso, "totales" | "paso" | "escena">): string | null {
  if (!vista.totales.length) return causaSinTotal({ tipo: "texto", consulta: null }, { comparado: false, conFiltro: true });
  if (vista.totales.some((t) => t.causa === null)) return vista.totales.every((t) => t.causa !== null || t.siempre) ? CAUSA_TOTAL_PROPIO : null;
  const i = vista.paso.disposicion.tipo === "relacion" && vista.totales.length > 1 ? 1 : 0;
  return vista.totales[i].causa;
}
export const CAUSA_TOTAL_PROPIO = "El gráfico ya marca el total.";

/** Los gráficos a la vista, con su bloque. */
function bloquesALaVista(ctx: ContextoEnVivo, vista: EscenaDelPaso): Bloque[] {
  return vista.escena.encuadre.bloques.flatMap((x) => {
    const u = ubicar(ctx.tablero, vista.recorrido.graficos, x.bloque);
    return u ? [u.bloque] : [];
  });
}

export function modeloDeFichas({ ctx, escena, vista }: EntradaDeFichas): FichaDeFoco[] {
  const { disposicion, condiciones: c } = vista.paso;
  if (disposicion.tipo === "escena" || escena.clase !== null) return [];
  const bloques = bloquesALaVista(ctx, vista);
  const propias = new Set(bloques.flatMap((b) => [...variablesPropias(b)]));
  const detalle = vista.titulo;
  const excede = (condiciones: Condiciones, d: Disposicion = disposicion) => excedeElTope(ctx, escenaDelPaso(ctx, escena, { disposicion: d, condiciones, comparacion: vista.paso.comparacion }, 1));
  const estado = (condiciones: Condiciones, d?: Disposicion): HechoDelMenu => ({ tipo: "estado", estado: condiciones, ...(d ? { disposicion: d } : {}) });
  const nombre = (v: string) => ctx.preguntas.get(v)?.nombre ?? "otra pregunta";
  const cortables = preguntasParaCortar(ctx);
  const declarada = (p: PreguntaEnVivo) => ctx.tablero.cortes.variables.includes(p.variable);

  const paginaDe = paginaDondeSeUsa(ctx);
  /** Lo que una pregunta muestra sola: el rótulo del filtro declarado o, si no, su nombre en el buscador. */
  const textoSolo = (p: PreguntaEnVivo) => (declarada(p) ? p.nombre : nombreEnElBuscador(p));
  /** El nombre de una pregunta distinto del de las demás que se pueden cortar (R15). */
  const nombreDistinto = (v: string): string => {
    const i = cortables.findIndex((p) => p.variable === v);
    return i >= 0 ? nombresDistintos(cortables, textoSolo, paginaDe)[i] : nombre(v);
  };

  /**
   * Los filtros del tablero primero; las demás preguntas, aparte. Ninguna se llama igual que otra de la lista, y la
   * recodificada va delante de la que se llama igual (D2).
   */
  const enGrupos = (ps: readonly PreguntaEnVivo[], accion: (p: PreguntaEnVivo, texto: string) => AccionDelMenu): GrupoDelMenu[] => {
    const ordenadas = recodificadasPrimero(ps, textoSolo);
    const suyas = ordenadas.filter(declarada);
    const otras = ordenadas.filter((p) => !declarada(p));
    const todos = nombresDistintos([...suyas, ...otras], textoSolo, paginaDe);
    const textos = textosDistintos(todos.slice(suyas.length));
    return [
      ...(suyas.length ? [{ clave: "declaradas", acciones: suyas.map((p, i) => accion(p, todos[i])) }] : []),
      ...(otras.length ? [{ clave: "otras", rotulo: suyas.length ? "Otras preguntas" : undefined, acciones: otras.map((p, i) => accion(p, textos[i])) }] : []),
    ];
  };

  const fichas: FichaDeFoco[] = [];
  // En el orden en que se pusieron, esté el gráfico que filtran a la izquierda o a la derecha.
  const orden = (f: Filtro) => vista.escena.estado.filtro.findIndex((x) => x.variable === f.variable);
  const puestos = filtroEfectivo(resolverEscena(vista.tablero, vista.recorrido, vista.escena).entradas).sort((a, b) => orden(a) - orden(b));
  const filtradas = new Set(puestos.map((f) => f.variable));

  // Comparar por: ni la propia pregunta, ni una ya filtrada, ni una con todos sus casos en una opción (sería un solo grupo).
  const compara = vista.escena.estado.comparar;
  const delGuion = escena.estado.comparar;
  const comparables = cortables.filter((p) => !propias.has(p.variable) && !filtradas.has(p.variable) && (daGrupos(p) || p.variable === compara));
  const alguno = bloques.some((b) => motivoSinComparar(b) === null);
  const porQueNo = (p: PreguntaEnVivo): string | null => (excede(comparandoPor(c, p.variable)) ? CAUSA_DEL_TOPE : null);
  const causaComparar = compara
    ? null
    : !alguno
      ? CAUSA_NO_SE_COMPARA
      : compararFueraDeLaActiva(ctx, vista.escena, vista.recorrido)
        ? `${CAUSA_BASE}.`
        : !comparables.length
          ? CAUSA_SIN_GRUPOS
          : comparables.every((p) => porQueNo(p) !== null)
            ? CAUSA_DEL_TOPE
            : null;
  fichas.push({
    clave: "comparar",
    icono: "comparar",
    rotulo: "Comparar por",
    // El mismo nombre corto que la miga del hilo ("Por sexo"), no el enunciado de la pregunta.
    valor: compara ? `Por ${minuscula(nombre(compara))}` : null,
    llena: compara !== null,
    causa: causaComparar,
    hecho: null,
    lista: () => ({
      cabecera: { titulo: "Comparar por", valor: "", detalle, extra: null },
      grupos: [
        ...enGrupos(comparables, (p, texto) => ({
          clave: `por:${p.variable}`,
          texto,
          causa: compara === p.variable ? null : porQueNo(p),
          pulsada: compara === p.variable,
          hecho: estado(comparandoPor(c, delGuion === p.variable ? null : p.variable)),
        })),
        ...(compara
          ? [{ clave: "quitar", acciones: [{ clave: "quitar", texto: "Quitar", icono: "quitar" as const, causa: delGuion && !c.comparar ? CAUSA_COMPARACION_DE_LA_ESCENA : null, hecho: estado(comparandoPor(c, null)) }] }]
          : []),
      ],
    }),
  });

  // Los filtros puestos
  for (const f of puestos) {
    const p = ctx.preguntas.get(f.variable);
    const deUnLado = !vista.escena.estado.filtro.some((x) => x.variable === f.variable && x.codigo === f.codigo);
    const enElGuion = escena.estado.filtro.some((x) => x.variable === f.variable);
    fichas.push({
      clave: `filtro:${f.variable}`,
      icono: "filtro",
      rotulo: "Filtro",
      valor: rotuloDeFiltroEnVivo(ctx.tablero, ctx.preguntas, f),
      llena: true,
      causa: deUnLado ? CAUSA_FILTRO_DEL_LADO : null,
      hecho: null,
      lista: deUnLado
        ? null
        : () => ({
            cabecera: { titulo: nombre(f.variable), valor: "", detalle: "Filtro", extra: null },
            grupos: [
              {
                clave: "opciones",
                acciones: (p?.opciones ?? []).map((o) => ({ clave: `op:${o.codigo}`, texto: o.etiqueta, causa: null, pulsada: o.codigo === f.codigo, hecho: estado(conCategoria(c, escena, { variable: f.variable, codigo: o.codigo })) })),
              },
              { clave: "quitar", acciones: [{ clave: "quitar", texto: "Quitar", icono: "quitar" as const, causa: enElGuion ? CAUSA_FILTRO_DE_LA_ESCENA : null, hecho: estado({ ...c, ...sinFiltro(c, f.variable) }) }] },
            ],
          }),
    });
  }

  // El lugar del siguiente filtro
  if (filtradas.size < 2) {
    const libres = cortables.filter((p) => !filtradas.has(p.variable) && !propias.has(p.variable) && p.variable !== compara);
    const sinSitio = compara && filtradas.size === 1 ? CAUSA_UN_FILTRO : CAUSA_DEL_TOPE;
    const causaDe = (p: PreguntaEnVivo): string | null => (excede({ ...c, ...conFiltro(c, { variable: p.variable, codigo: p.opciones[0].codigo }) }) ? sinSitio : null);
    fichas.push({
      clave: filtradas.size ? "otro-filtro" : "filtro",
      icono: filtradas.size ? "mas" : "filtro",
      rotulo: filtradas.size ? "Otro filtro" : "Filtro",
      valor: null,
      llena: false,
      causa: !libres.length ? CAUSA_SIN_PREGUNTA : libres.every((p) => causaDe(p) !== null) ? sinSitio : null,
      hecho: null,
      lista: () => ({
        cabecera: { titulo: "Filtro", valor: "", detalle, extra: null },
        grupos: enGrupos(libres, (p, texto) => ({
          clave: `var:${p.variable}`,
          texto,
          causa: causaDe(p),
          sub: { titulo: p.nombre, acciones: p.opciones.map((o) => ({ clave: `op:${o.codigo}`, texto: o.etiqueta, causa: null, hecho: estado({ ...c, ...conFiltro(c, { variable: p.variable, codigo: o.codigo }) }) })) },
        })),
      }),
    });
  }

  // Al lado: con un gráfico a la vista
  const conTarjeta = vista.paso.condiciones.tarjeta || vista.escena.estado.diferencias;
  if (disposicion.tipo === "foco" && !conTarjeta) {
    const enEscena = vista.enfocables.filter((g) => g.clave !== disposicion.clave);
    const traer = puedeTraer(vista.completa.escena);
    const causaTraer = traer === "lleno" ? CAUSA_CUATRO_GRAFICOS : traer === "pagina" ? CAUSA_PAGINA : traer === "comparacion" ? CAUSA_COMPARACION : null;
    fichas.push({
      clave: "lado",
      icono: "lado",
      rotulo: "Al lado",
      valor: null,
      llena: false,
      causa: enEscena.length ? null : causaTraer,
      hecho: null,
      lista: () => {
        // Los vecinos del gráfico en su página, primero: el primero es "el otro gráfico" de la esfera.
        const enPagina = bloques[0]?.id ?? "";
        const traibles = causaTraer ? [] : vecinosPrimero(accionesDeTraer(ctx, escena, c, disposicion), ctx.tablero.paginas, enPagina);
        return {
          cabecera: { titulo: "Al lado", valor: "", detalle, extra: null },
          grupos: [
            ...(enEscena.length
              ? [{ clave: "escena", rotulo: "En la escena", acciones: enEscena.map((g) => ({ clave: `esc:${g.clave}`, texto: g.nombre, causa: null, hecho: estado(sinTarjetaDe(c, escena), disposicionAlLado(disposicion, g.clave)) })) }]
              : []),
            {
              clave: "otros",
              rotulo: enEscena.length ? "Otros gráficos" : undefined,
              aviso: causaTraer,
              acciones: traibles.map((a) => ({ clave: a.clave, texto: a.texto, causa: a.causa ? CAUSA_DEL_TOPE : null, hecho: estado(a.estado, a.disposicion) })),
            },
          ].filter((g) => g.acciones.length > 0 || ("aviso" in g && g.aviso)),
        };
      },
    });
  }

  // Frente al total
  const causaTotal = causaDelTotal(vista);
  fichas.push({
    clave: "total",
    icono: "total",
    rotulo: "Frente al total",
    valor: null,
    llena: vista.conTotal,
    causa: causaTotal,
    hecho: estado(alternandoTotal(c)),
    lista: null,
  });
  return fichas;
}

/**
 * Las condiciones del paso que se ve, leídas de sus fichas: "Frente al total" está en toda fila de fichas y lleva las
 * condiciones con la raya conmutada (`alternandoTotal`), así que conmutarla otra vez las devuelve. `null` sin fichas (la
 * escena completa). Lo usa el menú de esfera para "Resaltar el mayor" y "Volver al total".
 */
export function condicionesDeLasFichas(fichas: readonly FichaDeFoco[]): Condiciones | null {
  const t = fichas.find((f) => f.clave === "total");
  return t?.hecho?.tipo === "estado" ? alternandoTotal(t.hecho.estado) : null;
}

/** Las condiciones sin la tarjeta que se ve (la abierta en vivo o la guardada). */
export const sinTarjetaDe = (c: Condiciones, escena: Pick<Escena, "estado">): Condiciones => (c.tarjeta || escena.estado.diferencias ? { ...c, ...sinTarjeta(c, escena), tarjeta: null } : c);

/** La página del tablero donde se usa cada pregunta (la primera), para distinguir dos que se llaman igual. */
function paginaDondeSeUsa(ctx: ContextoEnVivo): (variable: string) => string | null {
  const donde = new Map<string, string>();
  for (const p of ctx.tablero.paginas) {
    const nombreDePagina = p.nombre.trim();
    if (!nombreDePagina) continue;
    for (const b of p.bloques) for (const v of variablesPropias(b)) if (!donde.has(v)) donde.set(v, nombreDePagina);
  }
  return (v) => donde.get(v) ?? null;
}
