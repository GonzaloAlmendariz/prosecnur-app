import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { fmt } from "../rotulos";
import type { ModeloUmps } from "../avance/umpsModel";
import { ubigeoDeFila, type DistritoDelCampo } from "./modeloRecorrido";
import { cuantasProvincias, textoDeDistritos, type CiudadDelRecorrido } from "./ciudadesDelRecorrido";
import { textoDeCiudades } from "../../../../hojasRuta/mapa/territorio/ciudades";

/**
 * Conteo de UMP por estado: la misma fila en el campo y en el distrito. Las pendientes se parten como en el
 * Resumen: en curso (con encuestas, por cerrar) y sin iniciar (ninguna encuesta, por abrir).
 */
export function ConteosDeUmp({ completas, subsanadas, pendientes, sinIniciar }: { completas: number; subsanadas: number; pendientes: number; sinIniciar: number }) {
  const enCurso = Math.max(0, pendientes - sinIniciar);
  return (
    <dl className="mon-rgps-conteos" data-qa-geometry-group="territorial-recorrido-conteos" data-qa-geometry-contract="equal">
      <div className="is-completa"><dt>Completas</dt><dd>{fmt(completas)}</dd></div>
      <div className="is-subsanada"><dt>Subsanadas</dt><dd>{fmt(subsanadas)}</dd></div>
      <div className={enCurso ? "is-pendiente is-con-pendientes" : "is-pendiente"}><dt>En curso</dt><dd>{fmt(enCurso)}</dd></div>
      <div className={sinIniciar ? "is-sin-iniciar is-con-pendientes" : "is-sin-iniciar"}><dt>Sin iniciar</dt><dd>{fmt(sinIniciar)}</dd></div>
    </dl>
  );
}

