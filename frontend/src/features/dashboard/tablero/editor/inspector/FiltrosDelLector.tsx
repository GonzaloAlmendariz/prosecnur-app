/**
 * Barra del lector en el panel del tablero (decisiones I1 e I4 del 19-12): cómo ve el lector los filtros que el
 * tablero declara. Es el único sitio donde se deciden su orden, la forma de cada control (Fichas, Segmentado,
 * Desplegable), si se combinan dos, si se eligen varias opciones a la vez y si cada opción muestra su número de
 * casos. Qué preguntas son filtro se declara en Datos, Filtros, y a eso lleva el botón de abajo.
 *
 * Antes la forma vivía en Datos y en la pestaña Filtros de cada bloque, y el número de casos en Datos, Cifras y
 * bases: el panel de un bloque cambiaba la barra de todo el tablero.
 */

import { useInRouterContext, useNavigate } from "react-router-dom";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { conNivel } from "../../../../../lib/navegacion/direccion";
import { useSeccion } from "../../../../../lib/navegacion/useDireccion";
import { ArrowDown, ArrowUp, Filter, Monitor } from "../../../../../vendor/lucide-react";
import { editarDocumento } from "../../datos/editarDocumento";
import { useBasesDelEstudio } from "../../estado/useBases";
import { baseActivaDe, useTableroStore } from "../../estado/useTableroStore";
import { filtrosDeLaBarra } from "../../lector/VistaPrevia";
import { rotuloPropioDelFiltro } from "../../modelo/bases";
import { estadosDeSiempre, estadosPorVarias, opcionesALaVez, textoDeTopes } from "../../modelo/opcionesALaVez";
import { mostrarCasos, moverFiltro, variasOpcionesALaVez } from "../../modelo/operaciones";
import { rotulosSinRepetir } from "../../modelo/rotulos";
import type { FuenteDelTablero, Tablero } from "../../modelo/tipos";
import { hrefDeSeccion } from "../../navegacion/hrefDeSeccion";
import { cruzarDosFiltros, darFormaAlFiltro } from "./accionesInspector";
import { formaDelFiltro, FormaDelFiltro } from "./filtros/FormaDelFiltro";
import "./filtros/filtros.css";
import { SeccionDelInspector } from "./SeccionDelInspector";

/** Dirección de Datos, Filtros: sin lo que solo vale en Diseño (vista previa, filtro y foco). */
export function hrefDeFiltros(hrefDeDatos: string): string {
  const base = hrefDeSeccion(hrefDeDatos, "datos", null);
  const corte = base.indexOf("?");
  const ruta = corte < 0 ? base : base.slice(0, corte);
  return `${ruta}${conNivel(corte < 0 ? "" : base.slice(corte), "pestana", "filtros")}`;
}

export type FiltrosDelLectorProps = { tablero: Tablero; fuente: FuenteDelTablero | null };

/** Lo que cuesta elegir varias opciones a la vez en el publicado: cada combinación es un estado más del paquete. */
function detalleDeVarias(tablero: Tablero, fuente: FuenteDelTablero | null, predeterminada: string | null): string | undefined {
  if (tablero.proteccion === "estricta") return "Con protección estricta, una opción por filtro.";
  if (tablero.cortes.varias_opciones !== true || !fuente) return undefined;
  const barra = filtrosDeLaBarra(tablero, fuente, predeterminada).map((f) => ({ variable: f.variable, categorias: f.categorias.length }));
  const topes = opcionesALaVez(barra, tablero.cortes.cruzar_dos, tablero.proteccion, true);
  const texto = textoDeTopes(Object.values(topes));
  if (!texto) return undefined;
  const siempre = estadosDeSiempre(barra, tablero.cortes.cruzar_dos);
  return `${texto}; el tablero publicado pasa de ${formatoConteo(siempre)} a ${formatoConteo(siempre + estadosPorVarias(barra, topes))} combinaciones de filtros.`;
}

