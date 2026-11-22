/**
 * Qué componente dibuja cada maqueta de lámina: las trece del prototipo aprobado
 * (`laminas.js`, `L.MAQUETAS`; `22-v14-rec-maquetas`, `22-v15-rec-maquetas`).
 */

import type { ComponentType } from "react";
import type { Maqueta } from "../../modelo/tipos";
import { Cierre } from "./Cierre";
import { LaminaCifra } from "./Cifra";
import { Cita } from "./Cita";
import type { MaquetaProps } from "./comun";
import { Comparacion } from "./Comparacion";
import { Grafico, GraficoTexto } from "./Grafico";
import { Imagen } from "./Imagen";
import { LaminaMapa } from "./Mapa";
import { Metodologia } from "./Metodologia";
import { Portada } from "./Portada";
import { Separador } from "./Separador";
import { Texto } from "./Texto";
import { TresCifras } from "./TresCifras";

export const MAQUETAS: Readonly<Record<Maqueta, ComponentType<MaquetaProps>>> = {
  portada: Portada,
  separador: Separador,
  cierre: Cierre,
  cifra: LaminaCifra,
  "tres-cifras": TresCifras,
  cita: Cita,
  grafico: Grafico,
  "grafico-texto": GraficoTexto,
  comparacion: Comparacion,
  mapa: LaminaMapa,
  texto: Texto,
  imagen: Imagen,
  metodologia: Metodologia,
};
