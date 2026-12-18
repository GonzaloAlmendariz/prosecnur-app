/**
 * Qué componente dibuja cada tipo de bloque.
 *
 * E1 dibuja Cifra y Barras (barras, múltiple y ranking); E2 suma Escala, Fila
 * de cifras, Dona y Tabla; E4, Cruce, Mapa de calor, Radar, Líneas, Dispersión,
 * Hallazgo, Texto, Ficha técnica, Filtro e Imagen; E6, los mapas y las áreas ordenadas. Un tipo sin componente
 * todavía se dibuja con su marco y un estado vacío que lo dice
 * (`BloqueSinVista`), para que la página conserve su geometría (C2) en el editor
 * y en el visor.
 *
 * Sin store: lo comparten la app y el visor publicado.
 */

import { createElement, memo, type ComponentType } from "react";
import type { BloqueProps } from "../modelo/contratoVista";
import type { TipoBloque } from "../modelo/tipos";
import { Barras } from "./Barras";
import { esRankingDeOrden, RankingDeOrden } from "./RankingDeOrden";
import { BarrasConVariante } from "./BarrasConVariante";
import { Columnas } from "./Columnas";
import { BloqueSinVista } from "./BloqueMarco";
import { BloqueSinCapacidad, comoAlternativa, dibujoPorCapacidad } from "./capacidadDelBloque";
import { dibujoDelResumen } from "./resumen/dibujoDelResumen";
import { Cifra } from "./Cifra";
import { comparaBases, CompararBases } from "./CompararBases";
import { CorteBloque } from "./CorteBloque";
import { Cruce } from "./Cruce";
import { Dispersion } from "./Dispersion";
import { FichaTecnica } from "./FichaTecnica";
import { Hallazgo } from "./Hallazgo";
import { Imagen } from "./Imagen";
import { Lineas } from "./Lineas";
import { AreasOrdenadas } from "./AreasOrdenadas";
import { Mapa } from "./Mapa";
import { MapaCalor } from "./MapaCalor";
import { Radar } from "./Radar";
import { Texto } from "./Texto";
import { Dona } from "./Dona";
import { EscalaConVariante } from "./variantes/EscalaConVariante";
import { FilaCifras } from "./FilaCifras";
import { Tabla } from "./Tabla";

/** Ranking: con una pregunta de ordenamiento, los lugares de cada opción (`RankingDeOrden`); con otra, las barras. */
function Ranking(props: BloqueProps) {
  return createElement(esRankingDeOrden(props.bloque) ? RankingDeOrden : Barras, props);
}

export const COMPONENTES: Partial<Record<TipoBloque, ComponentType<BloqueProps>>> = {
  cifra: Cifra,
  barras: BarrasConVariante,
  multiple: Barras,
  ranking: Ranking,
  escala: EscalaConVariante,
  fila_cifras: FilaCifras,
  dona: Dona,
  tabla: Tabla,
  cruce: Cruce,
  mapa_calor: MapaCalor,
  radar: Radar,
  lineas: Lineas,
  dispersion: Dispersion,
  hallazgo: Hallazgo,
  texto: Texto,
  ficha_tecnica: FichaTecnica,
  corte: CorteBloque,
  imagen: Imagen,
  mapa_cobertura: Mapa,
  mapa_resultado: Mapa,
  areas: AreasOrdenadas,
  histograma: Columnas,
};

/**
 * El componente del tipo que, si el bloque compara bases (contrato E3, 15.5), dibuja una serie por base, y que, si el
 * bloque no cabe en su tipo, dibuja su alternativa o dice la causa (`modelo/capacidadDeTipos.ts`). Uno por tipo,
 * siempre el mismo: React no desmonta el bloque al volver a pintar.
 */
const CON_BASES = new Map<TipoBloque, ComponentType<BloqueProps>>();

function conBases(tipo: TipoBloque, Propio: ComponentType<BloqueProps>): ComponentType<BloqueProps> {
  let envuelto = CON_BASES.get(tipo);
  if (!envuelto) {
    const Envuelto = (props: BloqueProps) => {
      // Un gráfico de resumen (brecha, filtro y subpregunta, panorama, fortalezas y alertas, línea por nivel, cobertura) lo
      // dibuja el suyo, con su capacidad. Va antes que comparar bases: el panorama de varios públicos compara bases.
      const resumen = dibujoDelResumen(props);
      if (!resumen && comparaBases(props.bloque)) return createElement(CompararBases, props);
      if (resumen?.dibujo === "propio") return createElement(resumen.componente, props);
      if (resumen?.dibujo === "alternativa") {
        const Otro = COMPONENTES[resumen.bloque.tipo];
        if (Otro) return createElement(Otro, { ...props, bloque: resumen.bloque });
      }
      if (resumen) return createElement(BloqueSinCapacidad, { bloque: props.bloque, carga: props.carga, contexto: props.contexto, causa: resumen.causa });
      // Lo que no cabe en su tipo se dibuja con su alternativa o dice la causa (`capacidadDelBloque.tsx`).
      const d = dibujoPorCapacidad(props);
      if (!d) return createElement(Propio, props);
      const Otro = d.tipo ? COMPONENTES[d.tipo] : undefined;
      if (d.tipo && Otro) return createElement(Otro, { ...props, bloque: comoAlternativa(props.bloque, d.tipo, d.causa) });
      return createElement(BloqueSinCapacidad, { bloque: props.bloque, carga: props.carga, contexto: props.contexto, causa: d.causa ?? "" });
    };
    Envuelto.displayName = `ConBases(${tipo})`;
    // Con las mismas props dibuja lo mismo: seleccionar o mover otro bloque no lo vuelve a dibujar.
    envuelto = memo(Envuelto);
    CON_BASES.set(tipo, envuelto);
  }
  return envuelto;
}

/** Componente del tipo; los que aún no tienen vista se dibujan con su marco y un aviso. */
export function componenteDe(tipo: TipoBloque): ComponentType<BloqueProps> {
  const propio = COMPONENTES[tipo];
  return propio ? conBases(tipo, propio) : BloqueSinVista;
}

/** ¿El tipo ya tiene vista propia? */
export function tieneVista(tipo: TipoBloque): boolean {
  return COMPONENTES[tipo] !== undefined;
}
