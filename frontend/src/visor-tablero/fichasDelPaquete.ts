/**
 * Las fichas del gráfico en foco en el tablero publicado: las mismas de la app (`vista/fichas/modeloDeFichas.ts`), con lo
 * que el paquete no trae apagado y con su causa. La regla de qué se ofrece es una; el publicado solo agrega la pregunta de
 * si la cifra viaja (`causaDe`), que responde el catálogo del paquete.
 *
 * - Cada acción de una lista que lleva a otro estado se pregunta: si el paquete no lo trae, queda apagada con la causa.
 * - Una pregunta del filtro cuyas opciones están todas apagadas queda apagada con la misma causa.
 * - Una ficha cuya lista no ofrece nada queda apagada con la causa de lo que falta.
 * - "Al lado" trae, en lugar de una pregunta nueva (que pediría cifras al motor), los gráficos de la página de la escena:
 *   viajan con sus cifras. Los de la escena también se preguntan.
 * - Un paquete sin índice no dice qué filtros viajan: no ofrece ninguno.
 * - "Frente al total" pide al motor la raya y la diferencia: no viene en el paquete.
 *
 * Archivo puro: lo prueba `vivoDelPaquete.test.ts`.
 */

import { CATALOGO } from "../features/dashboard/tablero/modelo/catalogo";
import { textosDistintos } from "../features/dashboard/tablero/vista/preguntasParaCortar";
import { claveDeEntrada, resolverEscena, type OpcionesDeEscena } from "../features/dashboard/tablero/escenas/entradas";
import { escenaDelPaso, esEnfocable, type EscenaDelPaso } from "../features/dashboard/tablero/escenas/escenaDelPaso";
import { puedeTraer, type ContextoEnVivo } from "../features/dashboard/tablero/modelo/consultasEnVivo";
import { disposicionAlLado, type Condiciones, type Disposicion } from "../features/dashboard/tablero/modelo/exploracion";
import type { Escena } from "../features/dashboard/tablero/modelo/tipos";
import { CAUSA_SIN_OTRO, sinTarjetaDe, type FichaDeFoco } from "../features/dashboard/tablero/vista/fichas/modeloDeFichas";
import { CAUSA_COMPARACION, CAUSA_CUATRO_GRAFICOS, CAUSA_PAGINA, type AccionDelMenu, type HechoDelMenu, type ModeloDelMenu } from "../features/dashboard/tablero/vista/opcion/modeloDelMenu";
import { tituloEnteroDelBloque } from "./preguntasDelPaquete";
import { CAUSA_FILTRO_PUBLICADO, CAUSA_TOTAL_PUBLICADO, causaDeLaFalta, faltaDeLaEscena, type CatalogoDelPaquete } from "./catalogoDelPaquete";

/** Por qué el paquete no trae lo que hace una acción, o `null` si lo trae. */
export type CausaDelPaquete = (h: HechoDelMenu) => string | null;

/**
 * La pregunta que el publicado hace antes de ofrecer un paso: se arma la escena de ese paso como la arma la app
 * (`escenaDelPaso`, `resolverEscena`) y se pregunta al catálogo si cada grupo de cifras que pide viaja. La raya del total
 * la calcula el motor al pedirla: solo está si el gráfico ya la trae publicada.
 */
export function causaDelPaquete(ctx: ContextoEnVivo, escena: Escena, catalogo: CatalogoDelPaquete, opciones: OpcionesDeEscena, disposicion: Disposicion): CausaDelPaquete {
  return (h) => {
    if (h.tipo !== "estado") return null;
    // Sin índice no se sabe qué filtros viajan: no se ofrece ninguno (revisión metodológica, F9).
    if (catalogo.archivos === null && h.estado.filtro.length > 0) return CAUSA_FILTRO_PUBLICADO;
    const v = escenaDelPaso(ctx, escena, { disposicion: h.disposicion ?? disposicion, condiciones: h.estado, comparacion: null }, 1);
    if (v.paso.condiciones.conTotal && v.totales.some((t) => t.causa === null && !t.siempre)) return CAUSA_TOTAL_PUBLICADO;
    const falta = faltaDeLaEscena(catalogo, resolverEscena(v.tablero, v.recorrido, v.escena, opciones));
    return falta ? causaDeLaFalta(falta) : null;
  };
}

function conLaCausa(a: AccionDelMenu, causaDe: CausaDelPaquete): AccionDelMenu {
  const sub = a.sub?.acciones ? { ...a.sub, acciones: a.sub.acciones.map((x) => conLaCausa(x, causaDe)) } : a.sub;
  if (sub?.acciones?.length && a.causa === null) {
    const libres = sub.acciones.filter((x) => x.causa === null);
    return { ...a, sub, causa: libres.length ? null : (sub.acciones[0].causa ?? null) };
  }
  if (a.causa !== null || a.pulsada || !a.hecho) return sub === a.sub ? a : { ...a, sub };
  return { ...a, sub, causa: causaDe(a.hecho) };
}

