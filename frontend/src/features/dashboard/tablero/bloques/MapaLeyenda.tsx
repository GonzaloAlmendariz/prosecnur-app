/**
 * Leyenda del mapa y las lecturas que la deciden (salió de `Mapa.tsx` en la tercera pasada de los mapas, 2026-11-25):
 * una muestra por clase con las cifras que reúne, en la medida que se ve (casos en "Casos", porcentaje o promedio en la
 * cifra), y los estados que el mapa tiene. Las áreas que el contorno dibuja y no son opciones de la pregunta se nombran
 * por su causa.
 *
 * No calcula ninguna cifra. Sin store: lo comparten la app y el visor.
 */

import type { CSSProperties } from "react";
import type { ContextoDeBloque } from "../modelo/contratoVista";
import type { GeoDelTablero } from "../modelo/geo";
import { formatoCasos, formatoEntero } from "../modelo/formato";
import type { AreaDelResultado, CifraDelMapa, TerritorioDelResultado } from "../modelo/tipos";
import { TEXTO_AREA_EXCLUIDA } from "./causas";
import { clasesDelMapa, colorDeTono, enRangosDeCasos, esBasePequena, esClaseCero, ordenDeLaLista, textoDeClase, umbralDeBasePequena, type ClaseDelMapa } from "./mapaClases";
import { enCasos, notaDeBasePequena, textoDelArea as textoDelAreaPublicada, valorDelArea, type MedidaDelMapa } from "./territorio";

/** La cifra del área en palabras; un área excluida de los cruces se nombra así, ni "Sin casos" ni sin dato (M4). */
export const textoDelArea = (a: AreaDelResultado, medida: MedidaDelMapa, t: TerritorioDelResultado, minimo: ContextoDeBloque["minimo"]): string =>
  a.estado === "excluida" ? TEXTO_AREA_EXCLUIDA : textoDelAreaPublicada(a, medida, t, minimo);

/**
 * Áreas que el contorno dibuja y no son opciones de la pregunta (el Callao en un mapa de los distritos de Lima, cuando
 * vive en otra pregunta): la leyenda dice su causa, no "Fuera del estudio".
 */
export const TEXTO_SIN_OPCION = "No es opción de la pregunta";

/**
 * Categorías del estudio que no están en el mapa, por su nombre: "Fuera del mapa: Lima provincias y En el extranjero".
 * Con los contornos (`geo`), también las áreas que el motor envía y el contorno no trae: se emparejan por código de
 * área, nunca por nombre, y la que no tiene contorno se dice, no se descarta callada.
 */
export function notaSinArea(t: TerritorioDelResultado, geo?: GeoDelTablero | null): string | null {
  const conContorno = geo ? new Set(geo.areas.filter((a) => a.estudio && a.anillos.length).map((a) => a.ubigeo)) : null;
  const sinContorno = conContorno ? t.areas.filter((a) => !conContorno.has(a.ubigeo)).map((a) => a.etiqueta?.trim() || a.codigo) : [];
  const nombres = [...t.sin_area.map((s) => s.etiqueta?.trim() || s.codigo), ...sinContorno];
  if (!nombres.length) return null;
  const lista = nombres.length === 1 ? nombres[0] : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
  return `Fuera del mapa: ${lista}`;
}

/**
 * Áreas con cifra y base suficiente, cuando son menos de dos y hay alguna con base pequeña: entonces no hay escala de
 * color que comparar (decisión conservadora del 2026-11-25). El mapa va sin clases, todas las áreas con la trama de la
 * base pequeña y la lista con sus casos; la leyenda lo dice. `null` si el mapa sí lleva clases.
 */
export function sinEscalaDeColor(t: TerritorioDelResultado, medida: MedidaDelMapa, insuficiente: number): number | null {
  const conValor = t.areas.filter((a) => valorDelArea(a, medida, t) !== null);
  if (!conValor.some((a) => esBasePequena(a, medida, t, insuficiente))) return null;
  const suficientes = conValor.filter((a) => !esBasePequena(a, medida, t, insuficiente)).length;
  return suficientes < 2 ? suficientes : null;
}

/** Lo que dice la leyenda de un mapa sin escala de color: cuántas áreas llegan al umbral. */
export function textoSinEscala(suficientes: number, umbral: number): string {
  const casos = `${formatoEntero(umbral)} casos`;
  return suficientes === 0 ? `Sin escala de color: ningún área llega a ${casos}` : `Sin escala de color: solo 1 área llega a ${casos}`;
}

