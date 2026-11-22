/**
 * Entrega y copiado del visor publicado (plan, etapas E5 y E8).
 *
 * El visor es un paquete estático que se abre en un navegador, sin la app:
 * no puede importar el kit de entregables (`components/entregables`) ni
 * `lib/portapapeles`, y no corre dentro de Electron, que es la causa de esas
 * dos reglas. Por eso este es el único archivo del visor que entrega un PNG
 * con un enlace de descarga y escribe en el portapapeles, y los contratos
 * `entregablesRatchet` y `descargasContrato` lo declaran por su nombre.
 */

/** Descarga el PNG de un bloque o de la página con su nombre de archivo. */
export function entregarPngDelVisor(png: Blob, nombre: string): void {
  const url = URL.createObjectURL(png);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Copia un texto; rechaza si el navegador no lo permite (el panel de vistas lo muestra para copiarlo a mano). */
export async function copiarEnElVisor(texto: string): Promise<void> {
  if (!navigator.clipboard) throw new Error("El navegador no permite copiar.");
  await navigator.clipboard.writeText(texto);
}
