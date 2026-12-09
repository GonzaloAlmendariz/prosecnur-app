// Una pregunta o nota recién creada abre su ficha con el cursor en el texto: nace vacía y es lo primero que se
// escribe (lámina "Departamento" de la Sesión 1). Lo pide addQuestion con el código nuevo y lo toma la ficha al
// mostrar esa fila; elegir una fila existente no mueve el foco.

let pendiente: string | null = null;

export function pedirFocoAlCrear(nombre: string): void {
  pendiente = nombre;
}

/** true una sola vez, para la fila que lo pidió. */
export function tomarFocoAlCrear(nombre: string): boolean {
  if (pendiente !== nombre) return false;
  pendiente = null;
  return true;
}

// Duplicar, eliminar o llevar a otra sección desde la ficha desmonta el botón pulsado y el foco caía al cuerpo de la
// página: las flechas dejaban de recorrer la Estructura. La ficha lo pide y la Estructura pone el foco en la fila
// elegida, solo si el foco quedó perdido. El pedido vale un segundo: uno que no se usó no mueve el foco más tarde.
let focoEstructura = 0;

export function pedirFocoEnEstructura(): void {
  focoEstructura = Date.now();
}

export function hayFocoEnEstructuraPedido(): boolean {
  return focoEstructura > 0 && Date.now() - focoEstructura < 1000;
}

/** Cumple el pedido: deja de valer. */
export function tomarFocoEnEstructura(): void {
  focoEstructura = 0;
}

/** Pone el cursor en el primer texto con formato dentro de `caja`. */
export function enfocarTexto(caja: HTMLElement | null): void {
  caja?.querySelector<HTMLElement>(".pulso-md-editor")?.focus();
}

/** Pone el cursor en el primer campo de texto de `caja` con su contenido seleccionado: una sección nace con
 * "Nueva sección" y lo que se escribe lo reemplaza. */
export function enfocarYSeleccionar(caja: HTMLElement | null): void {
  const campo = caja?.querySelector<HTMLInputElement | HTMLTextAreaElement>("textarea, input[type=text], input:not([type])");
  campo?.focus();
  campo?.select();
}