/**
 * Clases de color de las áreas con cifra y base suficiente (`mapaClases.ts`); ninguna sin escala (`sinEscalaDeColor`).
 * En los casos, rangos enteros que se tocan ("1 a 2", "3 a 5", "21 o más"); en la cifra, rangos con un decimal que se
 * tocan ("1.0 % a 3.1 %", "3.2 % a 6.0 %").
 */
export function clasesDelTerritorio(t: TerritorioDelResultado, medida: MedidaDelMapa, insuficiente: number): ClaseDelMapa[] {
  if (sinEscalaDeColor(t, medida, insuficiente) !== null) return [];
  const valores = t.areas.filter((a) => !esBasePequena(a, medida, t, insuficiente)).map((a) => valorDelArea(a, medida, t)).filter((v): v is number => v !== null);
  // Un promedio de 0 es una cifra más: solo los conteos y los porcentajes llevan la clase de los ceros.
  // En la cifra, rangos que se tocan con un decimal (`enRangosDeCifra`); en los casos, rangos enteros.
  const casos = enCasos(medida, t);
  const clases = clasesDelMapa(valores, 5, medida === "casos" || t.cifra?.tipo !== "promedio", casos ? undefined : t.cifra?.tipo === "promedio" ? "promedio" : "porcentaje");
  return casos ? enRangosDeCasos(clases) : clases;
}

/**
 * Lo que la lista dice de un área: su cifra o, si su base es pequeña, sus casos ("1 caso"). Un "100.0 %" con 1 caso se
 * leía como resultado; la trama de la muestra ya marca la base pequeña (2026-11-25). Hoy la lista usa
 * `textoDeLaLista` (`territorio.ts`), que además junta conteo y porcentaje.
 */
export function cifraEnLaLista(chica: boolean, base: number | null, cifra: string): string {
  return chica && base !== null ? formatoCasos(base) : cifra;
}

/**
 * Entrada de la leyenda para la base pequeña: con la cuenta cuando son más de la mitad de las áreas. Las cuentas salen
 * de `territorio.cuentas` (`areas_base_pequena` sobre `areas_con_casos`) y, en un motor anterior, de las áreas que llegan.
 */
export function textoDeBasesPequenas(chicas: number, total: number, umbral: number): string {
  return total > 0 && chicas * 2 > total ? `${formatoEntero(chicas)} de ${formatoEntero(total)} áreas con menos de ${formatoEntero(umbral)} casos` : `Base reducida (menos de ${formatoEntero(umbral)} casos)`;
}

/**
 * Nota de base pequeña para el pie del mapa. Hasta tres áreas las nombra ("Base reducida en Junín y Pasco"); con más
 * solo las contaría, y la leyenda ya dibuja esa cuenta junto a la trama ("7 de 11 áreas con menos de 30 casos"):
 * entonces el pie no la repite. Sin trama en la leyenda (los casos de cada área), la nota queda.
 */
export function notaDeBasePequenaDelPie(t: TerritorioDelResultado, medida: MedidaDelMapa, base: number | null | undefined, insuficiente: number): string | null {
  const areas = t.areas.filter((a) => a.base !== base);
  const enLeyenda = t.areas.some((a) => esBasePequena(a, medida, t, insuficiente));
  if (enLeyenda && areas.filter((a) => a.base_pequena).length > 3) return null;
  return notaDeBasePequena(areas, umbralDeBasePequena(t, insuficiente));
}

/** Nombre del botón de la cifra en el conmutador del mapa: la medida, igual en cualquier ancho. */
export function rotuloDeLaMedida(cifra: CifraDelMapa): string {
  return cifra?.tipo === "promedio" ? "Promedio" : "Porcentaje";
}

/** ¿El mapa dibuja áreas que no son opciones de la pregunta? Las del contorno que no son del estudio o no traen resultado. */
export function hayContexto(geo: GeoDelTablero, t: TerritorioDelResultado): boolean {
  const conResultado = new Set(t.areas.map((a) => a.ubigeo));
  return geo.areas.some((a) => !(a.estudio && conResultado.has(a.ubigeo)));
}

