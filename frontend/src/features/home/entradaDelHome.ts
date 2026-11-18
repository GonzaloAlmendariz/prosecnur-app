// Memoria de sesión del movimiento del Home (18 nov 2026).
//
// La primera vez que se abre el Home de un proyecto en la sesión, la pantalla se presenta (tarjetas en capas). Al
// volver de un módulo la presentación no se repite: la transición de vista ya trae la tarjeta de vuelta y solo se
// mueve lo que cambió mientras se trabajaba. Aquí vive lo que el Home recuerda para decidir eso:
// - qué proyectos ya se presentaron (entrada "primera" o "vuelta");
// - la última cifra principal que mostró cada tarjeta, para que la que cambió dé una pulsación al volver.
//
// Consultar y registrar van separados a propósito: la consulta es pura y se puede llamar en el render (React la
// repite en modo estricto), y el registro va en un efecto, donde repetirlo no cambia nada.

export type EntradaDelHome = "primera" | "vuelta";

const proyectosPresentados = new Set<string>();
const cifrasMostradas = new Map<string, string>();

/** "primera" si el Home de este proyecto aún no se presentó en la sesión; "vuelta" si ya. No registra nada. */
export function consultarEntrada(proyecto: string): EntradaDelHome {
  return proyectosPresentados.has(proyecto) ? "vuelta" : "primera";
}

/** Anota que el Home de este proyecto ya se presentó. */
export function registrarEntrada(proyecto: string): void {
  proyectosPresentados.add(proyecto);
}

/**
 * Si la tarjeta debe pulsar: solo cuando ya mostró una cifra en la sesión y la de ahora es otra. La primera vez no
 * hay con qué comparar y no pulsa. No registra nada.
 */
export function cifraCambio(clave: string, valor: string): boolean {
  const anterior = cifrasMostradas.get(clave);
  return anterior !== undefined && anterior !== valor;
}

/** Anota la cifra que la tarjeta muestra ahora. */
export function registrarCifra(clave: string, valor: string): void {
  cifrasMostradas.set(clave, valor);
}

/** La identidad del proyecto con que el Home recuerda (la misma que usa "desde tu última apertura"). */
export function identidadDelProyecto(proyecto: { project_file?: string | null; name?: string | null }): string {
  return proyecto.project_file || proyecto.name || "";
}

/** Vacía la memoria (tests). */
export function olvidarEntradasDelHome(): void {
  proyectosPresentados.clear();
  cifrasMostradas.clear();
}
