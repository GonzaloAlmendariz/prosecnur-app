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

import type { ComponentType } from "react";
import type { BloqueProps } from "../modelo/contratoVista";
import type { TipoBloque } from "../modelo/tipos";
import { Barras } from "./Barras";
import { BloqueSinVista } from "./BloqueMarco";
import { Cifra } from "./Cifra";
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
import { Escala } from "./Escala";
import { FilaCifras } from "./FilaCifras";
import { Tabla } from "./Tabla";

export const COMPONENTES: Partial<Record<TipoBloque, ComponentType<BloqueProps>>> = {
  cifra: Cifra,
  barras: Barras,
  multiple: Barras,
  ranking: Barras,
  escala: Escala,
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
};

/** Componente del tipo; los que aún no tienen vista se dibujan con su marco y un aviso. */
export function componenteDe(tipo: TipoBloque): ComponentType<BloqueProps> {
  return COMPONENTES[tipo] ?? BloqueSinVista;
}

/** ¿El tipo ya tiene vista propia? */
export function tieneVista(tipo: TipoBloque): boolean {
  return COMPONENTES[tipo] !== undefined;
}
