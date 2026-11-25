/**
 * Las herramientas de la esfera sobre un gráfico en foco o en dos gráficos (prototipo aprobado, `acciones.js`, `acciones`):
 * Comparar por, Forma, Dos gráficos (o Un solo gráfico, y en su segundo nivel el mismo gráfico comparado), Reparto,
 * Frente al total, Filtro, Resaltar el mayor, Ordenar, Diferencias, Guardar como escena, Quitar la comparación, Volver
 * al total y Escena completa.
 *
 * Todo sale de lo que el foco ya sabe hacer: las fichas del marco (`fichas/modeloDeFichas.ts`, con sus listas y sus causas),
 * "Ver como" del gráfico comparado (`fichas/modeloDeForma.ts`) y las cifras del gráfico para hallar su opción mayor. Una
 * herramienta que no se puede se ve apagada con su causa; no desaparece. La última usada va primero.
 *
 * "Resaltar el mayor" usa la regla de la cifra de la app (`bloques/opcionDeLaCifra.ts`, `masFrecuenteDelTotal`): la
 * opción con más casos entre las que son respuesta, sin las no sustantivas, con la protección del tablero y, en un
 * empate, la primera del cuestionario. Si alguna opción sin cifra podría superarla, se apaga con la causa de la cifra.
 * En un gráfico comparado se decide sobre el total y lo dice el rótulo. Solo se resalta una fila que se dibuja: si la
 * mayor quedó dentro de "Otros" (una suma de opciones, no una opción), se apaga con su causa.
 *
 * Archivo puro: no toca nodos ni pide cifras. Lo prueba `accionesDeLaEsfera.test.ts`.
 */

import { filasDeBarras } from "../../bloques/Barras";
import { situacionDelResultado } from "../../bloques/causas";
import { NOMBRE_DEL_REPARTO, REPARTOS, type Reparto } from "../../bloques/comparado/reparto/reparto";
import { filasConGrupos, ID_OTROS } from "../../bloques/grupos";
import { CAUSA_SIN_RESPUESTAS, masFrecuenteDelTotal } from "../../bloques/opcionDeLaCifra";
import type { ContextoDeBloque } from "../../modelo/contratoVista";
import { conOrden, conResaltada, sinResaltada, type ResaltadaEnVivo } from "../../modelo/consultasEnVivo";
import { CAUSA_GEMELO_SIN_PREGUNTA, condicionesAlTotal, hayAlgoQueQuitar, type NivelDePresentar } from "../../modelo/exploracion";
import type { Bloque, Celda, Resultado } from "../../modelo/tipos";
import { condicionesDeLasFichas, type FichaDeFoco } from "../fichas/modeloDeFichas";
import { eleccionConForma, formasDeLaLista, type EleccionDeForma, type OfertaDeForma } from "../fichas/modeloDeForma";
import type { AccionDelMenu, HechoDelMenu, IconoDelMenu, ModeloDelMenu } from "../opcion/modeloDelMenu";
import type { AccionDeEsfera, IconoDeEsfera } from "./tiposDeLaEsfera";

/** Lo que cambia al elegir una herramienta: hacia ahí viaja. */
export type LugarDelCambio = "comparar" | "filtro" | "total" | "lado" | "forma" | "grafico";
type Rect = { left: number; top: number; right: number; bottom: number };

/** La opción mayor del gráfico, o por qué no la hay. `delTotal`: el gráfico está comparado y la mayor es la del total. */
export type MayorDelGrafico = { resaltada: ResaltadaEnVivo; etiqueta: string; delTotal?: boolean } | { causa: string };

/** El reparto entre gráfico y tabla del gráfico sobre el que se abrió. */
export type RepartoDeLaEsfera = { pedido: Reparto | null; motivo: string | null; elegir: (r: Reparto) => void };

/** La tarjeta de diferencias de la opción mayor (o de la resaltada): abrirla, cerrarla o por qué no. */
export type DiferenciasDeLaEsfera = { abierta: boolean; hacer: (() => void) | null; causa: string | null };

