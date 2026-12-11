import { memo, useEffect, useMemo, useState } from "react";
import { UmbralDeDuracion } from "../../../core/calidadDuracion/UmbralDeDuracion";
import { UmbralesTerritoriales } from "./UmbralesTerritoriales";
import "../../../core/calidadDuracion/calidad-duracion.css";
import { Skeleton, etiquetaDeCarga } from "../../../../../components/Skeleton";
import { EstadoChip } from "../../../../../components/EstadoChip";
import {
  apiMonitoreoTerritorialMapeo,
  type MonitoreoState,
  type MonitoreoTerritorialDashboard,
  type MonitoreoTerritorialMapeo,
} from "../../../../../api/client";
import { fmt } from "../rotulos";
import { construirMapeo } from "./mapeoModel";
import { ROLES_SIN_CUOTAS, useEnvioPorCuotas } from "../navegacion/envioPorCuotas";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { SiluetaDeDistrito } from "../avance/SiluetaDeDistrito";
import { DimensionesDeCuota } from "./DimensionesDeCuota";
import "./insumos.css";

type Lectura = { tipo: "cargando" } | { tipo: "listo"; mapeo: MonitoreoTerritorialMapeo } | { tipo: "error"; mensaje: string };

/**
 * Insumos › Reglas (territorial.md §3.2): cada rol con su columna y si
 * está en la base; el filtro de efectivas con cuántas pasan; los umbrales que
 * alimentan la Bandeja y el cruce de distritos. Editar sigue en sus
 * sub-vistas (`panel=editar`, `panel=filtro`).
 */
