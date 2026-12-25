// El archivo elegido en "Cambiar la fuente" que se compara en "Actualizar" antes de reemplazar las respuestas de la base.
let archivo: File | null = null;

export function dejarArchivoPorComparar(nuevo: File): void {
  archivo = nuevo;
}

/** Lo entrega una sola vez. */
export function tomarArchivoPorComparar(): File | null {
  const tomado = archivo;
  archivo = null;
  return tomado;
}

/** Un ZIP se abre al cargarlo: no se puede comparar antes. */
export function sePuedeComparar(nuevo: File): boolean {
  return !/\.zip$/i.test(nuevo.name);
}