export type EntradaDeAcciones = {
  nivel: NivelDePresentar;
  fichas: readonly FichaDeFoco[];
  hacer: (h: HechoDelMenu) => void;
  /** "Ver como" del gráfico comparado sobre el que se abrió; `null` si no está comparado. */
  forma: { oferta: OfertaDeForma; eleccion: EleccionDeForma | null; elegir: (e: EleccionDeForma | null) => void } | null;
  mayor: MayorDelGrafico;
  /** La clave del gráfico sobre el que se abrió (para el mismo gráfico comparado y para volver a uno solo). */
  clave?: string | null;
  /** La pregunta con que compara la escena del guion (el gemelo también sirve con ella), o `null`. */
  comparaLaEscena?: string | null;
  /** Por qué el gráfico no se ordena (`escenas/ordenEnVivo.ts`); `null` si se ordena. Sin dato, no se ordena. */
  causaSinOrdenar?: string | null;
  /** El reparto del gráfico comparado; `null` o ausente si no está comparado. */
  reparto?: RepartoDeLaEsfera | null;
  /** La tarjeta de diferencias; ausente, apagada. */
  diferencias?: DiferenciasDeLaEsfera | null;
  /** En dos gráficos, volver a uno solo. */
  unSolo: (() => void) | null;
  escenaCompleta: () => void;
  /** Guardar lo que se ve como escena, con su nombre; `null` donde no se guarda (el tablero publicado). */
  guardar: { rotulo: string; hacer: () => void; causa: string | null } | null;
  /** Dónde queda en pantalla lo que cambia (para el viaje de la herramienta elegida). */
  lugarDe?: (l: LugarDelCambio) => Rect | null;
  /** La última herramienta usada: va primero. */
  ultima?: string | null;
};

export const CAUSA_SIN_COMPARACION_FORMA = "Sin comparación no hay otra forma.";
export const CAUSA_UNA_FORMA = "Solo tiene una forma.";
export const CAUSA_SIN_MAYOR = "Este gráfico no tiene una opción mayor.";
export const CAUSA_UNA_RESPUESTA = "Tiene una sola respuesta.";
export const CAUSA_CIFRAS_EN_CAMINO = "Las cifras del gráfico todavía no llegan.";
export const CAUSA_NADA_QUE_QUITAR = "No hay comparación, filtro, resaltado ni orden que quitar.";
export const CAUSA_LADO_CON_TARJETA = "Con la tarjeta de diferencias no cabe otro gráfico.";
export const CAUSA_SIN_TRAER = "No hay otro gráfico que traer.";
export const CAUSA_MAYOR_EN_OTROS = "La opción con más casos está dentro de Otros.";
export const CAUSA_MAYOR_SIN_DIBUJAR = "La opción con más casos no está entre las filas del gráfico.";
export const CAUSA_SIN_REPARTO = "Sin comparación no hay tabla al lado.";
export const CAUSA_DIFERENCIAS_SIN_DATO = "Este gráfico no tiene diferencias que mostrar.";

/** Rótulos que cambian con el estado. */
export const ROTULO_ORDENAR = "Ordenar";
export const ROTULO_ORDEN_ORIGINAL = "Orden original";
export const ROTULO_MAYOR = "Resaltar el mayor";
export const ROTULO_MAYOR_DEL_TOTAL = "Resaltar el mayor del total";
export const ROTULO_GEMELO = "Mismo gráfico comparado";

const ICONO_DEL_MENU: Readonly<Record<IconoDelMenu, IconoDeEsfera>> = {
  foco: "escena",
  comparar: "comparar",
  total: "total",
  otra: "comparar",
  filtro: "filtro",
  resaltar: "resaltar",
  grafico: "grafico",
  base: "punto",
  guardar: "guardar",
  quitar: "quitar",
};