function MapeoTabImpl({
  reports,
  state,
  version,
  onEditarMapeo,
  onEditarFiltro,
  onStateChange,
}: {
  reports: MonitoreoTerritorialDashboard | null;
  state: MonitoreoState | null;
  version: string;
  onEditarMapeo: () => void;
  onEditarFiltro: () => void;
  onStateChange?: (state: MonitoreoState) => void;
}) {
  const [lectura, setLectura] = useState<Lectura>({ tipo: "cargando" });
  useEffect(() => {
    let cancelado = false;
    setLectura({ tipo: "cargando" });
    apiMonitoreoTerritorialMapeo()
      .then((mapeo) => { if (!cancelado) setLectura({ tipo: "listo", mapeo }); })
      .catch((error: unknown) => { if (!cancelado) setLectura({ tipo: "error", mensaje: error instanceof Error ? error.message : String(error) }); });
    return () => { cancelado = true; };
  }, [version]);
  const porCuotas = useEnvioPorCuotas();
  const modelo = useMemo(
    () => construirMapeo(lectura.tipo === "listo" ? lectura.mapeo : null, state, reports, porCuotas ? ROLES_SIN_CUOTAS : undefined),
    [lectura, porCuotas, reports, state],
  );
  const readiness = lectura.tipo === "cargando" ? "false" : lectura.tipo === "error" ? "vacio:mapeo-no-disponible" : "monitoreo-territorial-insumos-mapeo";

  return (
    <section
      className="mon-ins mon-ins-mapeo"
      aria-label="Reglas"
      data-audit-ready={readiness}
      data-qa-geometry-group="territorial-insumos-mapeo"
      data-qa-geometry-contract="intrinsic"
    >
      <BloqueDeMonitoreo
        marco="kit"
        className="mon-ins-panel"
        aria-labelledby="mon-ins-roles"
        data-qa-geometry-member="roles"
        antetitulo={<RotuloDePestana />}
        titulo="Roles del formulario"
        tituloId="mon-ins-roles"
        bajada={modelo.roles ? (modelo.pendientes ? `${fmt(modelo.pendientes)} sin columna en la base` : "Todos con su columna") : undefined}
        acciones={<button data-estilo-propio type="button" className="mon-ins-boton" onClick={onEditarMapeo}>Editar el mapeo</button>}
      >
        {lectura.tipo === "error" ? (
          <p className="mon-ins-base">No se pudo leer el mapeo: {lectura.mensaje}</p>
        ) : modelo.roles ? (
          <div className="mon-ins-tabla-marco" data-qa-geometry-capacity="owned" tabIndex={0} aria-label="Roles del formulario, con desplazamiento">
            <table className="mon-ins-tabla" data-entra="aparece">
              <CabeceraDeRoles />
              <tbody>
                {modelo.roles.map((rol) => {
                  const resuelto = rol.estado === "encontrada" || rol.estado === "calculada";
                  return (
                    <tr key={rol.campo} className={resuelto ? "" : "is-falta"}>
                      <th scope="row">{rol.rol}</th>
                      <td>
                        {rol.columnas.length
                          ? rol.columnas.map((columna, indice) => (
                            <span key={columna}>{indice ? " y " : null}<span className="mon-ins-clave">{columna}</span></span>
                          ))
                          : "—"}
                      </td>
                      <td><EstadoChip label={rol.rotuloDeEstado} tone={resuelto ? "success" : "warn"} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EsqueletoDeRoles />
        )}
      </BloqueDeMonitoreo>

      <div className="mon-ins-derecha" data-qa-geometry-member="reglas" data-qa-geometry-group="territorial-insumos-mapeo-reglas" data-qa-geometry-contract="intrinsic">
        {/* ADR 0147: sólo si el envío de la fase declara dimensiones de cuota. */}
        <DimensionesDeCuota version={version} />
        <BloqueDeMonitoreo
          marco="kit"
          className="mon-ins-panel"
          aria-labelledby="mon-ins-filtro"
          data-qa-geometry-group="territorial-insumos-mapeo-filtro"
          data-qa-geometry-contract="intrinsic"
          titulo="Filtro de efectivas"
          tituloId="mon-ins-filtro"
          acciones={<button data-estilo-propio type="button" className="mon-ins-boton" onClick={onEditarFiltro}>Editar filtro y distritos</button>}
        >
          {modelo.filtro ? (
            <>
              <p className="mon-ins-pregunta">"{modelo.filtro.pregunta || "Pregunta sin rótulo"}"</p>
              <p className="mon-ins-base">Cuenta si la respuesta es {modelo.filtro.valores.join(" o ") || "—"}.</p>
              <span className="mon-ins-barra" aria-hidden="true">
                <i data-entra="llena" style={{ width: `${modelo.filtro.base ? ((modelo.filtro.pasan ?? 0) / modelo.filtro.base) * 100 : 0}%` }} />
              </span>
              <p className="mon-ins-base">
                {fmt(modelo.filtro.pasan)} de {fmt(modelo.filtro.base)} pasan, el {modelo.filtro.proporcion}
              </p>
            </>
          ) : (
            <p className="mon-ins-base">El corte no trae el filtro de efectivas.</p>
          )}
        </BloqueDeMonitoreo>
        <BloqueDeMonitoreo marco="kit" className="mon-ins-panel" aria-labelledby="mon-ins-umbrales" titulo="Umbrales de calidad" tituloId="mon-ins-umbrales">
          <UmbralDeDuracion config={state?.config} ambito="territorial" onStateChange={onStateChange} />
          <dl className="mon-ins-cifras">
            {/* GPS, duración larga y edad se editan abajo (R4 del mapa); aquí quedan los tramos de duración. */}
            {modelo.umbrales.filter((umbral) => umbral.rotulo.startsWith("Duración muy corta") || umbral.rotulo.startsWith("Duración corta")).map((umbral) => <div key={umbral.rotulo} title={umbral.ayuda}><dt>{umbral.rotulo}</dt><dd>{umbral.valor}</dd></div>)}
          </dl>
          <UmbralesTerritoriales config={state?.config} onStateChange={onStateChange} />
        </BloqueDeMonitoreo>
        <BloqueDeMonitoreo marco="kit" className="mon-ins-panel" aria-labelledby="mon-ins-distritos" titulo="Distritos de la base y su ubigeo" tituloId="mon-ins-distritos">
          {modelo.distritos.length ? (
            <ul className="mon-ins-lista" data-qa-geometry-group="territorial-insumos-mapeo-distritos" data-qa-geometry-contract="equal">
              {modelo.distritos.map((fila) => (
                <li key={fila.codigo || fila.nombre} className={`mon-ins-distrito${fila.ok ? "" : " is-falta"}`}>
                  <span className="mon-ins-distrito-sello" aria-hidden="true"><SiluetaDeDistrito distrito={fila.ok ? fila.distrito : ""} lado={26} /></span>
                  <span>
                    {fila.nombre}
                    {fila.alias ? <span className="mon-ins-distrito-destino"> ({fila.alias})</span> : null}
                    {fila.clave ? <> <span className="mon-ins-clave" title="Código en la base">{fila.clave}</span></> : null}
                  </span>
                  {fila.ok
                    ? <span className="mon-ins-distrito-destino"><span className="mon-ins-ubigeo">{fila.ubigeo}</span></span>
                    : <EstadoChip label="Sin ubigeo" tone="warn" />}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mon-ins-base">Sin cruce de distritos declarado.</p>
          )}
        </BloqueDeMonitoreo>
      </div>
    </section>
  );
}

function CabeceraDeRoles() {
  return (
    <thead>
      <tr><th scope="col">Rol</th><th scope="col">Columna</th><th scope="col">En la base</th></tr>
    </thead>
  );
}

/**
 * La espera de los roles (M12): la misma tabla con sus encabezados y filas del
 * alto de las que llegan (texto en las dos primeras columnas, el chip en la
 * tercera), así la tabla no salta al leer el mapeo. Antes era un spinner y la
 * tabla bajaba 203 px al llegar.
 */
function EsqueletoDeRoles() {
  return (
    <div className="mon-ins-tabla-marco mon-ins-tabla-marco--esqueleto" data-qa-geometry-capacity="owned" aria-busy="true">
      <span className="pulso-sr-only" role="status">{etiquetaDeCarga("las columnas de la base")}</span>
      <table className="mon-ins-tabla" aria-hidden="true">
        <CabeceraDeRoles />
        <tbody>
          {Array.from({ length: 8 }, (_, indice) => (
            <tr key={indice} data-esqueleto="rol">
              <th scope="row"><Skeleton forma="texto" ancho={indice % 2 ? "62%" : "78%"} alto="1lh" /></th>
              <td><Skeleton forma="texto" ancho="56%" alto="1lh" /></td>
              <td><Skeleton forma="texto" ancho={86} alto={22} className="pulso-skeleton--pastilla" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const MapeoTab = memo(MapeoTabImpl);
