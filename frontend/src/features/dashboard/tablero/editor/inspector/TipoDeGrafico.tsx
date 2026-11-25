/**
 * Sección "Tipo de gráfico" del grupo Datos: los tipos sugeridos para la pregunta del bloque y la entrada al panel
 * con todos los tipos (`GaleriaTipos`). Un bloque sin pregunta no la muestra: todavía no se sabe qué tipos le
 * sirven.
 */

import { CATALOGO } from "../../modelo/catalogo";
import type { PerfilDePregunta } from "../../modelo/compatibles";
import type { Bloque, TipoBloque } from "../../modelo/tipos";
import GaleriaTipos, { type GaleriaTiposProps } from "../GaleriaTipos";
import { SeccionDelInspector } from "./SeccionDelInspector";
import { ChartColumn } from "../../../../../vendor/lucide-react";

export type TipoDeGraficoProps = {
  bloque: Bloque;
  perfil: PerfilDePregunta | null;
  alElegir: (tipo: TipoBloque) => void;
  completar?: GaleriaTiposProps["completar"];
  resumenes?: GaleriaTiposProps["resumenes"];
};

export function TipoDeGrafico({ bloque, perfil, alElegir, completar, resumenes }: TipoDeGraficoProps) {
  if (!perfil) return null;
  return (
    <SeccionDelInspector icono={ChartColumn} titulo="Tipo de gráfico" resumen={CATALOGO[bloque.tipo].nombre}>
      <GaleriaTipos bloque={bloque} perfil={perfil} alElegir={alElegir} completar={completar} resumenes={resumenes} />
    </SeccionDelInspector>
  );
}
