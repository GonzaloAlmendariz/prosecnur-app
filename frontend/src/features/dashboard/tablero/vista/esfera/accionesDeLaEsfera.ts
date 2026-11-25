/**
 * Las herramientas de la esfera sobre un gráfico en foco o en dos gráficos (prototipo aprobado, `acciones.js`, `acciones`):
 * Comparar por, Ver como, Dos gráficos (o Un solo gráfico), Frente al total, Filtro, Resaltar el mayor, Guardar como
 * escena, Quitar la comparación, Volver al total y Escena completa.
 *
 * Todo sale de lo que el foco ya sabe hacer: las fichas del marco (`fichas/modeloDeFichas.ts`, con sus listas y sus causas),
 * "Ver como" del gráfico comparado (`fichas/modeloDeForma.ts`) y las cifras del gráfico para hallar su opción mayor. Una
 * herramienta que no se puede se ve apagada con su causa; no desaparece. La última usada va primero.
 *
 * Archivo puro: no toca nodos ni pide cifras. Lo prueba `accionesDeLaEsfera.test.ts`.
 */

import { conResaltada, limpioDeVivo, sinResaltada, type ResaltadaEnVivo } from "../../modelo/consultasEnVivo";
import type { NivelDePresentar } from "../../modelo/exploracion";
import type { Celda, Resultado } from "../../modelo/tipos";
import { condicionesDeLasFichas, type FichaDeFoco } from "../fichas/modeloDeFichas";
import { eleccionConForma, formasDeLaLista, type EleccionDeForma, type OfertaDeForma } from "../fichas/modeloDeForma";
import type { AccionDelMenu, HechoDelMenu, IconoDelMenu, ModeloDelMenu } from "../opcion/modeloDelMenu";
import type { AccionDeEsfera, IconoDeEsfera } from "./tiposDeLaEsfera";

/** Lo que cambia al elegir una herramienta: hacia ahí viaja. */
export type LugarDelCambio = "comparar" | "filtro" | "total" | "lado" | "forma" | "grafico";
type Rect = { left: number; top: number; right: number; bottom: number };

/** La opción mayor del gráfico, o por qué no la hay. */
export type MayorDelGrafico = { resaltada: ResaltadaEnVivo; etiqueta: string } | { causa: string };

export type EntradaDeAcciones = {
  nivel: NivelDePresentar;
  fichas: readonly FichaDeFoco[];
  hacer: (h: HechoDelMenu) => void;
  /** "Ver como" del gráfico comparado sobre el que se abrió; `null` si no está comparado. */
  forma: { oferta: OfertaDeForma; eleccion: EleccionDeForma | null; elegir: (e: EleccionDeForma | null) => void } | null;
  mayor: MayorDelGrafico;
  /** En dos gráficos, volver a uno solo. */
  unSolo: (() => void) | null;
  escenaCompleta: () => void;
  guardar: { hacer: () => void; causa: string | null };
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
export const CAUSA_NADA_QUE_QUITAR = "No hay comparación, filtro ni resaltado que quitar.";
export const CAUSA_LADO_CON_TARJETA = "Con la tarjeta de diferencias no cabe otro gráfico.";
export const CAUSA_SIN_TRAER = "No hay otro gráfico que traer.";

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

/** La opción con la cifra mayor de un resultado sin partir por grupos (las celdas publicables de la pregunta). */
export function mayorDelResultado(r: Resultado | null): Celda | null {
  if (!r) return null;
  let mejor: Celda | null = null;
  for (const c of r.celdas) {
    if (c.segmento_codigo !== null || c.codigo === null || c.valor === null || c.estado !== "publicable") continue;
    if (!mejor || (mejor.valor !== null && c.valor > mejor.valor)) mejor = c;
  }
  return mejor;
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

  // Ver como: las formas del gráfico comparado
  const f = e.forma;
  const formas = f ? formasDeLaLista(f.oferta) : [];
  lista.push({
    id: "forma",
    rotulo: "Ver como",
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

  // Dos gráficos o uno solo
  if (e.nivel === "dos" && e.unSolo) {
    const uno = e.unSolo;
    lista.push({ id: "dos", rotulo: "Un solo gráfico", icono: "uno", hacer: uno, ...conDestino("grafico") });
  } else {
    const lado = ficha("lado");
    const abre = lado?.lista ?? null;
    lista.push({
      id: "dos",
      rotulo: "Dos gráficos",
      icono: "lado",
      causa: !lado ? CAUSA_LADO_CON_TARJETA : lado.causa,
      ...(abre && !lado?.causa
        ? {
            sub: () => {
              const m = abre();
              const escena = m.grupos.find((g) => g.clave === "escena");
              const otros = m.grupos.find((g) => g.clave === "otros");
              const enEscena = escena ? desdeElMenu({ ...m, grupos: [escena] }, "lado", e.hacer, hacia("grafico")).map((a) => ({ ...a, icono: "grafico" as const })) : [];
              const traibles = otros ? desdeElMenu({ ...m, grupos: [otros] }, "traer", e.hacer, hacia("grafico")).map((a) => ({ ...a, icono: "grafico" as const })) : [];
              return [
                ...enEscena,
                {
                  id: "traer",
                  rotulo: "Traer un gráfico",
                  icono: "traer" as const,
                  causa: traibles.length ? null : (otros?.aviso ?? CAUSA_SIN_TRAER),
                  ...(traibles.length ? { sub: () => traibles } : {}),
                },
              ];
            },
          }
        : {}),
    });
  }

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
  const c = condicionesDeLasFichas(e.fichas);
  if (c?.resaltada) {
    lista.push({ id: "resaltar", rotulo: "Quitar el resaltado", icono: "resaltar", hacer: () => e.hacer({ tipo: "estado", estado: { ...sinResaltada(c), conTotal: c.conTotal } }), ...conDestino("grafico") });
  } else {
    const m = e.mayor;
    lista.push({
      id: "resaltar",
      rotulo: "Resaltar el mayor",
      icono: "resaltar",
      ...("causa" in m || !c
        ? { causa: "causa" in m ? m.causa : CAUSA_SIN_MAYOR }
        : { nombre: `Resaltar el mayor, ${m.etiqueta}`, causa: null, hacer: () => e.hacer({ tipo: "estado", estado: { ...conResaltada(c, m.resaltada), conTotal: c.conTotal } }), ...conDestino("grafico") }),
    });
  }

  // Guardar como escena
  lista.push({ id: "guardar", rotulo: "Guardar como escena", icono: "guardar", causa: e.guardar.causa, hacer: e.guardar.hacer });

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

  // Volver al total: quita comparación, filtro y resaltado de una vez; el gráfico sigue en foco
  const hay = !!c && (c.comparar !== null || c.filtro.length > 0 || !!c.resaltada || c.conTotal === true);
  lista.push({
    id: "alTotal",
    rotulo: "Volver al total",
    icono: "volver",
    causa: hay ? null : CAUSA_NADA_QUE_QUITAR,
    ...(hay && c ? { hacer: () => e.hacer({ tipo: "estado", estado: { ...limpioDeVivo({ ...c, comparar: null, filtro: [], resaltada: null, tarjeta: null }), conTotal: false } }), ...conDestino("grafico") } : {}),
  });

  // Escena completa
  lista.push({ id: "escena", rotulo: "Escena completa", icono: "escena", hacer: e.escenaCompleta });

  const i = e.ultima ? lista.findIndex((a) => a.id === e.ultima) : -1;
  return i > 0 ? [lista[i], ...lista.slice(0, i), ...lista.slice(i + 1)] : lista;
}
