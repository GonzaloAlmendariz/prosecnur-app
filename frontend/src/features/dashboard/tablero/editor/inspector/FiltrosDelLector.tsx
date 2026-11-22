/**
 * Filtros del lector en el inspector sin selección: los que el tablero declara,
 * cada uno en una fila que lleva a Datos, Filtros, donde se declaran, se ordenan
 * y se les da forma. La fila entera es el enlace y lo dice con su flecha: no hay
 * nada que parezca botón sin serlo. Sin filtros, una sola acción los declara.
 *
 * "Combinar dos filtros" se decide aquí porque cambia lo que el lector puede
 * hacer en todas las páginas.
 */

import { useInRouterContext, useNavigate } from "react-router-dom";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { AccionPrincipal, TarjetaAccionable } from "../../../../../components/TarjetaAccionable";
import { conNivel } from "../../../../../lib/navegacion/direccion";
import { useSeccion } from "../../../../../lib/navegacion/useDireccion";
import { ChevronRight, Filter } from "../../../../../vendor/lucide-react";
import { hrefDeSeccion } from "../../navegacion/hrefDeSeccion";
import { baseActivaDe, useTableroStore } from "../../estado/useTableroStore";
import { rotuloPropioDelFiltro } from "../../modelo/bases";
import { rotulosSinRepetir } from "../../modelo/rotulos";
import type { FuenteDelTablero, Tablero } from "../../modelo/tipos";
import { cruzarDosFiltros } from "./accionesInspector";
import { SeccionDelInspector } from "./SeccionDelInspector";

/** Dirección de Datos, Filtros: sin lo que solo vale en Diseño (vista previa, filtro y foco). */
export function hrefDeFiltros(hrefDeDatos: string): string {
  const base = hrefDeSeccion(hrefDeDatos, "datos", null);
  const corte = base.indexOf("?");
  const ruta = corte < 0 ? base : base.slice(0, corte);
  return `${ruta}${conNivel(corte < 0 ? "" : base.slice(corte), "pestana", "filtros")}`;
}


export type FiltrosDelLectorProps = { tablero: Tablero; fuente: FuenteDelTablero | null };

function Contenido({ tablero, fuente, href, alIr }: FiltrosDelLectorProps & { href: string | null; alIr?: () => void }) {
  const filtros = tablero.cortes.variables;
  const activa = useTableroStore(baseActivaDe);
  const enunciado = (v: string) => fuente?.variables.find((x) => x.variable === v)?.etiqueta ?? v;
  const rotulos = rotulosSinRepetir(filtros.map((v) => ({ clave: v, propio: rotuloPropioDelFiltro(tablero, v, activa), enunciado: enunciado(v) })));
  return (
    <SeccionDelInspector icono={Filter} titulo="Filtros del lector" resumen={`${filtros.length} ${filtros.length === 1 ? "filtro" : "filtros"}`}>
      {filtros.length ? (
        <ul className="tablero-insp-enlaces" aria-label="Filtros del lector" data-qa-geometry-group="tablero/inspector/filtros-del-lector" data-qa-geometry-contract="equal">
          {filtros.map((v) => {
            const cats = fuente?.variables.find((x) => x.variable === v)?.categorias.length ?? 0;
            const nombre = rotulos.get(v) ?? v;
            return (
              <TarjetaAccionable key={v} as="li" variante="fila" deshabilitada={href === null} className="tablero-insp-enlace" data-qa-geometry-member>
                <Filter size={14} aria-hidden="true" />
                {href === null ? (
                  <span className="tablero-insp-enlace-nombre" title={enunciado(v)}>{nombre}</span>
                ) : (
                  <AccionPrincipal to={href} className="tablero-accion tablero-insp-enlace-nombre" title={enunciado(v)} aria-label={`${nombre}: abrir en Datos, Filtros`}>
                    {nombre}
                  </AccionPrincipal>
                )}
                {cats ? <small>{`${cats} ${cats === 1 ? "categoría" : "categorías"}`}</small> : null}
                {href === null ? null : <ChevronRight className="tablero-insp-enlace-flecha" size={14} aria-hidden="true" />}
              </TarjetaAccionable>
            );
          })}
        </ul>
      ) : (
        <p className="tablero-insp-nota">El tablero no declara filtros.</p>
      )}
      {href === null ? null : (
        <PulsoButton variant="secondary" size="sm" nav className="tablero-insp-accion-ancha" onClick={alIr}>
          {filtros.length ? "Gestionar filtros" : "Declarar filtros"}
        </PulsoButton>
      )}
      <PulsoSwitch
        size="sm"
        label="Combinar dos filtros"
        description={filtros.length < 2 ? "Hace falta declarar dos filtros." : undefined}
        checked={tablero.cortes.cruzar_dos}
        disabled={filtros.length < 2}
        onCheckedChange={cruzarDosFiltros}
      />
    </SeccionDelInspector>
  );
}

function ConDireccion(props: FiltrosDelLectorProps) {
  const { hrefDe } = useSeccion("dashboard");
  const navigate = useNavigate();
  const href = hrefDeFiltros(hrefDe("seccion", "datos"));
  return <Contenido {...props} href={href} alIr={() => navigate(href)} />;
}

export function FiltrosDelLector(props: FiltrosDelLectorProps) {
  // Fuera de un router (una prueba suelta del inspector) no hay a dónde ir: las filas no son enlaces.
  return useInRouterContext() ? <ConDireccion {...props} /> : <Contenido {...props} href={null} />;
}
