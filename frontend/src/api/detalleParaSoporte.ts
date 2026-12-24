// El detalle técnico de un error que la persona no puede corregir.
//
// El motor responde un mensaje común con una referencia, "(ref. 7F3A21C4)", y el texto técnico aparte. Aquí se guarda
// por referencia mientras la app está abierta: los avisos solo reciben el mensaje, y con la referencia encuentran el
// detalle que se copia para soporte.

export type DetalleTecnico = {
  codigo: string;
  estado: number;
  /** Dirección del pedido sin sus parámetros: pueden llevar datos del estudio. */
  ruta: string;
  tecnico?: string;
  cuando?: Date;
};

const MAXIMO = 30;
const guardados = new Map<string, string>();
const REFERENCIA = /\s*\(ref\.\s*([0-9A-F]{6,})\)/i;

export function referenciaDelError(texto: string): string | null {
  return REFERENCIA.exec(texto)?.[1] ?? null;
}

/** El mensaje sin su referencia, para leerlo. */
export function sinReferencia(texto: string): string {
  return texto.replace(REFERENCIA, "");
}

export function guardarDetalle(mensaje: string, detalle: DetalleTecnico): void {
  const referencia = referenciaDelError(mensaje);
  if (!referencia) return;
  const cuando = detalle.cuando ?? new Date();
  guardados.set(referencia, [
    `Referencia: ${referencia}`,
    `Código: ${detalle.codigo} (HTTP ${detalle.estado})`,
    `Pedido: ${detalle.ruta}`,
    ...(detalle.tecnico ? [`Detalle: ${detalle.tecnico}`] : []),
    `Fecha: ${cuando.toISOString()}`,
  ].join("\n"));
  const antigua = guardados.size > MAXIMO ? guardados.keys().next().value : undefined;
  if (antigua !== undefined) guardados.delete(antigua);
}

/** Lo que se copia para soporte, o `null` si el texto no lleva referencia. */
export function detalleParaSoporte(texto: string): string | null {
  const referencia = referenciaDelError(texto);
  if (!referencia) return null;
  return guardados.get(referencia) ?? `Referencia: ${referencia}`;
}
