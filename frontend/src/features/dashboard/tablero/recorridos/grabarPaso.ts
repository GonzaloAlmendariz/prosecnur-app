/**
 * "Grabar paso" desde Diseño o Vista previa (prototipo aprobado, `recorridos.js`, `R.grabar`;
 * capturas `22-v14-rec-barra-diseno`, `22-v14-rec-barra-vista-previa`, `22-v18-rec2-x11-aviso`):
 * lo que se ve ahora (la página, su filtro y el bloque elegido) pasa a ser una lámina del
 * recorrido abierto por última vez, al final.
 *
 * La maqueta sale del bloque: un mapa va en "Mapa con hallazgo", una fila de cifras en "Tres
 * cifras", una cifra o un hallazgo en "Cifra grande" y un gráfico en "Gráfico a toda lámina".
 * Sin bloque elegido se toma el primer gráfico de la página; una página sin bloques que
 * calcen da un separador con su nombre. Una escala de más de diez preguntas se parte en dos
 * láminas (W21).
 *
 * "Grabar escena" (recorridos por escenas, `escenasGrabadas`): con uno o varios bloques elegidos, la escena lleva
 * esos bloques en la composición de partida de su número (uno: gráfico y texto; dos: lado a lado; tres: uno
 * principal y dos secundarios; cuatro: dos por dos; más: la vista general de la página con ellos encendidos). El
 * titular de dos o tres bloques nombra sus preguntas ("Sexo y nivel educativo"); el nombre de la página solo va con
 * cuatro o más, o si los nombres no caben (K4 de la auditoría: con dos bloques el titular era "Página 1").
 *
 * Archivo puro: lo prueba `grabarPaso.test.ts`.
 */

import { MAX_ENTRADAS } from "../modelo/composiciones";
import { encaja, MAQUETAS_DE_LAMINA, partirEscalasLargas, PREGUNTAS_POR_LAMINA } from "../modelo/maquetas";
import { entradaDe, escenaEnBlanco, recomponer } from "../modelo/operacionesDeEscenas";
import { pasoNuevo } from "../modelo/operacionesDeRecorridos";
import { rotulosDelBloque } from "../modelo/bases";
import type { Bloque, Escena, Filtro, Maqueta, Pagina, Paso, Tablero } from "../modelo/tipos";
import { laminaDePartida, titularDePartida, tituloCortoDelBloque, type DatosParaProponer } from "./laminasDePartida";

/** La maqueta que muestra mejor un bloque, o `null` si ninguna lo muestra. */
export function maquetaParaBloque(b: Bloque): Maqueta | null {
  if (encaja("mapa", b)) return "mapa";
  if (encaja("cifras", b)) return "tres-cifras";
  if (b.tipo === "cifra" || b.tipo === "hallazgo" || b.tipo === "fila_cifras") return encaja("cifra", b) ? "cifra" : null;
  if (encaja("grafico", b)) return "grafico";
  return null;
}

/** El bloque que se graba: el elegido si está en la página, si no el primer gráfico, mapa o cifra de la página. */
export function bloqueQueSeGraba(pagina: Pagina, foco: string | null): Bloque | null {
  const elegido = foco ? pagina.bloques.find((b) => b.id === foco) : undefined;
  if (elegido && maquetaParaBloque(elegido)) return elegido;
  for (const fuente of ["grafico", "mapa", "cifras", "cifra"] as const) {
    const b = pagina.bloques.find((x) => encaja(fuente, x));
    if (b) return b;
  }
  return null;
}

/**
 * Las láminas que deja "Grabar paso" (una, o dos si es una escala larga), sin ids definitivos:
 * `insertarLamina` les da uno libre. `idNuevo` nombra la segunda mitad de una escala partida.
 */
export function pasosGrabados(
  t: Tablero,
  pagina: Pagina,
  filtro: readonly Filtro[],
  foco: string | null,
  datos: DatosParaProponer,
  idNuevo: (p: Paso) => string = () => "",
): Paso[] {
  const bloque = bloqueQueSeGraba(pagina, foco);
  const maqueta: Maqueta = bloque ? maquetaParaBloque(bloque) ?? "separador" : "separador";
  const declarados = filtro.filter((f) => t.cortes.variables.includes(f.variable)).map((f) => ({ variable: f.variable, codigo: f.codigo }));
  const paso = laminaDePartida(t, maqueta, datos, {
    pagina: pagina.id,
    foco: bloque?.id ?? null,
    filtro: MAQUETAS_DE_LAMINA[maqueta].conFiltro ? declarados : [],
    ...(maqueta === "separador" ? { titular: pagina.nombre.trim() } : {}),
  });
  return partirEscalasLargas(t, [paso], idNuevo);
}

/**
 * Dónde entra lo grabado: al final del recorrido, pero antes de su cierre. Las escenas de cierre que lo terminan (la
 * ficha técnica) siguen siendo las últimas; una escena de cierre en medio del recorrido no cuenta.
 */
export function lugarDeLaGrabacion(pasos: readonly Pick<Paso, "maqueta">[]): number {
  let i = pasos.length;
  while (i > 0 && pasos[i - 1].maqueta === "cierre") i -= 1;
  return i;
}

/**
 * Inserta en orden los pasos grabados en el lugar de la grabación (`lugarDeLaGrabacion`). `insertar` pone el paso `k`
 * después de otro (al final con `null`); `mover` lleva un paso a una posición, y solo hace falta cuando el recorrido
 * empieza por su cierre y no hay paso anterior al que seguir.
 */
