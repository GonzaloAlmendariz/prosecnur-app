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
 * principal y dos secundarios; cuatro: dos por dos; más: la vista general de la página con ellos encendidos).
 *
 * Archivo puro: lo prueba `grabarPaso.test.ts`.
 */

import { MAX_ENTRADAS } from "../modelo/composiciones";
import { encaja, MAQUETAS_DE_LAMINA, partirEscalasLargas, PREGUNTAS_POR_LAMINA } from "../modelo/maquetas";
import { entradaDe, escenaEnBlanco, recomponer } from "../modelo/operacionesDeEscenas";
import { pasoNuevo } from "../modelo/operacionesDeRecorridos";
import type { Bloque, Escena, Filtro, Maqueta, Pagina, Paso, Tablero } from "../modelo/tipos";
import { laminaDePartida, titularDePartida, type DatosParaProponer } from "./laminasDePartida";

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

/** El filtro de la vista que puede ir en una escena: solo los cortes declarados, hasta dos (y dos si se cruzan). */
export function filtroQueSeGraba(t: Pick<Tablero, "cortes">, filtro: readonly Filtro[]): Filtro[] {
  const declarados = filtro.filter((f) => t.cortes.variables.includes(f.variable)).map((f) => ({ variable: f.variable, codigo: f.codigo }));
  return declarados.slice(0, t.cortes.cruzar_dos ? 2 : 1);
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
  const titular = bloques.length === 1 ? titularDePartida(t, pasoNuevo("", "grafico", { pagina: pagina.id, foco: bloques[0].id, filtro: estado.filtro }), datos) : pagina.nombre.trim();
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