/** UMP por distrito con su barra por estado; cada fila abre el distrito. */
export function UmpPorDistrito({
  distritos,
  activo = null,
  sinContorno,
  etiqueta = "UMP por distrito",
  onDistrito,
}: {
  distritos: readonly DistritoDelCampo[];
  activo?: string | null;
  /** Nombre accesible de la lista; la misma fila sirve para las ciudades. */
  etiqueta?: string;
  /** Ubigeos que la cartografía de distritos no trae: se listan igual, con su nota. */
  sinContorno?: ReadonlySet<string>;
  onDistrito: (ubigeo: string) => void;
}) {
  return (
    <ul className="mon-rgps-distritos" aria-label={etiqueta}>
      {distritos.map((distrito) => (
        <li key={distrito.ubigeo}>
          <button
            type="button" data-estilo-propio
            className="mon-rgps-fila-distrito"
            aria-current={activo === distrito.ubigeo ? "true" : undefined}
            aria-label={`${distrito.nombre}: ${fmt(distrito.completas + distrito.subsanadas)} de ${fmt(distrito.total)} UMP completas o subsanadas`}
            onClick={() => onDistrito(distrito.ubigeo)}
          >
            <span className="mon-rgps-distrito-nombre">
              {distrito.nombre}
              {sinContorno?.has(distrito.ubigeo) ? <small>Sin contorno en el mapa</small> : null}
            </span>
            <span className="mon-rgps-progreso" aria-hidden="true">
              <i className="is-completa" style={{ flexGrow: distrito.completas }} />
              <i className="is-subsanada" style={{ flexGrow: distrito.subsanadas }} />
              <i className="is-pendiente" style={{ flexGrow: distrito.pendientes - distrito.sinIniciar }} />
              <i className="is-sin-iniciar" style={{ flexGrow: distrito.sinIniciar }} />
            </span>
            <span className="mon-rgps-cifra">{fmt(distrito.completas + distrito.subsanadas)}/{fmt(distrito.total)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Una UMP en una lista del lateral: número del color de su estado, su detalle y, a la derecha, su cuota. */
export function FilaDeUmpEnLista({
  ump,
  estado,
  detalle,
  cifra,
  chip,
  tono,
  titulo,
  compacto = false,
  onAbrir,
}: {
  ump: string;
  estado: "completa" | "subsanada" | "pendiente";
  detalle: string;
  /** El detalle completo, cuando el que se ve va recortado. */
  titulo?: string;
  /** El detalle en dos líneas como máximo, con puntos suspensivos. */
  compacto?: boolean;
  cifra?: string;
  chip: string;
  tono: "warn" | "info" | "success" | "neutral";
  onAbrir: () => void;
}) {
  return (
    <li>
      <button data-estilo-propio type="button" className="mon-rgps-fila-ump" onClick={onAbrir} aria-label={`UMP ${ump}, ${detalle}: ${chip}`}>
        <span className={`mon-rgps-num is-${estado}`} aria-hidden="true">{ump}</span>
        <span className="mon-rgps-fila-texto">
          <b>UMP {ump}</b>
          {detalle ? <small className={compacto ? "is-compacto" : undefined} title={titulo}>{detalle}</small> : null}
        </span>
        <span className="mon-rgps-fila-cuota">
          {cifra ? <span className="mon-rgps-cifra">{cifra}</span> : null}
          <EstadoChip label={chip} tone={tono} />
        </span>
      </button>
    </li>
  );
}

/**
 * Lateral de todo el campo: los conteos, UMP por distrito, las UMP con celdas
 * de cuota pendientes y, si el proyecto declara el parte, las que no lo tienen.
 * Con varias ciudades abre con UMP por ciudad y el resto se ciñe a la ciudad
 * elegida: ningún total del estudio dentro de una ciudad.
 */
export function LadoCampo({
  umps,
  distritos,
  ciudades = [],
  ciudad = null,
  sinContorno,
  onCiudad,
  onDistrito,
  onUmp,
}: {
  umps: ModeloUmps;
  /** Los distritos que se miran: los de la ciudad elegida, o todos con una sola ciudad. */
  distritos: readonly DistritoDelCampo[];
  ciudades?: readonly CiudadDelRecorrido[];
  ciudad?: CiudadDelRecorrido | null;
  sinContorno?: ReadonlySet<string>;
  onCiudad?: (codigo: string) => void;
  onDistrito: (ubigeo: string) => void;
  onUmp: (ump: string) => void;
}) {
  const propios = ciudad ? new Set(ciudad.distritos.map((distrito) => distrito.ubigeo)) : null;
  const filas = propios ? umps.filas.filter((fila) => propios.has(ubigeoDeFila(fila))) : umps.filas;
  const pendientes = filas.filter((fila) => fila.estado === "pendiente");
  const sinParte = filas.filter((fila) => fila.sinParte);
  const total = ciudad ? ciudad.total : umps.conteos.todas;
  return (
    <>
      {ciudad && ciudades.length > 1 ? (
        <BloqueDeMonitoreo marco="kit" className="mon-rgps-bloque" titulo="UMP por ciudad" bajada={`${fmt(umps.conteos.todas)} UMP en ${textoDeCiudades(ciudades.length, cuantasProvincias(ciudades))}`}>
          <UmpPorDistrito
            etiqueta="UMP por ciudad"
            distritos={ciudades.map((item) => ({ ...item, ubigeo: item.codigo }))}
            activo={ciudad.codigo}
            onDistrito={(codigo) => onCiudad?.(codigo)}
          />
        </BloqueDeMonitoreo>
      ) : null}
      <BloqueDeMonitoreo marco="kit" className="mon-rgps-bloque" titulo={ciudad ? ciudad.nombre : "Todo el campo"} bajada={`${fmt(total)} UMP en ${textoDeDistritos(distritos.length, fmt)}`}>
        {ciudad ? (
          <ConteosDeUmp completas={ciudad.completas} subsanadas={ciudad.subsanadas} pendientes={ciudad.pendientes} sinIniciar={ciudad.sinIniciar} />
        ) : (
          <ConteosDeUmp completas={umps.conteos.completas} subsanadas={umps.conteos.subsanadas} pendientes={umps.conteos.pendientes} sinIniciar={umps.pendientesPorAvance.sinIniciar} />
        )}
      </BloqueDeMonitoreo>
      <BloqueDeMonitoreo marco="kit" className="mon-rgps-bloque" titulo="UMP por distrito">
        <UmpPorDistrito distritos={distritos} sinContorno={sinContorno} onDistrito={onDistrito} />
      </BloqueDeMonitoreo>
      <BloqueDeMonitoreo marco="kit" className="mon-rgps-bloque" titulo="Celda de cuota pendiente" bajada={pendientes.length ? `${fmt(pendientes.length)} UMP` : undefined}>
        {pendientes.length ? (
          <ul className="mon-rgps-lista" data-qa-geometry-capacity="owned">
            {pendientes.map((fila) => (
              <FilaDeUmpEnLista key={fila.ump} ump={fila.ump} estado={fila.estado} detalle={fila.distrito} chip={fila.cuota} tono="warn" onAbrir={() => onUmp(fila.ump)} />
            ))}
          </ul>
        ) : (
          <p className="mon-rgps-base">Ninguna UMP tiene celdas pendientes.</p>
        )}
      </BloqueDeMonitoreo>
      {umps.conOcurrencias ? (
        <BloqueDeMonitoreo marco="kit" className="mon-rgps-bloque" titulo="Sin reporte de ocurrencias" bajada={sinParte.length ? `${fmt(sinParte.length)} UMP` : undefined}>
          {sinParte.length ? (
            <ul className="mon-rgps-lista">
              {sinParte.map((fila) => (
                <FilaDeUmpEnLista key={fila.ump} ump={fila.ump} estado={fila.estado} detalle={fila.distrito} chip="Sin parte" tono="warn" onAbrir={() => onUmp(fila.ump)} />
              ))}
            </ul>
          ) : (
            <p className="mon-rgps-base">Todas las UMP tienen su parte.</p>
          )}
        </BloqueDeMonitoreo>
      ) : null}
    </>
  );
}
