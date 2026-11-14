/**
 * Qué cuenta como cambio al cerrar el panel de regla (segunda pasada, V-11).
 *
 * Elegir solo el tipo no es un cambio: el borrador queda igual al que se arma
 * al elegir ese tipo sobre uno vacío, y cerrar no pide descartar nada. Lo que sí
 * es un cambio: una pregunta, un valor, un filtro, la clase, el tratamiento, el
 * nombre o lo escrito en otro tipo que se dejó al pulsar "Cambiar".
 */
import { borradorInicial, reducirBorrador, type Borrador, type InicioDeBorrador } from "../borradorDeRegla";
import type { TipoReglaPropia } from "../tiposDelMotor";

function comparable(b: Borrador): string {
  return JSON.stringify({ ...b, porTipo: {} });
}

/** El borrador que deja elegir `tipo` sobre el inicio, sin tocar nada más. */
function recienElegido(inicio: InicioDeBorrador, tipo: TipoReglaPropia): Borrador {
  return reducirBorrador(borradorInicial({ ...inicio, tipo: null }), { tipo: "elegir-tipo", valor: tipo });
}

/** Lo guardado de un tipo que se dejó: vacío si es lo que trae el tipo recién elegido. */
function guardadoVacio(
  inicio: InicioDeBorrador,
  tipo: TipoReglaPropia,
  guardado: NonNullable<Borrador["porTipo"][TipoReglaPropia]>,
): boolean {
  const fresco = recienElegido(inicio, tipo);
  return JSON.stringify({ variables: guardado.variables.filter(Boolean), params: guardado.params })
    === JSON.stringify({ variables: fresco.variables.filter(Boolean), params: fresco.params });
}

/**
 * `true` si cerrar perdería algo que alguien escribió o eligió desde que se abrió
 * el panel. `inicio` es con lo que se abrió (la regla, la sugerida, el tipo y la
 * pregunta de la dirección).
 */
export function hayCambiosEnElBorrador(actual: Borrador, inicio: InicioDeBorrador): boolean {
  const alAbrir = borradorInicial(inicio);
  const tipos = Object.keys(actual.porTipo) as TipoReglaPropia[];
  if (tipos.some((tipo) => {
    const guardado = actual.porTipo[tipo];
    return !!guardado && !guardadoVacio(inicio, tipo, guardado);
  })) return true;
  if (comparable(actual) === comparable(alAbrir)) return false;
  // Una regla que ya existe: cualquier diferencia es un cambio, también el tipo.
  if (inicio.inicial) return true;
  if (!actual.tipo) return false;
  // Una nueva con solo el tipo elegido (o el que traía la dirección).
  if (comparable(actual) === comparable(recienElegido(inicio, actual.tipo))) return false;
  return comparable(actual) !== comparable(borradorInicial({ ...inicio, tipo: actual.tipo }));
}

