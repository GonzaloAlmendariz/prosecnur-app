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
 * Archivo puro: lo prueba `grabarPaso.test.ts`.
 */

import { encaja, MAQUETAS_DE_LAMINA, partirEscalasLargas } from "../modelo/maquetas";
import type { Bloque, Filtro, Maqueta, Pagina, Paso, Tablero } from "../modelo/tipos";
import { laminaDePartida, type DatosParaProponer } from "./laminasDePartida";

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
  t: Pick<Tablero, "paginas" | "cortes" | "identidad" | "rotulos">,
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
