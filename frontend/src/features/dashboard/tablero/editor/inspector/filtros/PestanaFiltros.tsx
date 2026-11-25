/**
 * Pestaña Filtros del inspector de un bloque (auditoría del editor, E13; prototipo aprobado, `lado/05`): los filtros
 * en sus tres niveles, del más cercano al más amplio.
 *
 * - Este bloque: su filtro fijo, si responde a los filtros del lector y si compara con el total.
 * - Esta página: el filtro fijo que el motor aplica a todos sus bloques.
 * - Todo el tablero: los filtros que usa el lector, con la forma de cada uno, y si puede combinar dos. Se declaran y
 *   se ordenan en Datos, Filtros.
 *
 * Es el único lugar del inspector donde se deciden los filtros.
 */

import { useInRouterContext, useNavigate } from "react-router-dom";
import { PulsoButton } from "../../../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../../../components/PulsoSwitch";
import { useSeccion } from "../../../../../../lib/navegacion/useDireccion";
import { BoxSelect, FileText, Filter, LayoutDashboard } from "../../../../../../vendor/lucide-react";
import { tituloDelBloque } from "../../../bloques/BloqueMarco";
import { useCapasVigentes } from "../../../estado/baseVigente";
import { baseActivaDe, useTableroStore } from "../../../estado/useTableroStore";
import { rotuloPropioDelFiltro } from "../../../modelo/bases";
import { rotulosSinRepetir } from "../../../modelo/rotulos";
import type { Bloque, Pagina, Tablero, VariableDeFuente } from "../../../modelo/tipos";
import { cruzarDosFiltros, darFormaAlFiltro, parcharBloque } from "../accionesInspector";
import { hrefDeFiltros } from "../FiltrosDelLector";
import { SeccionDelInspector } from "../SeccionDelInspector";
import { CasillaDeFiltroFijo } from "./CasillaDeFiltroFijo";
import { FiltroDeLaPagina } from "./FiltroDeLaPagina";
import { formaDelFiltro, FormaDelFiltro } from "./FormaDelFiltro";
import "./filtros.css";

/** Bloques que dibujan la comparación con el total (marca en las barras, diferencia en la cifra). */
const COMPARABLES = new Set(["barras", "multiple", "ranking", "cifra", "fila_cifras"]);

export type PestanaFiltrosProps = {
  bloque: Bloque;
  tablero: Tablero;
  fuente: ReadonlyMap<string, VariableDeFuente>;
};

function EsteBloque({ bloque, tablero, fuente, pagina }: PestanaFiltrosProps & { pagina: Pagina | null }) {
  const capas = useCapasVigentes(tablero);
  const c = bloque.consulta;
  return (
    <SeccionDelInspector icono={BoxSelect} titulo="Este bloque" detalle={tituloDelBloque(bloque, capas.rotulos)}>
      <div className="tablero-roles" data-qa-geometry-group="tablero/inspector/filtros/bloque" data-qa-geometry-contract="intrinsic">
        <CasillaDeFiltroFijo bloque={bloque} tablero={tablero} fuente={fuente} filtroDePagina={pagina?.filtro ?? null} />
      </div>
      {c ? (
        <PulsoSwitch
          size="sm"
          label="Responde a los filtros del lector"
          description={c.cortes ? undefined : "El bloque muestra siempre el total del estudio."}
          checked={c.cortes}
          onCheckedChange={(on) => parcharBloque(bloque.id, { consulta: { ...c, cortes: on } })}
        />
      ) : null}
      {c && COMPARABLES.has(bloque.tipo) ? (
        <PulsoSwitch
          size="sm"
          label="Comparar con el total"
          description="Con un filtro activo: marca del total del estudio y diferencia."
          checked={c.comparar_total}
          disabled={!c.cortes || Boolean(c.salto)}
          onCheckedChange={(on) => parcharBloque(bloque.id, { consulta: { ...c, comparar_total: on } })}
        />
      ) : null}
    </SeccionDelInspector>
  );
}

function EstaPagina({ tablero, pagina }: { tablero: Tablero; pagina: Pagina }) {
  return (
    <SeccionDelInspector icono={FileText} titulo="Esta página" detalle={pagina.nombre}>
      <div className="tablero-roles" data-qa-geometry-group="tablero/inspector/filtros/pagina" data-qa-geometry-contract="intrinsic">
        <FiltroDeLaPagina tablero={tablero} pagina={pagina} />
      </div>
    </SeccionDelInspector>
  );
}

function IrADatos({ hay }: { hay: boolean }) {
  const { hrefDe } = useSeccion("dashboard");
  const navigate = useNavigate();
  return (
    <PulsoButton variant="secondary" size="sm" nav className="tablero-insp-accion-ancha" onClick={() => navigate(hrefDeFiltros(hrefDe("seccion", "datos")))}>
      {hay ? "Gestionar filtros" : "Declarar filtros"}
    </PulsoButton>
  );
}

function TodoElTablero({ tablero }: { tablero: Tablero }) {
  const fuente = useTableroStore((s) => s.fuente);
  const activa = useTableroStore(baseActivaDe);
  const conRouter = useInRouterContext();
  const filtros = tablero.cortes.variables;
  const variable = (v: string) => fuente?.variables.find((x) => x.variable === v);
  const rotulos = rotulosSinRepetir(filtros.map((v) => ({ clave: v, propio: rotuloPropioDelFiltro(tablero, v, activa), enunciado: variable(v)?.etiqueta ?? v })));
  return (
    <SeccionDelInspector icono={LayoutDashboard} titulo="Todo el tablero" detalle="Filtros del lector">
      {filtros.length ? (
        <ul className="tablero-insp-filtros" aria-label="Filtros del lector" data-qa-geometry-group="tablero/inspector/filtros/tablero" data-qa-geometry-contract="equal">
          {filtros.map((v) => {
            const nombre = rotulos.get(v) ?? v;
            const n = variable(v)?.categorias.length ?? 0;
            return (
              <li key={v} className="tablero-insp-filtro" data-qa-geometry-member>
                <span className="tablero-insp-filtro-cab">
                  <Filter size={14} aria-hidden="true" />
                  <span className="tablero-insp-filtro-nombre" title={variable(v)?.etiqueta}>{nombre}</span>
                  {n ? <small>{`${n} ${n === 1 ? "categoría" : "categorías"}`}</small> : null}
                </span>
                <FormaDelFiltro valor={formaDelFiltro(tablero.cortes.formas, v, variable(v))} nombre={nombre} alCambiar={(f) => darFormaAlFiltro(v, f)} />
              </li>
            );
          })}
        </ul>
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
      {conRouter ? <IrADatos hay={filtros.length > 0} /> : null}
    </SeccionDelInspector>
  );
}

export function PestanaFiltros(props: PestanaFiltrosProps) {
  const pagina = props.tablero.paginas.find((p) => p.bloques.some((b) => b.id === props.bloque.id)) ?? null;
  return (
    <div className="tablero-insp-grupo" data-qa-geometry-group="tablero/inspector/filtros" data-qa-geometry-contract="intrinsic">
      <EsteBloque {...props} pagina={pagina} />
      {pagina ? <EstaPagina tablero={props.tablero} pagina={pagina} /> : null}
      <TodoElTablero tablero={props.tablero} />
    </div>
  );
}
