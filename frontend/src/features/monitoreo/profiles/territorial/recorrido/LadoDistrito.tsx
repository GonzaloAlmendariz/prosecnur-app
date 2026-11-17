import { useMemo } from "react";
import { Search } from "../../../../../vendor/lucide-react";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { PulsoInput } from "../../../../../components/PulsoInput";
import { fmt } from "../rotulos";
import { filtrarUmps, type FilaDeUmpAvance, type FiltroDeUmps } from "../avance/umpsModel";
import { ConteosDeUmp, FilaDeUmpEnLista } from "./LadoCampo";
import { resumenDeCeldasPendientes, type DistritoDelCampo, type FiltroDelDistrito } from "./modeloRecorrido";
import { useRecorrido } from "./store";

const ROTULO_DE_FILTRO: Record<FiltroDelDistrito, string> = {
  todas: "Todas",
  pendientes: "Pendientes",
  subsanadas: "Subsanadas",
  completas: "Completas",
  "sin-parte": "Sin parte",
  "por-decidir": "Por decidir",
};

const TONO = { pendiente: "warn", subsanada: "info", completa: "success" } as const;

/** "Hombre 0 de 4, Mujer 1 de 4" en dos líneas como máximo; el detalle con cada variable, en el `title`. */
function detalleDePendiente(fila: FilaDeUmpAvance): { detalle: string; titulo: string; compacto: true } {
  const resumen = resumenDeCeldasPendientes(fila.base.variables ?? [], fila.base.faltantes ?? []);
  return { detalle: resumen.corto || fila.distrito, titulo: resumen.completo || fila.distrito, compacto: true };
}

/**
 * Lateral de un distrito: sus conteos (el cambio de distrito está en la miga),
 * las UMP con celda pendiente y la lista de sus UMP con filtros y búsqueda
 * por UMP o encuestador.
 */
export function LadoDistrito({
  distrito,
  filas,
  conOcurrencias,
  onUmp,
}: {
  distrito: DistritoDelCampo;
  filas: readonly FilaDeUmpAvance[];
  conOcurrencias: boolean;
  onUmp: (ump: string) => void;
}) {
  const filtro = useRecorrido((estado) => estado.filtro);
  const setFiltro = useRecorrido((estado) => estado.setFiltro);
  const busqueda = useRecorrido((estado) => estado.busqueda);
  const setBusqueda = useRecorrido((estado) => estado.setBusqueda);
  const porDecidir = filas.filter((fila) => fila.manzanaEnUso?.porDecidir).length;
  const sinParte = filas.filter((fila) => fila.sinParte).length;
  const filtros: FiltroDelDistrito[] = [
    "todas", "pendientes", "subsanadas", "completas",
    ...(conOcurrencias ? ["sin-parte" as const] : []),
    ...(porDecidir ? ["por-decidir" as const] : []),
  ];
  const filtroVigente: FiltroDeUmps = filtros.includes(filtro) ? filtro : "todas";
  const visibles = useMemo(() => filtrarUmps(filas, filtroVigente, busqueda), [busqueda, filas, filtroVigente]);
  const pendientes = filas.filter((fila) => fila.estado === "pendiente");
  const cuenta: Record<FiltroDelDistrito, number> = {
    todas: filas.length,
    pendientes: distrito.pendientes,
    subsanadas: distrito.subsanadas,
    completas: distrito.completas,
    "sin-parte": sinParte,
    "por-decidir": porDecidir,
  };

  return (
    <>
      <BloqueDeMonitoreo marco="kit" className="mon-rgps-bloque" titulo={distrito.nombre} bajada={`${fmt(distrito.total)} UMP`}>
        <ConteosDeUmp completas={distrito.completas} subsanadas={distrito.subsanadas} pendientes={distrito.pendientes} sinIniciar={distrito.sinIniciar} />
      </BloqueDeMonitoreo>
      {pendientes.length ? (
        <BloqueDeMonitoreo marco="kit" className="mon-rgps-bloque" titulo="Celda de cuota pendiente" bajada={`${fmt(pendientes.length)} UMP`}>
          <ul className="mon-rgps-lista">
            {pendientes.map((fila) => (
              <FilaDeUmpEnLista
                key={fila.ump}
                ump={fila.ump}
                estado={fila.estado}
                {...detalleDePendiente(fila)}
                chip={fila.cuota}
                tono="warn"
                onAbrir={() => onUmp(fila.ump)}
              />
            ))}
          </ul>
        </BloqueDeMonitoreo>
      ) : null}
      <BloqueDeMonitoreo marco="kit" className="mon-rgps-bloque mon-rgps-bloque--lista" titulo={`UMP de ${distrito.nombre}`}>
        <span className="mon-rgps-filtros" role="group" aria-label="Qué UMP mostrar">
          {filtros.map((clave) => (
            <button data-estilo-propio key={clave} type="button" aria-pressed={filtroVigente === clave} className={filtroVigente === clave ? "is-active" : ""} onClick={() => setFiltro(clave)}>
              {ROTULO_DE_FILTRO[clave]}
              <b>{fmt(cuenta[clave])}</b>
            </button>
          ))}
        </span>
        <label className="mon-rgps-buscar">
          <Search size={14} aria-hidden="true" />
          <span className="pulso-sr-only">Buscar UMP o encuestador</span>
          <PulsoInput type="search" size="sm" value={busqueda} placeholder="Buscar UMP o encuestador" onChange={(event) => setBusqueda(event.currentTarget.value)} />
        </label>
        {visibles.length ? (
          <ul className="mon-rgps-lista" data-qa-geometry-capacity="owned">
            {visibles.map((fila) => (
              <FilaDeUmpEnLista
                key={fila.ump}
                ump={fila.ump}
                estado={fila.estado}
                detalle={[fila.aplicador, fila.manzanaEnUso?.porDecidir ? "manzana por decidir" : ""].filter(Boolean).join(", ")}
                cifra={`${fmt(fila.cuentan)}/${fmt(fila.meta)}`}
                chip={fila.cuota}
                tono={TONO[fila.estado]}
                onAbrir={() => onUmp(fila.ump)}
              />
            ))}
          </ul>
        ) : (
          <p className="mon-rgps-base">Ninguna UMP con ese filtro o búsqueda.</p>
        )}
      </BloqueDeMonitoreo>
    </>
  );
}
