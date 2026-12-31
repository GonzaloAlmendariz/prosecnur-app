// Lo que dice el cambio de reparto antes de aplicarse: cuántos casos cambian de operador y por qué otros no se mueven.
// Las cifras son las del backend (collection_telefonica_reparto_vigente.R).

import type { CambioDeOperador, RepartoPrevio } from "../../../api/materialTelefonicaRepartoVigente";
import { formatoConteo, formatoConteoDe } from "../../../lib/formatoNumero";
import { enumerar } from "./modeloAsignacion";

/** Las filas del cambio: a quién le cambian los casos y, después, quien sale. Quien no cambia ni tiene casos no entra. */
export function filasDelCambio(p: RepartoPrevio): CambioDeOperador[] {
  return p.porOperador.filter((o) => o.actuales || o.nuevos).sort((a, b) => Number(b.sigue) - Number(a.sigue));
}

/** Qué cambia, en una o dos frases. */
export function resumenDelCambio(p: RepartoPrevio): string {
  if (!p.cambian) return "Ningún caso cambia de operador.";
  const entregan = p.porOperador.filter((o) => o.entrega > 0);
  const cambian = formatoConteoDe(p.cambian, "caso cambia", "casos cambian");
  const frase = entregan.length === 1
    ? `${cambian} de operador, ${p.cambian === 1 ? "de" : "todos de"} ${entregan[0].operador}. Los demás conservan los suyos.`
    : `${cambian} de operador. Los otros ${formatoConteo(p.total - p.cambian)} se quedan con quien los tiene.`;
  return p.conLlamadas ? `${frase} ${formatoConteoDe(p.conLlamadas, "ya tiene", "ya tienen")} llamadas.` : frase;
}

/** Lo que el cambio no resuelve: casos llamados que siguen fuera de cuota y casos sin operador. */
export function pendientesDelCambio(p: RepartoPrevio): string[] {
  return [
    ...(p.conservanFuera ? [`${formatoConteoDe(p.conservanFuera, "caso con llamadas sigue", "casos con llamadas siguen")} con quien deja de atender la cuota.`] : []),
    ...(p.sinAsignar ? [`${formatoConteoDe(p.sinAsignar, "caso queda", "casos quedan")} sin operador.`] : []),
  ];
}

/** El nombre del cambio según lo que entra o sale de la lista de operadores o de las cuotas. */
export function tituloDelCambio(antes: Record<string, string[]>, despues: Record<string, string[]>, otraSemilla: boolean, otraVariable: boolean): string {
  if (otraVariable) return "Cambio de la variable de cuota";
  const cuotas = [...new Set([...Object.keys(antes), ...Object.keys(despues)])];
  const pares = (a: Record<string, string[]>, b: Record<string, string[]>) =>
    [...new Set(cuotas.flatMap((q) => (a[q] ?? []).filter((o) => !(b[q] ?? []).includes(o))))];
  const salen = pares(antes, despues);
  const entran = pares(despues, antes);
  if (salen.length && !entran.length) return `Retiro de ${enumerar(salen)}`;
  if (entran.length && !salen.length) return `Ingreso de ${enumerar(entran)}`;
  if (salen.length) return "Cambio de operadores";
  return otraSemilla ? "Nueva asignación aleatoria" : "Cambio de carga";
}