export function insertarAntesDelCierre<T>(
  doc: T,
  pasosDe: (doc: T) => readonly Pick<Paso, "id" | "maqueta">[],
  nuevos: number,
  insertar: (doc: T, k: number, despuesDe: string | null) => { documento: T; id: string },
  mover: (doc: T, id: string, hacia: number) => T,
): { documento: T; ids: string[] } {
  const lugar = lugarDeLaGrabacion(pasosDe(doc));
  let anterior: string | null = lugar > 0 ? pasosDe(doc)[lugar - 1].id : null;
  const ids: string[] = [];
  for (let k = 0; k < nuevos; k += 1) {
    const r = insertar(doc, k, anterior);
    doc = r.documento;
    // Sin paso anterior el nuevo quedó al final: si hay cierre detrás, va delante de él.
    if (anterior === null && pasosDe(doc).length > 1) doc = mover(doc, r.id, lugar);
    ids.push(r.id);
    anterior = r.id;
  }
  return { documento: doc, ids };
}

/** El filtro de la vista que puede ir en una escena: solo los cortes declarados, hasta dos (y dos si se cruzan). */
export function filtroQueSeGraba(t: Pick<Tablero, "cortes">, filtro: readonly Filtro[]): Filtro[] {
  const declarados = filtro.filter((f) => t.cortes.variables.includes(f.variable)).map((f) => ({ variable: f.variable, codigo: f.codigo }));
  return declarados.slice(0, t.cortes.cruzar_dos ? 2 : 1);
}

/** Largo máximo de un titular hecho con los nombres de los bloques; más largo, va el nombre de la página. */
export const LARGO_DEL_TITULAR_DE_VARIOS = 70;

/** El nombre que sigue a otro en una enumeración: con minúscula inicial, salvo una sigla ("ACNUR", "NSE"). */
function enMedio(nombre: string): string {
  const [primera = "", segunda = ""] = nombre;
  return segunda && segunda === segunda.toLocaleLowerCase("es-PE") ? primera.toLocaleLowerCase("es-PE") + nombre.slice(1) : nombre;
}

/** "A y B", "A, B y C". */
export function enumerar(nombres: readonly string[]): string {
  if (nombres.length <= 1) return nombres[0] ?? "";
  const [primero, ...resto] = nombres;
  const siguientes = resto.map(enMedio);
  return `${[primero, ...siguientes.slice(0, -1)].join(", ")} y ${siguientes[siguientes.length - 1]}`;
}

/** Titular de una escena de varios bloques: sus nombres cortos si son dos o tres y caben; si no, el nombre de la página. */
export function titularDeVarios(t: Tablero, pagina: Pagina, bloques: readonly Bloque[]): string {
  const dePagina = pagina.nombre.trim();
  if (bloques.length > 3) return dePagina;
  const nombres = bloques.map((bloque) => tituloCortoDelBloque({ pagina, bloque }, rotulosDelBloque(t, pagina, bloque)).trim());
  const distintos = [...new Set(nombres.filter(Boolean))];
  if (distintos.length < 2) return distintos[0] || dePagina;
  const titular = enumerar(distintos);
  return titular.length > LARGO_DEL_TITULAR_DE_VARIOS ? dePagina : titular;
}

/** Los bloques que se graban: los elegidos de la página, en el orden de la página; sin ninguno, el primer gráfico. */
export function bloquesQueSeGraban(pagina: Pagina, ids: readonly string[]): Bloque[] {
  const elegidos = pagina.bloques.filter((b) => ids.includes(b.id) && (b.consulta !== null || b.tipo === "ficha_tecnica"));
  if (elegidos.length) return elegidos;
  const uno = bloqueQueSeGraba(pagina, null);
  return uno ? [uno] : [];
}

/**
 * Las escenas que deja "Grabar escena" (una, o dos si es una escala de más de diez preguntas), sin ids
 * definitivos: `insertarEscena` les da uno libre. `idNuevo` nombra la segunda mitad de una escala partida.
 */
export function escenasGrabadas(
  t: Tablero,
  pagina: Pagina,
  filtro: readonly Filtro[],
  ids: readonly string[],
  datos: DatosParaProponer,
  idNuevo: () => string = () => "",
): Escena[] {
  const bloques = bloquesQueSeGraban(pagina, ids);
  if (!bloques.length) return [escenaEnBlanco("", { clase: "separador", encuadre: { pagina: pagina.id, bloques: [], principal: null }, titular: pagina.nombre.trim() })];
  const estado = { filtro: filtroQueSeGraba(t, filtro), resaltada: null, comparar: null, diferencias: null };
  const encuadre = { pagina: pagina.id, bloques: bloques.map((b) => entradaDe(b.id)), principal: null };
  const titular = bloques.length === 1 ? titularDePartida(t, pasoNuevo("", "grafico", { pagina: pagina.id, foco: bloques[0].id, filtro: estado.filtro }), datos) : titularDeVarios(t, pagina, bloques);
  const escena = recomponer(escenaEnBlanco("", { encuadre, composicion: bloques.length > MAX_ENTRADAS ? "pagina" : null, estado, titular }));
  const n = bloques.length === 1 && bloques[0].tipo === "escala" ? (bloques[0].consulta?.variables.length ?? 0) : 0;
  if (n <= PREGUNTAS_POR_LAMINA) return [escena];
  const mitad = Math.ceil(n / 2);
  const parte = (tramo: [number, number], k: number, id: string): Escena => ({
    ...escena,
    id,
    titular: titular ? `${titular} (${k} de 2)` : titular,
    encuadre: { ...escena.encuadre, bloques: [{ ...escena.encuadre.bloques[0], tramo }] },
  });
  return [parte([0, mitad], 1, ""), parte([mitad, n], 2, idNuevo())];
}
