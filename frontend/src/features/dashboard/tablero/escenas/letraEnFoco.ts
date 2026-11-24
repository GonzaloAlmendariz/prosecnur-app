/**
 * La tarjeta de diferencias en foco (guía del prototipo, `medirTarjetaEnFoco`): mide siempre lo mismo que la zona y su
 * cabecera no cambia de letra con los grupos que muestre. Solo el cuerpo busca la suya, en pasos de 0.05, de 1.2 a 0.8 veces
 * la de la tarjeta; si ni así entra, baja la de la tarjeta entera.
 *
 * Mide por layout. Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

const CUERPO_MAYOR = 1.2;
const CUERPO_MENOR = 0.8;
const LETRA_MENOR = 11;

/** La letra de la tarjeta en foco según la escala del escenario: nunca menos de unos 12.5 px de pantalla mientras quepa. */
export const letraDePartida = (k: number): number => Math.max(15, Math.min(17.5, Math.round((12.5 / (k > 0 ? k : 1)) * 10) / 10));

export type MedidaDeTarjeta = {
  /** ¿La tarjeta entra con la letra y el cuerpo puestos? */
  cabe: () => boolean;
  poner: (letra: number, cuerpo: number) => void;
};

/** Busca la letra y el cuerpo de la tarjeta en foco. Devuelve los que quedaron puestos. */
export function letraEnFoco(k: number, m: MedidaDeTarjeta): { letra: number; cuerpo: number } {
  let letra = letraDePartida(k);
  let cuerpo = CUERPO_MAYOR;
  m.poner(letra, cuerpo);
  while (cuerpo > CUERPO_MENOR && !m.cabe()) {
    cuerpo = Math.round((cuerpo - 0.05) * 100) / 100;
    m.poner(letra, cuerpo);
  }
  while (letra > LETRA_MENOR && !m.cabe()) {
    letra = Math.round((letra - 0.5) * 10) / 10;
    m.poner(letra, cuerpo);
  }
  return { letra, cuerpo };
}
