/**
 * Sección "Tipo de gráfico" del grupo Datos: la galería de tipos con los datos
 * de la pregunta del bloque. Un bloque sin pregunta no la muestra: no hay con
 * qué dibujar las opciones.
 */

import type { CargaDeBloque, ContextoDeBloque } from "../../modelo/contratoVista";
import { CATALOGO } from "../../modelo/catalogo";
import type { PerfilDePregunta } from "../../modelo/compatibles";
import type { Bloque, TipoBloque } from "../../modelo/tipos";
import GaleriaTipos, { type GaleriaTiposProps } from "../GaleriaTipos";
import { SeccionDelInspector } from "./SeccionDelInspector";

export type TipoDeGraficoProps = {
  bloque: Bloque;
  carga: CargaDeBloque;
  contexto: ContextoDeBloque;
  perfil: PerfilDePregunta | null;
  alElegir: (tipo: TipoBloque) => void;
  completar?: GaleriaTiposProps["completar"];
};

export function TipoDeGrafico({ bloque, carga, contexto, perfil, alElegir, completar }: TipoDeGraficoProps) {
  if (!perfil) return null;
  return (
    <SeccionDelInspector titulo="Tipo de gráfico" resumen={CATALOGO[bloque.tipo].nombre}>
      <GaleriaTipos bloque={bloque} carga={carga} contexto={contexto} perfil={perfil} alElegir={alElegir} completar={completar} />
    </SeccionDelInspector>
  );
}
