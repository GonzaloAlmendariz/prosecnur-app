// La clave que une una barra de la lámina con su celda en la tabla de variables. Sale de los identificadores del plan
// (la pregunta, o el tema y su público), nunca de los rótulos. El motor los envía en cada fila
// (graficos_maqueta_cifras.R): en una barra por pregunta, `id` es la referencia; entre públicos y entre grupos,
// `grupo_id` es el tema o la pregunta e `id` termina en el público o el grupo ("tema_1__3__estudiantes").

export type FilaConId = { id?: string; grupoId?: string | null };

export const claveDePregunta = (bloque: number, ref: string): string => `${bloque}|${ref}`;
export const claveDePar = (bloque: number, grupo: string, parte: string): string => `${bloque}|${grupo}|${parte}`;

/** El público o el grupo de una fila con `grupoId`. */
export function parteDeFila(f: FilaConId): string {
  const id = f.id ?? "";
  return f.grupoId && id.startsWith(`${f.grupoId}__`) ? id.slice(f.grupoId.length + 2).replace(/^\d+__/, "") : id;
}

export const bloqueDeClave = (clave: string | null): number | null => (clave === null ? null : Number(clave.slice(0, clave.indexOf("|"))));

export const claveDeBarra = (bloque: number, f: FilaConId): string =>
  f.grupoId ? claveDePar(bloque, f.grupoId, parteDeFila(f)) : claveDePregunta(bloque, f.id ?? "");