/** Medidas que dicen opciones de una pregunta (las que tienen una mayor). */
const CON_OPCIONES = new Set(["frecuencia", "multiple"]);
/** Tipos cuyas filas son las de `filasDeBarras` (orden y recorte de "primeras"); los demás, las opciones con "Otros". */
const FILAS_DE_BARRAS = new Set<string>(["barras", "multiple", "ranking", "tabla"]);

/** Las filas que dibuja un gráfico con este resultado: sus opciones, con "Otros" y el recorte del formato. */
export function filasDibujadas(bloque: Bloque, r: Resultado): Celda[] {
  return FILAS_DE_BARRAS.has(bloque.tipo) ? filasDeBarras(bloque, r, situacionDelResultado(r)) : filasConGrupos(r).opciones;
}

/**
 * La opción que resalta "Resaltar el mayor": la de la cifra de la app (`masFrecuenteDelTotal`) sobre el resultado del
 * gráfico (comparado, el de su total), si se dibuja como fila. `bloque`: con el que se dibuja (sus filas); `id`: el de la
 * entrada, que es el que se resalta. Elige entre lo publicado: no calcula ninguna cifra.
 */
export function mayorDelGrafico(r: Resultado, bloque: Bloque | null, id: string, contexto: Pick<ContextoDeBloque, "minimo" | "listas">, delTotal = false): MayorDelGrafico {
  if (!CON_OPCIONES.has(r.medida)) return { causa: CAUSA_SIN_MAYOR };
  if (opcionesDelResultado(r) < 2) return { causa: CAUSA_UNA_RESPUESTA };
  const variable = r.variables[0];
  if (!variable) return { causa: CAUSA_SIN_MAYOR };
  const m = masFrecuenteDelTotal(r, variable, contexto);
  if ("causa" in m) return { causa: m.causa === CAUSA_SIN_RESPUESTAS ? CAUSA_SIN_MAYOR : m.causa };
  const otros = r.grupos.find((g) => g.codigo === ID_OTROS);
  if (otros?.codigos?.includes(m.codigo)) return { causa: CAUSA_MAYOR_EN_OTROS };
  if (bloque && !filasDibujadas(bloque, r).some((c) => c.codigo === m.codigo)) return { causa: CAUSA_MAYOR_SIN_DIBUJAR };
  const etiqueta = r.celdas.find((c) => c.codigo === m.codigo && c.segmento_codigo === null)?.etiqueta || m.codigo;
  return { resaltada: { bloque: id, variable, codigo: m.codigo }, etiqueta, ...(delTotal ? { delTotal: true } : {}) };
}

/** Cuántas opciones publicables tiene un resultado (para decir "Tiene una sola respuesta"). */
export const opcionesDelResultado = (r: Resultado | null): number => (r ? r.celdas.filter((c) => c.segmento_codigo === null && c.codigo !== null && c.estado === "publicable").length : 0);

/** La lista de una ficha o de un menú, como herramientas del nivel siguiente. */
export function desdeElMenu(modelo: ModeloDelMenu, prefijo: string, hacer: (h: HechoDelMenu) => void, destino?: AccionDeEsfera["destino"]): AccionDeEsfera[] {
  const una = (a: AccionDelMenu, k: string): AccionDeEsfera => {
    const sub = a.sub;
    return {
      id: `${k}:${a.clave}`,
      rotulo: a.texto,
      ...(a.icono ? { icono: ICONO_DEL_MENU[a.icono] } : {}),
      causa: a.pulsada ? null : a.causa,
      ...(a.pulsada !== undefined ? { marcada: a.pulsada } : {}),
      ...(sub ? { sub: () => (sub.acciones ?? []).map((x) => una(x, `${k}:${a.clave}`)) } : {}),
      ...(a.hecho ? { hacer: () => hacer(a.hecho as HechoDelMenu) } : {}),
      ...(destino ? { destino } : {}),
    };
  };
  return modelo.grupos.flatMap((g) => [...(g.fichas ?? []), ...g.acciones].map((a) => una(a, `${prefijo}:${g.clave}`)));
}

