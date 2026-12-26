// Textos y orden de la lista "Diferencias entre grupos". Las cifras llegan del motor.

import type { CrucesPreviewRegla } from "../../../api/analitica";
import type { DiferenciaDeCruces, DiferenciasDeCruces } from "../../../api/analiticaCrucesDiferencias";
import { formatoConteo, formatoConteoDe, formatoDecimal } from "../../../lib/formatoNumero";
import { conDecimales, filasDeLaRegla } from "./crucesModelo";
import type { OrdenDeDiferencias } from "./diferenciasStore";

/** Por pregunta es el orden del archivo; por tamaño, de más a menos puntos (los empates, en el orden del archivo). */
export function ordenarDiferencias(lista: readonly DiferenciaDeCruces[], orden: OrdenDeDiferencias): DiferenciaDeCruces[] {
  return orden === "pregunta" ? [...lista] : [...lista].sort((a, b) => b.puntos - a.puntos);
}

export type GrupoDeDiferencias = { clave: string; pregunta: string; servicio: string | null; filas: DiferenciaDeCruces[] };

/** En el orden del archivo, las diferencias bajo su pregunta (y su servicio), que se dice una vez. */
export function porPregunta(lista: readonly DiferenciaDeCruces[]): GrupoDeDiferencias[] {
  const grupos = new Map<string, GrupoDeDiferencias>();
  for (const d of lista) {
    const clave = `${d.variable}/${d.servicio ?? ""}`;
    const grupo = grupos.get(clave);
    if (grupo) grupo.filas.push(d);
    else grupos.set(clave, { clave, pregunta: d.pregunta, servicio: d.servicio_etiqueta, filas: [d] });
  }
  return [...grupos.values()];
}

/** La diferencia que cuenta la regla: "significativa de 10 puntos o más"; sin prueba, solo los puntos. */
function queDiferencia(regla: CrucesPreviewRegla | null): string {
  const minimo = regla?.umbral_puntos ? ` de ${formatoDecimal(regla.umbral_puntos, 1, "").replace(/[.]0$/, "")} puntos o más` : "";
  return regla?.prueba === "umbral" ? `diferencia${minimo}` : `diferencia significativa${minimo}`;
}

/** "21 de 59 cruces de pregunta y variable tienen alguna diferencia significativa de 10 puntos o más." */
export function resumenDeDiferencias(d: DiferenciasDeCruces, regla: CrucesPreviewRegla | null): string {
  if (d.cruces_revisados === 0) return "Ningún cruce se pudo comparar.";
  const verbo = d.cruces_con_diferencias === 1 ? "tiene" : "tienen";
  const cruces = d.cruces_revisados === 1 ? "cruce" : "cruces";
  return `${formatoConteo(d.cruces_con_diferencias)} de ${formatoConteo(d.cruces_revisados)} ${cruces} de pregunta y variable ${verbo} alguna ${queDiferencia(regla)}.`;
}

/** Hasta dónde se puede leer la lista: con muchos cruces, alguna diferencia puede ser casual. */
export function advertenciaDeAzar(d: DiferenciasDeCruces, regla: CrucesPreviewRegla | null): string {
  if (regla?.prueba === "umbral") return "La muestra no es aleatoria: la lista indica el tamaño de las diferencias y no su significancia.";
  const revisados = `Se ${d.cruces_revisados === 1 ? "revisó" : "revisaron"} ${formatoConteoDe(d.cruces_revisados, "cruce")}`;
  if (regla?.correccion === "bh_informe") {
    return `${revisados} y alguna diferencia puede ser casual, aun con la corrección en todo el informe.`;
  }
  return `${revisados} y alguna diferencia puede ser casual: la corrección se aplica en cada respuesta y no en el conjunto.`;
}

const DE_LA_PRUEBA = ["Prueba", "Corrección", "Nivel", "Base mínima"];

/** Al pie: la prueba con sus condiciones, los cruces que quedaron fuera de la lista y qué son las cifras. */
export function notasDeDiferencias(d: DiferenciasDeCruces, regla: CrucesPreviewRegla | null, ponderado: boolean): string[] {
  const notas: string[] = [];
  if (regla) {
    notas.push(filasDeLaRegla(regla, ponderado).filter((f) => DE_LA_PRUEBA.includes(f.rotulo)).map((f) => `${f.rotulo}: ${f.valor}.`).join(" "));
  }
  const sin = d.cruces_revisados - d.cruces_con_diferencias;
  const fuera: string[] = [];
  if (sin > 0) fuera.push(`${formatoConteoDe(sin, "cruce")} sin diferencias.`);
  if (d.cruces_sin_comparar > 0) {
    fuera.push(`${formatoConteoDe(d.cruces_sin_comparar, "cruce")} sin comparar, porque menos de dos grupos llegan a la base mínima o el diseño no lo permite.`);
  }
  if (fuera.length > 0) notas.push(fuera.join(" "));
  if (d.diferencias.some((x) => x.fragil)) {
    notas.push(`Frágil: valor p ajustado entre 0.01 y ${formatoDecimal(regla?.alfa ?? 0.05, 3, "")}.`);
  }
  if (d.diferencias.length > 0) notas.push("Los puntos se calculan antes de redondear los porcentajes.");
  if (ponderado) notas.push("Los porcentajes están ponderados y los casos son sin ponderar.");
  return notas;
}

/** Para quien escucha la fila: la misma lectura, en una oración. */
export function lecturaDeDiferencia(d: DiferenciaDeCruces): string {
  const grupo = (g: DiferenciaDeCruces["mayor"]) => `${g.etiqueta}, ${porcentajeDeGrupo(g.pct)} de ${formatoConteoDe(g.base_n, "caso")}`;
  return `${d.pregunta}. ${d.respuesta}. ${d.cruce_etiqueta}: ${grupo(d.mayor)}, y ${grupo(d.menor)}. ${puntosDe(d.puntos)} puntos.${d.fragil ? " Frágil." : ""}`;
}

export const porcentajeDeGrupo = (pct: number): string => `${conDecimales(formatoDecimal(pct * 100, 1, "0"), 1)} %`;
export const puntosDe = (puntos: number): string => conDecimales(formatoDecimal(puntos, 1, "0"), 1);
