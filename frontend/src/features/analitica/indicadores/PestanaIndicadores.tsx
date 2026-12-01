// Analítica › Indicadores (ADR 0153 §8, etapa F2.1): ocupa el lugar de
// Dimensiones en el riel. La cabecera lleva las vistas Catálogo, Matriz y
// Análisis; en esta etapa solo el Catálogo está construido y las otras dos
// dicen que aún no están (C3: su vacío vive en su propio contenedor). El
// asistente de Dimensiones sigue a mano con "Asistente anterior" hasta que el
// creador lo reemplace (F2.2).
//
// El indicador elegido vive en la dirección: `?panel=ficha-indicador&foco=<id>`.

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import type { Indicador } from "../../../api/indicadores";
import { Alert } from "../../../components/Alert";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { MesaDePestana } from "../../../components/procesamiento/MesaDePestana";
import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import type { EstadoDePestana } from "../../../components/procesamiento/CabeceraDePestana";
import { PulsoButton } from "../../../components/PulsoButton";
import { ErrorBlock } from "../../../components/States";
import { conNivel } from "../../../lib/navegacion/direccion";
import { searchConPanel, searchSinPanel, usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { useDireccion } from "../../../lib/navegacion/useDireccion";
import { useSession } from "../../../lib/SessionContext";
import { ArrowLeft, Gauge, ScatterChart, Table } from "../../../vendor/lucide-react";
import { DimensionesPane } from "../panes/DimensionesPane";
import { PANEL_FICHA_INDICADOR } from "../panelesAnalitica";
import { useAnaliticaStore } from "../store";
import { CabeceraDeIndicadores, cifrasDeIndicadores } from "./CabeceraDeIndicadores";
import { CatalogoDeIndicadores } from "./CatalogoDeIndicadores";
import { FichaDeIndicador } from "./FichaDeIndicador";
import {
  avisosDe,
  columnasDelIndicador,
  corteInicial,
  filtrarGrupos,
  gruposDelCatalogo,
  usosQueCuentan,
  type VistaDeIndicadores,
} from "./modeloDeIndicadores";
import { useIndicadoresStore, type CifraLeida } from "./store";
import { useEtiquetasDeLaBase } from "./useEtiquetasDeLaBase";
import { useIndicadoresDeLaBase } from "./useIndicadoresDeLaBase";
import "./indicadores.css";

const VISTAS_PENDIENTES: Readonly<Record<Exclude<VistaDeIndicadores, "catalogo">, { panel: string; titulo: string; descripcion: string; icono: typeof Table }>> = {
  matriz: {
    panel: "Matriz",
    titulo: "Matriz de indicadores",
    descripcion: "Disponible en una próxima versión: la tabla de dimensiones, indicadores, definiciones y metas para el informe.",
    icono: Table,
  },
  analisis: {
    panel: "Análisis",
    titulo: "Análisis de indicadores",
    descripcion: "Disponible en una próxima versión: cuadrantes, brechas y relaciones entre indicadores.",
    icono: ScatterChart,
  },
};

function errorDe(leida: CifraLeida | undefined): string | null {
  return leida?.fase === "error" ? leida.mensaje : null;
}

export function PestanaIndicadores() {
  const { state } = useSession();
  const base = typeof state?.active_base === "string" && state.active_base.trim() ? state.active_base : null;
  const { releer } = useIndicadoresDeLaBase(base);
  const { etiquetas, cortes } = useEtiquetasDeLaBase(base);
  const crucesDelEstudio = useAnaliticaStore((s) => s.config.cruces.cruces_vars);

  const lectura = useIndicadoresStore((s) => s.lectura);
  const cifras = useIndicadoresStore((s) => s.cifras);
  const usosLeidos = useIndicadoresStore((s) => s.usos);
  const vista = useIndicadoresStore((s) => s.vista);
  const setVista = useIndicadoresStore((s) => s.setVista);
  const asistente = useIndicadoresStore((s) => s.asistente);
  const setAsistente = useIndicadoresStore((s) => s.setAsistente);
  const busqueda = useIndicadoresStore((s) => s.busqueda);
  const setBusqueda = useIndicadoresStore((s) => s.setBusqueda);
  const filtro = useIndicadoresStore((s) => s.filtro);
  const setFiltro = useIndicadoresStore((s) => s.setFiltro);
  const cortesElegidos = useIndicadoresStore((s) => s.corte);
  const setCorte = useIndicadoresStore((s) => s.setCorte);

  const location = useLocation();
  const navigate = useNavigate();
  const panel = usePanelDireccionable(PANEL_FICHA_INDICADOR);
  const foco = useDireccion()?.foco ?? null;

  const doc = lectura.fase === "lista" ? lectura.doc : null;
  const inds = useMemo<Indicador[]>(() => doc?.indicadores ?? [], [doc]);
  const dims = useMemo(() => doc?.dimensiones ?? [], [doc]);
  const porId = useMemo(() => new Map(inds.map((i) => [i.id, i])), [inds]);
  const avisos = useMemo(() => {
    const out = new Map<string, string[]>();
    for (const ind of inds) {
      const leida = cifras[ind.id];
      out.set(ind.id, avisosDe(ind, leida?.fase === "lista" ? leida.resumen : null, errorDe(leida)));
    }
    return out;
  }, [inds, cifras]);
  const usos = useMemo(() => {
    const out = new Map<string, string[] | null>();
    for (const ind of inds) {
      const u = usosLeidos[ind.id];
      out.set(ind.id, u ? usosQueCuentan(u, inds) : null);
    }
    return out;
  }, [inds, usosLeidos]);
  const grupos = useMemo(() => gruposDelCatalogo(dims, inds), [dims, inds]);
  const visibles = useMemo(
    () => filtrarGrupos(grupos, busqueda, filtro, (id) => ({ avisos: avisos.get(id)?.length ?? 0, usos: usos.get(id)?.length ?? null })),
    [grupos, busqueda, filtro, avisos, usos],
  );

  const elegido = panel.abierto && foco ? porId.get(foco) ?? null : null;
  // Cada elección con el ratón: a lo angosto la mesa apila catálogo y ficha, y la ficha queda bajo la lista.
  const [pedidoDeFicha, setPedidoDeFicha] = useState(0);
  const mesa = useRef<HTMLDivElement>(null);
  const elegir = (id: string, origen: "puntero" | "teclado") => {
    navigate({ pathname: location.pathname, search: searchConPanel(conNivel(location.search, "foco", id), PANEL_FICHA_INDICADOR) }, { replace: true });
    if (origen === "puntero") setPedidoDeFicha((n) => n + 1);
  };
  useEffect(() => {
    if (pedidoDeFicha === 0) return;
    const catalogo = mesa.current?.querySelector<HTMLElement>(".pulso-panel-de-mesa--indicadores-catalogo");
    const ficha = mesa.current?.querySelector<HTMLElement>(".ind-ficha-columna");
    if (!catalogo || !ficha) return;
    if (ficha.getBoundingClientRect().top >= catalogo.getBoundingClientRect().bottom - 1) ficha.scrollIntoView?.({ block: "start" });
  }, [pedidoDeFicha]);
  const cerrar = () => {
    navigate({ pathname: location.pathname, search: conNivel(searchSinPanel(location.search, PANEL_FICHA_INDICADOR), "foco", null) }, { replace: true });
  };

  const cifrasPendientes = inds.some((i) => !cifras[i.id] || cifras[i.id].fase === "cargando" || usosLeidos[i.id] === undefined);
  const estado: EstadoDePestana | null = lectura.fase === "error"
    ? { tono: "bloqueado", texto: "Sin leer" }
    : !doc || cifrasPendientes
      ? null
      : inds.some((i) => (avisos.get(i.id)?.length ?? 0) > 0)
        ? { tono: "atencion", texto: "Con avisos" }
        : { tono: "listo", texto: "Al día" };

  const cabecera = (
    <CabeceraDeIndicadores
      cifras={doc ? cifrasDeIndicadores(dims, inds) : []}
      estado={estado}
      vista={vista}
      onVista={setVista}
      onAsistente={() => setAsistente(true)}
    />
  );

  if (asistente) {
    return (
      <DimensionesPane
        volver={(
          <PulsoButton variant="secondary" onClick={() => setAsistente(false)}>
            <ArrowLeft size={14} aria-hidden="true" /> Volver a Indicadores
          </PulsoButton>
        )}
      />
    );
  }

  if (!base) {
    return (
      <div className="ind-superficie" data-audit-ready="analitica-indicadores">
        <EstadoVacio icono={<Gauge size={18} />} titulo="Sin base activa" />
      </div>
    );
  }
  if (lectura.fase === "cargando") return <CargaDeBloque label="Leyendo los indicadores" />;
  if (lectura.fase === "error") {
    return (
      <div className="ind-superficie" data-audit-ready="analitica-indicadores">
        <ErrorBlock
          label="No se pudieron leer los indicadores"
          detail={lectura.mensaje}
          queda="Las definiciones guardadas siguen en el proyecto."
          variante="enmarcado"
          acciones={<PulsoButton variant="secondary" onClick={releer}>Volver a leer</PulsoButton>}
        />
      </div>
    );
  }

  const migracion = doc?.migracion;
  const avisosDeMigracion = migracion && (migracion.error || migracion.avisos.length) ? (
    <Alert kind={migracion.error ? "error" : "warn"}>
      {migracion.error
        ? `Las dimensiones no se pudieron pasar a indicadores: ${migracion.error}`
        : `Al pasar las dimensiones a indicadores: ${migracion.avisos.join(" ")}`}
    </Alert>
  ) : undefined;

  if (vista !== "catalogo") {
    const p = VISTAS_PENDIENTES[vista];
    const Icono = p.icono;
    return (
      <div className="ind-superficie" data-audit-ready={cifrasPendientes ? false : "analitica-indicadores"}>
        <div className="pulso-mesa-pestana-superficie">
          <div className="pulso-mesa-pestana-marco">
            {cabecera}
            {/* C3: el vacío de una vista sin construir es de su contenedor, que ocupa el alto de la mesa. */}
            <div className="ind-vista-unica" data-qa-geometry-group="analitica/indicadores-vista" data-qa-geometry-contract="intrinsic">
              <PanelDeMesa zona={`indicadores-${vista}`} titulo={p.panel}>
                <EstadoVacio tamano="normal" icono={<Icono size={18} />} titulo={p.titulo} descripcion={p.descripcion} />
              </PanelDeMesa>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const guardado = cortesElegidos[base];
  const corte = guardado && cortes.some((c) => c.variable === guardado)
    ? guardado
    : elegido
      ? corteInicial(cortes, crucesDelEstudio.map((c) => c.name), columnasDelIndicador(elegido))
      : null;

  return (
    <div ref={mesa} className="ind-superficie" data-audit-ready={cifrasPendientes ? false : "analitica-indicadores"}>
      <MesaDePestana grupo="analitica/indicadores" columnas={2} cabecera={cabecera} avisos={avisosDeMigracion}>
        <CatalogoDeIndicadores
          grupos={visibles}
          total={inds.length}
          cifras={cifras}
          usos={(id) => usos.get(id)?.length ?? null}
          elegido={elegido?.id ?? null}
          onElegir={elegir}
          busqueda={busqueda}
          onBuscar={setBusqueda}
          filtro={filtro}
          onFiltrar={setFiltro}
        />
        <div
          className="pulso-mesa-pestana-pila ind-ficha-columna"
          data-qa-geometry-group="analitica/indicadores-pila"
          data-qa-geometry-contract="intrinsic"
          {...panel.props}
        >
          {elegido ? (
            <FichaDeIndicador
              key={elegido.id}
              base={base}
              ind={elegido}
              dimension={dims.find((d) => d.id === elegido.dimension)?.nombre ?? null}
              porId={porId}
              leida={cifras[elegido.id]}
              usos={usos.get(elegido.id) ?? null}
              avisos={avisos.get(elegido.id) ?? []}
              etiquetas={etiquetas}
              cortes={cortes}
              corte={corte}
              onCorte={(v) => setCorte(base, v)}
              onCerrar={cerrar}
            />
          ) : (
            <PanelDeMesa zona="indicadores-ficha" titulo="Ficha">
              <EstadoVacio tamano="normal" icono={<Gauge size={18} />} titulo="Sin indicador seleccionado" />
            </PanelDeMesa>
          )}
        </div>
      </MesaDePestana>
    </div>
  );
}