/** Leyenda por clases: una muestra por clase con las cifras que reúne, y los estados que el mapa tiene. */
export function Leyenda({ t, medida, contexto, burbujas, conContexto, clases, conFiltro }: { t: TerritorioDelResultado; medida: MedidaDelMapa; contexto: ContextoDeBloque; burbujas: boolean; conContexto: boolean; clases: ClaseDelMapa[]; conFiltro: boolean }) {
  const insuficiente = contexto.minimo.insuficiente;
  const conValor = t.areas.filter((a) => valorDelArea(a, medida, t) !== null);
  const mayor = ordenDeLaLista(conValor, medida, t, insuficiente)[0];
  const sinCasos = t.areas.some((a) => a.estado === "sin_casos");
  const sinDato = t.areas.some((a) => a.estado !== "sin_casos" && a.estado !== "excluida" && valorDelArea(a, medida, t) === null);
  const excluidas = t.areas.some((a) => a.estado === "excluida");
  const chicas = t.areas.some((a) => esBasePequena(a, medida, t, insuficiente));
  const suficientes = sinEscalaDeColor(t, medida, insuficiente);
  const cuantasChicas = t.areas.filter((a) => esBasePequena(a, medida, t, insuficiente)).length;
  const casos = enCasos(medida, t);
  // Los ceros de los casos o de la cobertura son áreas sin casos: una sola entrada con las áreas sin casos.
  const ceroSinCasos = casos || t.cifra?.tipo === "cobertura";
  const textoSinCasos = conFiltro ? "Sin casos con este filtro" : "Sin casos";
  const conCero = clases.some(esClaseCero);
  return (
    <ul className="tb-mapa-leyenda" aria-label="Leyenda" data-medida={casos ? "casos" : t.cifra?.tipo === "promedio" ? "promedio" : "porcentaje"}>
      {burbujas && mayor ? (
        <li className="tb-mapa-ley-burbujas">
          <i aria-hidden="true" />
          <span>{`Tamaño: hasta ${textoDelArea(mayor, medida, t, contexto.minimo)}`}</span>
        </li>
      ) : (
        clases.map((c) =>
          esClaseCero(c) ? (
            <li key="cero">
              <i className="is-sin-casos" aria-hidden="true" />
              {ceroSinCasos ? textoSinCasos : textoDeClase(c, casos, t.cifra?.tipo === "promedio")}
            </li>
          ) : (
            <li key={`${c.desde}-${c.hasta}`} className="tb-mapa-ley-clase">
              <i style={{ "--tb-mapa-tono": colorDeTono(c.tono) } as CSSProperties} aria-hidden="true" />
              {textoDeClase(c, casos, t.cifra?.tipo === "promedio")}
            </li>
          ),
        )
      )}
      {suficientes !== null ? (
        <li className="tb-mapa-ley-sin-escala">
          <i className="is-trama" aria-hidden="true" />
          {textoSinEscala(suficientes, umbralDeBasePequena(t, insuficiente))}
        </li>
      ) : chicas ? (
        <li>
          <i className="is-trama" aria-hidden="true" />
          {textoDeBasesPequenas(t.cuentas?.areas_base_pequena ?? cuantasChicas, t.cuentas?.areas_con_casos ?? conValor.length, umbralDeBasePequena(t, insuficiente))}
        </li>
      ) : null}
      {sinCasos && !(conCero && ceroSinCasos) ? (
        <li>
          <i className="is-sin-casos" aria-hidden="true" />
          {textoSinCasos}
        </li>
      ) : null}
      {excluidas ? (
        <li>
          <i className="is-sin-dato" aria-hidden="true" />
          {TEXTO_AREA_EXCLUIDA}
        </li>
      ) : null}
      {sinDato ? (
        <li>
          <i className="is-sin-dato" aria-hidden="true" />
          {t.cifra === null && medida === "cifra" ? "Sin cifra elegida" : `Sin dato: menos de ${contexto.minimo.suprimir} casos o una cifra que permitiría deducir otra`}
        </li>
      ) : null}
      {/* Solo en el editor y si el mapa dibuja áreas que no son opciones de la pregunta. Al lector le basta el área gris. */}
      {conContexto && contexto.modo === "editor" ? (
        <li>
          <i className="is-contexto" aria-hidden="true" />
          {TEXTO_SIN_OPCION}
        </li>
      ) : null}
    </ul>
  );
}
