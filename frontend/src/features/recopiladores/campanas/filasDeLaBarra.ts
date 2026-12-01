// Cuándo la barra de una campaña pasa a dos filas (ADR 0155 §1, prototipo aprobado: `ajustaBarra`).
//
// La barra es una fila: migas y origen a la izquierda, secciones al centro, estado y Actualizar a la
// derecha. Solo si eso no cabe, las secciones bajan a una segunda fila a todo el ancho. "No cabe" se
// mide sobre la barra en una fila, como en el prototipo: las secciones tendrían que desplazarse en su
// propio eje o la barra entera se saldría de su caja.

export type MedidaDeCaja = { scrollWidth: number; clientWidth: number };

export type MedidasDeLaBarra = {
  barra: MedidaDeCaja;
  /** La lista de píldoras: es la que se desplaza cuando le falta ancho. */
  secciones: MedidaDeCaja | null;
  /** Las zonas laterales: recortan (`overflow: clip`) en vez de desplazarse. */
  contexto: MedidaDeCaja | null;
  acciones: MedidaDeCaja | null;
};

/** Medio píxel de redondeo de subpíxel entre `scrollWidth` y `clientWidth`. */
const HOLGURA = 1;

function desborda(caja: MedidaDeCaja | null): boolean {
  return caja ? caja.scrollWidth > caja.clientWidth + HOLGURA : false;
}

export function necesitaDosFilas(medidas: MedidasDeLaBarra): boolean {
  return desborda(medidas.secciones) || desborda(medidas.barra) || desborda(medidas.contexto) || desborda(medidas.acciones);
}