/** El modelo de una lista con lo que el paquete no trae apagado. */
export function listaDelPaquete(m: ModeloDelMenu, causaDe: CausaDelPaquete): ModeloDelMenu {
  return { ...m, grupos: m.grupos.map((g) => ({ ...g, ...(g.fichas ? { fichas: g.fichas.map((a) => conLaCausa(a, causaDe)) } : {}), acciones: g.acciones.map((a) => conLaCausa(a, causaDe)) })) };
}

/** La primera causa de una lista sin nada que se pueda elegir; `null` si ofrece algo. */
function causaDeLaLista(m: ModeloDelMenu): string | null {
  const todas = m.grupos.flatMap((g) => [...(g.fichas ?? []), ...g.acciones]);
  if (todas.some((a) => a.causa === null && (a.hecho || a.sub))) return null;
  return todas.find((a) => a.causa !== null)?.causa ?? m.grupos.find((g) => g.aviso)?.aviso ?? null;
}

export type EntradaDeFichasDelPaquete = {
  ctx: ContextoEnVivo;
  /** La escena del guion. */
  escena: Escena;
  vista: EscenaDelPaso;
  causaDe: CausaDelPaquete;
};

/** "Otros gráficos" de "Al lado": los de la página de la escena que no están en ella, cada uno con su gráfico al lado. */
function traiblesDeLaPagina({ ctx, escena, vista, causaDe }: EntradaDeFichasDelPaquete): AccionDelMenu[] {
  const d = vista.paso.disposicion;
  const pagina = ctx.tablero.paginas.find((p) => p.id === vista.completa.escena.encuadre.pagina);
  if (!pagina) return [];
  const enEscena = new Set(vista.completa.escena.encuadre.bloques.map((x) => x.bloque));
  const c: Condiciones = sinTarjetaDe(vista.paso.condiciones, escena);
  const bloques = pagina.bloques.filter((b) => !enEscena.has(b.id) && esEnfocable(b, { forma: null }) && b.consulta?.variables[0]);
  // Dos gráficos de la página con el mismo nombre se distinguen por su título entero y, si también se repite (la misma
  // pregunta en barras y en dona), por su forma.
  const cortos = bloques.map((b) => ctx.nombreDe(b, pagina));
  const enteros = bloques.map((b, i) => (cortos.filter((x) => x === cortos[i]).length > 1 ? tituloEnteroDelBloque(ctx.tablero, b, pagina) : cortos[i]));
  const nombres = textosDistintos(enteros);
  const repetido = (n: string) => nombres.filter((x) => x === n).length > 1;
  return bloques
    .map((b, i) => {
      // El gráfico de la página entra con su id: se dibuja con las cifras que su página publicó (`ubicar` lo halla primero
      // en la página). La pregunta solo nombra el paso.
      const condiciones: Condiciones = { ...c, traidos: [...c.traidos, { id: b.id, variable: b.consulta?.variables[0] ?? "" }] };
      const hecho: HechoDelMenu = { tipo: "estado", estado: condiciones, disposicion: disposicionAlLado(d, claveDeEntrada({ bloque: b.id, lado: null })) };
      const texto = repetido(nombres[i]) ? `${nombres[i]} (${CATALOGO[b.tipo].nombre.toLocaleLowerCase("es")})` : nombres[i];
      return { clave: `pag:${b.id}`, texto, causa: causaDe(hecho), hecho };
    });
}

export function fichasDelPaquete(fichas: readonly FichaDeFoco[], e: EntradaDeFichasDelPaquete): FichaDeFoco[] {
  return fichas.map((f): FichaDeFoco => {
    if (f.clave === "total") {
      // La raya y la diferencia con el total las calcula el motor al pedirlas: el paquete no las trae.
      return f.llena || f.causa !== null ? f : { ...f, causa: CAUSA_TOTAL_PUBLICADO };
    }
    if (f.clave === "lado" && f.lista) {
      const deLaApp = f.lista;
      const traer = puedeTraer(e.vista.completa.escena);
      const aviso = traer === "lleno" ? CAUSA_CUATRO_GRAFICOS : traer === "pagina" ? CAUSA_PAGINA : traer === "comparacion" ? CAUSA_COMPARACION : null;
      const lista = (): ModeloDelMenu => {
        const m = deLaApp();
        // Los gráficos de la escena también se preguntan: con este filtro pueden no viajar.
        const escena = listaDelPaquete({ ...m, grupos: m.grupos.filter((g) => g.clave === "escena") }, e.causaDe).grupos;
        const traibles = aviso ? [] : traiblesDeLaPagina(e);
        const otros = { clave: "otros", rotulo: escena.length ? "Otros gráficos" : undefined, aviso, acciones: traibles };
        return { ...m, grupos: [...escena, ...(traibles.length || aviso ? [otros] : [])] };
      };
      const m = lista();
      const vacia = m.grupos.every((g) => !g.acciones.length && !g.aviso);
      const causa = f.causa ?? (vacia ? CAUSA_SIN_OTRO : causaDeLaLista(m));
      return { ...f, lista, causa };
    }
    if (!f.lista) return f;
    const deLaApp = f.lista;
    const lista = () => listaDelPaquete(deLaApp(), e.causaDe);
    return { ...f, lista, causa: f.causa ?? (f.llena ? null : causaDeLaLista(lista())) };
  });
}