/** Herramientas de primer nivel, en el orden del prototipo; la última usada, primera. */
export function accionesDeLaEsfera(e: EntradaDeAcciones): AccionDeEsfera[] {
  const ficha = (clave: string) => e.fichas.find((f) => f.clave === clave) ?? null;
  const hacia = (l: LugarDelCambio) => (e.lugarDe ? () => e.lugarDe?.(l) ?? null : undefined);
  const lista: AccionDeEsfera[] = [];
  const conDestino = (l: LugarDelCambio) => {
    const d = hacia(l);
    return d ? { destino: d } : {};
  };

  // Comparar por
  const comparar = ficha("comparar");
  if (comparar) {
    const abre = comparar.lista;
    lista.push({
      id: "comparar",
      rotulo: "Comparar por",
      icono: "comparar",
      nombre: comparar.valor ? `Comparar por, ahora ${comparar.valor.charAt(0).toLocaleLowerCase("es")}${comparar.valor.slice(1)}` : undefined,
      causa: comparar.llena ? null : comparar.causa,
      ...(abre ? { sub: () => desdeElMenu(abre(), "comparar", e.hacer, hacia("comparar")) } : {}),
    });
  }

  // Forma: las formas del gráfico comparado
  const f = e.forma;
  const formas = f ? formasDeLaLista(f.oferta) : [];
  lista.push({
    id: "forma",
    rotulo: "Forma",
    icono: "forma",
    ...(f ? { mini: f.oferta.dibujada } : {}),
    causa: !f ? CAUSA_SIN_COMPARACION_FORMA : formas.length < 2 ? CAUSA_UNA_FORMA : null,
    ...(f && formas.length >= 2
      ? {
          sub: () =>
            formas.map((x) => ({
              id: `forma:${x.forma}`,
              rotulo: x.nombre,
              mini: x.forma,
              marcada: x.marcada,
              causa: x.marcada ? null : x.causa,
              hacer: () => f.elegir(eleccionConForma(f.eleccion, f.oferta.variable, x)),
              ...conDestino("grafico"),
            })),
        }
      : {}),
  });

  // Dos gráficos o uno solo; en su segundo nivel, el mismo gráfico comparado
  const c = condicionesDeLasFichas(e.fichas);
  const clave = e.clave ?? null;
  if (e.nivel === "dos" && e.unSolo) {
    const uno = e.unSolo;
    lista.push({ id: "dos", rotulo: "Un solo gráfico", icono: "uno", hacer: uno, ...conDestino("grafico") });
  } else {
    const lado = ficha("lado");
    const abre = lado && !lado.causa ? lado.lista : null;
    // Con la pregunta que se compara en vivo o, si no, con la de la escena (la condición la lleva para que el paso la tenga).
    const porGemelo = c?.comparar ?? e.comparaLaEscena ?? null;
    const gemelo: AccionDeEsfera = {
      id: "gemelo",
      rotulo: ROTULO_GEMELO,
      icono: "comparar",
      causa: c && porGemelo && clave ? null : CAUSA_GEMELO_SIN_PREGUNTA,
      ...(c && porGemelo && clave ? { hacer: () => e.hacer({ tipo: "estado", estado: { ...c, comparar: porGemelo, tarjeta: null }, disposicion: { tipo: "gemelo", clave } }), ...conDestino("grafico") } : {}),
    };
    const conGemelo = !gemelo.causa;
    lista.push({
      id: "dos",
      rotulo: "Dos gráficos",
      icono: "lado",
      causa: !lado ? CAUSA_LADO_CON_TARJETA : abre || conGemelo ? null : lado.causa,
      ...(lado && (abre || conGemelo)
        ? {
            sub: () => {
              const m = abre ? abre() : null;
              const escena = m?.grupos.find((g) => g.clave === "escena");
              const otros = m?.grupos.find((g) => g.clave === "otros");
              const enEscena = m && escena ? desdeElMenu({ ...m, grupos: [escena] }, "lado", e.hacer, hacia("grafico")).map((a) => ({ ...a, icono: "grafico" as const })) : [];
              const traibles = m && otros ? desdeElMenu({ ...m, grupos: [otros] }, "traer", e.hacer, hacia("grafico")).map((a) => ({ ...a, icono: "grafico" as const })) : [];
              return [
                gemelo,
                ...enEscena,
                {
                  id: "traer",
                  rotulo: "Traer un gráfico",
                  icono: "traer" as const,
                  causa: traibles.length ? null : (otros?.aviso ?? (abre ? CAUSA_SIN_TRAER : lado.causa)),
                  ...(traibles.length ? { sub: () => traibles } : {}),
                },
              ];
            },
          }
        : {}),
    });
  }

  // Reparto entre gráfico y tabla (no pide cifras: solo cuánto sitio tiene cada uno)
  const r = e.reparto ?? null;
  lista.push({
    id: "reparto",
    rotulo: "Reparto",
    icono: "reparto",
    causa: r ? r.motivo : CAUSA_SIN_REPARTO,
    ...(r && !r.motivo
      ? {
          sub: () =>
            REPARTOS.map((x): AccionDeEsfera => ({
              id: `reparto:${x}`,
              rotulo: NOMBRE_DEL_REPARTO[x],
              icono: x === "tabla" ? "tabla" : x === "grafico" ? "grafico" : "reparto",
              marcada: (r.pedido ?? "ambos") === x,
              causa: null,
              hacer: () => r.elegir(x),
              ...conDestino("grafico"),
            })),
        }
      : {}),
  });

  // Frente al total
  const total = ficha("total");
  if (total) {
    const hecho = total.hecho;
    lista.push({
      id: "total",
      rotulo: total.llena ? "Quitar el total" : "Frente al total",
      icono: "total",
      causa: total.llena ? null : total.causa,
      ...(hecho ? { hacer: () => e.hacer(hecho) } : {}),
      ...conDestino("total"),
    });
  }

  // Filtro: los puestos (cambiar o quitar) y el lugar del siguiente
  const puestos = e.fichas.filter((x) => x.clave.startsWith("filtro:"));
  const libre = ficha("filtro") ?? ficha("otro-filtro");
  const subDelLibre = (): AccionDeEsfera[] => (libre?.lista && !libre.causa ? desdeElMenu(libre.lista(), "filtro", e.hacer, hacia("filtro")).map((a) => ({ ...a, icono: a.icono ?? "filtro" })) : []);
  if (puestos.length || libre) {
    const sub = (): AccionDeEsfera[] => {
      if (!puestos.length) return subDelLibre();
      const dePuestos = puestos.map((p): AccionDeEsfera => {
        const abre = p.lista;
        return {
          id: p.clave,
          rotulo: p.valor ?? p.rotulo,
          icono: "filtro",
          causa: p.causa,
          ...(abre && !p.causa ? { sub: () => desdeElMenu(abre(), p.clave, e.hacer, hacia("filtro")) } : {}),
        };
      });
      return libre ? [...dePuestos, { id: "otro-filtro", rotulo: "Otro filtro", icono: "filtro", causa: libre.causa, ...(libre.causa ? {} : { sub: subDelLibre }) }] : dePuestos;
    };
    lista.push({ id: "filtro", rotulo: "Filtro", icono: "filtro", causa: puestos.length ? null : (libre?.causa ?? null), sub });
  }

  // Resaltar el mayor (o quitar el resaltado)
  if (c?.resaltada) {
    lista.push({ id: "resaltar", rotulo: "Quitar el resaltado", icono: "resaltar", hacer: () => e.hacer({ tipo: "estado", estado: { ...sinResaltada(c), conTotal: c.conTotal } }), ...conDestino("grafico") });
  } else {
    const m = e.mayor;
    const rotulo = "causa" in m || !m.delTotal ? ROTULO_MAYOR : ROTULO_MAYOR_DEL_TOTAL;
    lista.push({
      id: "resaltar",
      rotulo,
      icono: "resaltar",
      ...("causa" in m || !c
        ? { causa: "causa" in m ? m.causa : CAUSA_SIN_MAYOR }
        : { nombre: `${rotulo}, ${m.etiqueta}`, causa: null, hacer: () => e.hacer({ tipo: "estado", estado: { ...conResaltada(c, m.resaltada), conTotal: c.conTotal } }), ...conDestino("grafico") }),
    });
  }

  // Ordenar de mayor a menor, u Orden original (no pide cifras)
  if (c?.orden) {
    lista.push({ id: "ordenar", rotulo: ROTULO_ORDEN_ORIGINAL, icono: "ordenar", causa: null, hacer: () => e.hacer({ tipo: "estado", estado: { ...conOrden(c, false), conTotal: c.conTotal } }), ...conDestino("grafico") });
  } else {
    const causa = !c ? CAUSA_SIN_MAYOR : e.causaSinOrdenar === undefined ? CAUSA_SIN_MAYOR : e.causaSinOrdenar;
    lista.push({
      id: "ordenar",
      rotulo: ROTULO_ORDENAR,
      icono: "ordenar",
      causa,
      ...(c && causa === null ? { hacer: () => e.hacer({ tipo: "estado", estado: { ...conOrden(c, true), conTotal: c.conTotal } }), ...conDestino("grafico") } : {}),
    });
  }

  // Diferencias: la tarjeta de la opción mayor o de la resaltada
  const dif = e.diferencias ?? null;
  lista.push({
    id: "diferencias",
    rotulo: dif?.abierta ? "Cerrar las diferencias" : "Diferencias",
    icono: "diferencias",
    causa: dif ? dif.causa : CAUSA_DIFERENCIAS_SIN_DATO,
    ...(dif?.hacer && !dif.causa ? { hacer: dif.hacer } : {}),
  });

  // Guardar como escena
  if (e.guardar) lista.push({ id: "guardar", rotulo: e.guardar.rotulo, icono: "guardar", causa: e.guardar.causa, hacer: e.guardar.hacer });

  // Quitar la comparación
  if (comparar?.llena && comparar.lista) {
    const quitar = comparar
      .lista()
      .grupos.find((g) => g.clave === "quitar")
      ?.acciones.find((a) => a.clave === "quitar");
    if (quitar) {
      const hecho = quitar.hecho;
      lista.push({ id: "quitar", rotulo: "Quitar la comparación", icono: "quitar", causa: quitar.causa, ...(hecho ? { hacer: () => e.hacer(hecho) } : {}), ...conDestino("comparar") });
    }
  }

  // Volver al total: quita comparación, filtro, resaltado, orden y la raya del total de una vez; en dos gráficos, vuelve a uno
  const hay = !!c && hayAlgoQueQuitar(c);
  lista.push({
    id: "alTotal",
    rotulo: "Volver al total",
    icono: "volver",
    causa: hay ? null : CAUSA_NADA_QUE_QUITAR,
    ...(hay && c
      ? {
          hacer: () => e.hacer({ tipo: "estado", estado: { ...condicionesAlTotal(c), conTotal: false }, ...(e.nivel === "dos" && clave ? { disposicion: { tipo: "foco", clave } } : {}) }),
          ...conDestino("grafico"),
        }
      : {}),
  });

  // Escena completa
  lista.push({ id: "escena", rotulo: "Escena completa", icono: "escena", hacer: e.escenaCompleta });

  const i = e.ultima ? lista.findIndex((a) => a.id === e.ultima) : -1;
  return i > 0 ? [lista[i], ...lista.slice(0, i), ...lista.slice(i + 1)] : lista;
}