function Contenido({ tablero, fuente, alIr }: FiltrosDelLectorProps & { alIr?: () => void }) {
  const filtros = tablero.cortes.variables;
  const activa = useTableroStore(baseActivaDe);
  const bases = useBasesDelEstudio();
  const variable = (v: string) => fuente?.variables.find((x) => x.variable === v);
  const enunciado = (v: string) => variable(v)?.etiqueta ?? v;
  const rotulos = rotulosSinRepetir(filtros.map((v) => ({ clave: v, propio: rotuloPropioDelFiltro(tablero, v, activa), enunciado: enunciado(v) })));
  const estricta = tablero.proteccion === "estricta";
  return (
    <SeccionDelInspector icono={Monitor} titulo="Barra del lector" resumen={`${filtros.length} ${filtros.length === 1 ? "filtro" : "filtros"}`}>
      {filtros.length ? (
        <ol className="tablero-insp-filtros" aria-label="Filtros del lector" data-qa-geometry-group="tablero/inspector/barra-del-lector" data-qa-geometry-contract="equal">
          {filtros.map((v, i) => {
            const nombre = rotulos.get(v) ?? v;
            const n = variable(v)?.categorias.length ?? 0;
            return (
              <li key={v} className="tablero-insp-filtro" data-qa-geometry-member>
                <span className="tablero-insp-filtro-cab tablero-insp-filtro-cab--orden">
                  <Filter size={14} aria-hidden="true" />
                  <span className="tablero-insp-filtro-nombre" title={enunciado(v)}>{nombre}</span>
                  {n ? <small>{`${n} ${n === 1 ? "categoría" : "categorías"}`}</small> : <span />}
                  <span className="tablero-insp-filtro-orden">
                    <PulsoButton variant="icon" size="sm" aria-label={`Subir ${nombre}`} ayuda="Subir" disabled={i === 0} onClick={() => editarDocumento((d) => moverFiltro(d, v, -1))}>
                      <ArrowUp size={14} aria-hidden="true" />
                    </PulsoButton>
                    <PulsoButton variant="icon" size="sm" aria-label={`Bajar ${nombre}`} ayuda="Bajar" disabled={i === filtros.length - 1} onClick={() => editarDocumento((d) => moverFiltro(d, v, 1))}>
                      <ArrowDown size={14} aria-hidden="true" />
                    </PulsoButton>
                  </span>
                </span>
                <FormaDelFiltro valor={formaDelFiltro(tablero.cortes.formas, v, variable(v))} nombre={nombre} alCambiar={(f) => darFormaAlFiltro(v, f)} />
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="tablero-insp-nota">El tablero no declara filtros.</p>
      )}
      <PulsoSwitch
        size="sm"
        label="Combinar dos filtros"
        description={filtros.length < 2 ? "Hace falta declarar dos filtros." : undefined}
        checked={tablero.cortes.cruzar_dos}
        disabled={filtros.length < 2}
        onCheckedChange={cruzarDosFiltros}
      />
      {filtros.length ? (
        <PulsoSwitch
          size="sm"
          label="Varias opciones a la vez"
          description={detalleDeVarias(tablero, fuente, bases.predeterminada)}
          checked={tablero.cortes.varias_opciones === true && !estricta}
          disabled={estricta}
          onCheckedChange={(si) => editarDocumento((d) => variasOpcionesALaVez(d, si))}
        />
      ) : null}
      <PulsoSwitch
        size="sm"
        label="Mostrar el número de casos de cada opción"
        description="También en el tablero publicado."
        checked={tablero.mostrar_casos}
        onCheckedChange={(si) => editarDocumento((d) => mostrarCasos(d, si))}
      />
      {alIr ? (
        <PulsoButton variant="secondary" size="sm" nav className="tablero-insp-accion-ancha" onClick={alIr}>
          {filtros.length ? "Cambiar filtros en Datos" : "Declarar filtros en Datos"}
        </PulsoButton>
      ) : null}
    </SeccionDelInspector>
  );
}

function ConDireccion(props: FiltrosDelLectorProps) {
  const { hrefDe } = useSeccion("dashboard");
  const navigate = useNavigate();
  const href = hrefDeFiltros(hrefDe("seccion", "datos"));
  return <Contenido {...props} alIr={() => navigate(href)} />;
}

export function FiltrosDelLector(props: FiltrosDelLectorProps) {
  // Fuera de un router (una prueba suelta del inspector) no hay a dónde ir: no se ofrece el paso a Datos.
  return useInRouterContext() ? <ConDireccion {...props} /> : <Contenido {...props} />;
}
