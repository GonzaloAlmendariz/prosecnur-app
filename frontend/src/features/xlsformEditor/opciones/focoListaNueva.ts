// Una lista creada desde la ficha de la pregunta abre en "Listas de opciones" con el cursor en el texto de su
// primera opción, como "Nueva lista" de la propia pestaña (E2). Lo pide la ficha con el código de la lista y lo toma
// la pestaña cuando esa lista queda a la vista.

let pendiente: string | null = null;

export function pedirFocoListaNueva(lista: string): void {
  pendiente = lista;
}

/** true una sola vez, para la lista que lo pidió. */
export function tomarFocoListaNueva(lista: string): boolean {
  if (pendiente !== lista) return false;
  pendiente = null;
  return true;
}
