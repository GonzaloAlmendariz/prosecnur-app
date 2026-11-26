/**
 * La letra de la tarjeta de diferencias (guía del prototipo, `medirTarjetaEnFoco`).
 *
 * En foco mide siempre lo mismo que la zona y su cabecera no cambia de letra con los grupos que muestre. Solo el cuerpo busca
 * la suya, en pasos de 0.05, de 1.2 a 0.8 veces la de la tarjeta; si ni así entra, baja la de la tarjeta entera.
 *
 * Piso en píxeles de pantalla (verificación desde el disco del 2026-11-25: la nota medía 5.5 px a 1024): la letra de la
 * tarjeta no baja de `pisoDeLetra(k)`, 11 de lámina o lo que dé 10 px de pantalla con la escala del escenario, lo que sea
 * mayor. Si con el piso no entra, la tarjeta suelta su nota (queda para el lector de pantalla) y vuelve a buscar. Nunca
 * recorta filas: si ni así entra, lo dice (`cabe: false`) y quien la monta suelta el lateral.
 *
 * El piso de pantalla rige solo con la escena a tamaño de lectura (Presentar, foco, Leer, el publicado). En una miniatura
 * del guion o en la vista previa de Armar la tarjeta escala con la escena entera, como todo lo demás, y su piso es el de
 * lámina (11): con el de pantalla, una miniatura de 122 px pedía 66 px de lámina y la tarjeta decía "D / if"
 * (verificación de cierre del 2026-11-26).
 *
 * Mide por layout. Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

const CUERPO_MAYOR = 1.2;
const CUERPO_MENOR = 0.8;
const LETRA_MENOR = 11;
/** Lo menos que mide la letra de la tarjeta en pantalla, en px. */
export const LETRA_MINIMA_EN_PANTALLA = 10;

/** La letra de la tarjeta en foco según la escala del escenario: nunca menos de unos 12.5 px de pantalla mientras quepa. */
export const letraDePartida = (k: number): number => Math.max(15, Math.min(17.5, Math.round((12.5 / (k > 0 ? k : 1)) * 10) / 10));

/**
 * El piso de la letra de la tarjeta, en px de lámina: 11 o lo que dé 10 px de pantalla con la escala `k`. Fuera del tamaño
 * de lectura (`lectura: false`), 11: la escena se ve reducida entera y la tarjeta con ella.
 */
export const pisoDeLetra = (k: number, lectura = true): number =>
  lectura ? Math.max(LETRA_MENOR, Math.ceil((LETRA_MINIMA_EN_PANTALLA / (k > 0 ? k : 1)) * 10) / 10) : LETRA_MENOR;

export type MedidaDeTarjeta = {
  /** ¿La tarjeta entra con la letra y el cuerpo puestos? */
  cabe: () => boolean;
  poner: (letra: number, cuerpo: number) => void;
  /** Quita de la vista la nota de la tarjeta (sigue para el lector de pantalla). Sin ella, la tarjeta no la suelta. */
  soltarNota?: () => void;
  /** ¿La escena se ve a tamaño de lectura? Solo entonces rige el piso de pantalla. Sin decirlo, sí. */
  lectura?: boolean;
};

export type LetraDeLaTarjeta = { letra: number; cuerpo: number; cabe: boolean; sinNota: boolean };

function buscar(k: number, m: MedidaDeTarjeta): { letra: number; cuerpo: number } {
  const piso = pisoDeLetra(k, m.lectura !== false);
  let letra = Math.max(letraDePartida(k), piso);
  let cuerpo = CUERPO_MAYOR;
  m.poner(letra, cuerpo);
  while (cuerpo > CUERPO_MENOR && !m.cabe()) {
    cuerpo = Math.round((cuerpo - 0.05) * 100) / 100;
    m.poner(letra, cuerpo);
  }
  while (letra > piso && !m.cabe()) {
    letra = Math.max(piso, Math.round((letra - 0.5) * 10) / 10);
    m.poner(letra, cuerpo);
  }
  return { letra, cuerpo };
}

/** Busca la letra y el cuerpo de la tarjeta en foco. Devuelve los que quedaron puestos. */
export function letraEnFoco(k: number, m: MedidaDeTarjeta): LetraDeLaTarjeta {
  const r = buscar(k, m);
  if (m.cabe() || !m.soltarNota) return { ...r, cabe: m.cabe(), sinNota: false };
  m.soltarNota();
  const s = buscar(k, m);
  return { ...s, cabe: m.cabe(), sinNota: true };
}

/**
 * La letra de la tarjeta en una escena (sin foco): la mayor entre `mayor` y el piso con que entra, en pasos de `paso`. Si
 * con el piso no entra, suelta la nota y vuelve a buscar.
 */
export function letraEnEscena(k: number, mayor: number, paso: number, m: Omit<MedidaDeTarjeta, "poner"> & { poner: (letra: number) => void }): Omit<LetraDeLaTarjeta, "cuerpo"> {
  const piso = pisoDeLetra(k, m.lectura !== false);
  const buscarLetra = (): number => {
    for (let u = Math.max(mayor, piso); u > piso; u -= paso) {
      m.poner(u);
      if (m.cabe()) return u;
    }
    m.poner(piso);
    return piso;
  };
  const letra = buscarLetra();
  if (m.cabe() || !m.soltarNota) return { letra, cabe: m.cabe(), sinNota: false };
  m.soltarNota();
  const otra = buscarLetra();
  return { letra: otra, cabe: m.cabe(), sinNota: true };
}
