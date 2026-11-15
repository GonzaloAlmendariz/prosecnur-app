// La pregunta elegida a la vista en la lista de Frecuencias y Cruces (H6 de la
// oleada 5): Frecuencias abre en la primera pregunta sustantiva, que puede estar
// varias filas más abajo de lo que la lista muestra. `block: "nearest"` no mueve
// nada si ya se ve. Al montar el salto es inmediato; después, un desplazamiento
// suave salvo con movimiento reducido.

export function opcionesParaLlevarALaVista(alMontar: boolean, movimientoReducido: boolean): ScrollIntoViewOptions {
  return { block: "nearest", inline: "nearest", behavior: alMontar || movimientoReducido ? "auto" : "smooth" };
}

/** Lleva a la vista la fila elegida dentro de `lista`; devuelve si había una. */
export function llevarLaElegidaALaVista(lista: HTMLElement | null, alMontar: boolean, win: Window = window): boolean {
  const fila = lista?.querySelector<HTMLElement>('[aria-current="true"]');
  if (!fila || typeof fila.scrollIntoView !== "function") return false;
  const reducido = win.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  fila.scrollIntoView(opcionesParaLlevarALaVista(alMontar, reducido));
  return true;
}
