import { useEffect, useMemo, useRef, useState } from "react";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { NotaDelModo } from "../../../core/NotaDelModo";
import type { CSSProperties } from "react";
import { Search } from "../../../../../vendor/lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import {
  DOS_HORAS,
  ETIQUETA_DE_MARCA,
  ROTULO_DE_LLAVE,
  rotuloDeRepetidas,
  duracionLegible,
  filtrarEnvios,
  type FiltroDeRespuestas,
  type MarcaDeEnvio,
  type Respuestas as Modelo,
} from "./respuestasModel";
import { AccionesDeSeleccion } from "../../../../../components/seleccion/AccionesDeSeleccion";
import { CasillaDeSeleccion } from "../../../../../components/seleccion/CasillaDeSeleccion";
import { useSeleccionDeFilas } from "../../../../../components/seleccion/useSeleccionDeFilas";
import { useAccionesDeSupervision } from "./accionesDeSupervision";
import { RotuloDePestana, useHayRotulo } from "../navegacion/RotuloDePestana";
import { MarcarParaSupervisar } from "./MarcarParaSupervisar";
import { useMarcadosDeSupervision } from "./marcadosDeSupervision";
import "./controlTelefonico.css";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { ChipSeleccion } from "../../../../../components/ChipSeleccion";
import * as formatoFecha from "../../../../../lib/formatoFecha";
import { SIN_CIFRA } from "../../../../../lib/formatoNumero";
import { Fecha } from "../../../../../components/Fecha";

function n(valor: number | null | undefined) {
  return valor == null ? "—" : formatoConteo(valor);
}

function fechaCorta(fecha: string | null) {
  return fecha ? formatoFecha.fechaCorta(fecha.slice(0, 10)) || fecha : SIN_CIFRA;
}

export type PasoDeLaCadena = { nombre: string; valor: number; detalle: string; merma?: string };

export type ReglaQueCuenta = { texto: string; tipo: "filtro" | "regla" | "aviso" };

const CHIPS: ReadonlyArray<{ id: FiltroDeRespuestas; etiqueta: string }> = [
  { id: "por-revisar", etiqueta: "Por revisar" },
  { id: "todas", etiqueta: "Todas" },
  { id: "corta", etiqueta: "Cortas" },
  { id: "repetida", etiqueta: "Repetidas" },
  { id: "no-cruza", etiqueta: "No cruzan" },
];

const TIPO_DE_REGLA: Record<ReglaQueCuenta["tipo"], string> = {
  filtro: "Filtro",
  regla: "Regla",
  aviso: "Aviso, no excluye",
};

/**
 * Control › Respuestas: la cadena de envíos a efectivas, la distribución de
 * duración y el registro de cada efectiva con sus marcas. Marcar no excluye;
 * lo que cuenta se edita en Insumos › Reglas.
 */
export function Respuestas({
  modelo,
  cadena,
  reglas,
  segmento,
}: {
  modelo: Modelo;
  cadena: readonly PasoDeLaCadena[];
  reglas: readonly ReglaQueCuenta[];
  segmento: string;
}) {
  // `foco` trae el código del caso que se buscó en el buscador general.
  const [foco] = useFocoMonitoreo();
  const [filtro, setFiltro] = useState<FiltroDeRespuestas>(modelo.porRevisar && !foco ? "por-revisar" : "todas");
  const [busqueda, setBusqueda] = useState(foco ?? "");
  useEffect(() => { if (foco) { setFiltro("todas"); setBusqueda(foco); } }, [foco]);
  const visibles = useMemo(() => filtrarEnvios(modelo.envios, filtro, busqueda), [modelo.envios, filtro, busqueda]);
  const maximoTramo = Math.max(1, ...modelo.tramos.map((tramo) => tramo.casos));
  const maximoDuracion = Math.max(1, ...modelo.envios.map((envio) => Math.min(envio.segundos ?? 0, DOS_HORAS)));
  const hayRotulo = useHayRotulo();
  // Los casos marcados para la próxima ronda de supervisión (se leen una vez).
  const marcados = useMarcadosDeSupervision();
  const marco = useRef<HTMLDivElement>(null);
  const codigos = useMemo(() => visibles.map((envio) => envio.codigo).filter((codigo) => codigo && codigo !== "Sin código"), [visibles]);
  const seleccion = useSeleccionDeFilas(codigos);
  const acciones = useAccionesDeSupervision(seleccion.elegidas);
  const cuenta = (id: FiltroDeRespuestas) => (
    id === "todas" ? modelo.envios.length : id === "por-revisar" ? modelo.porRevisar : modelo.conteos[id as MarcaDeEnvio]
  );

  return (
    <div className="mon-respuestas" data-qa-geometry-group="telefonico-control-respuestas" data-qa-geometry-contract="intrinsic">
      <section className="mon-ctl-panel mon-respuestas-cadena-panel" aria-label="De los envíos a las efectivas">
        {/* §2a-bis: el rótulo de la pestaña encabeza su primera tarjeta. */}
        {hayRotulo ? <header className="mon-ctl-panel-cabecera mon-respuestas-cadena-cabecera"><RotuloDePestana /></header> : null}
        <div className="mon-respuestas-cadena">
        {cadena.map((paso) => (
          <div key={paso.nombre} className="mon-respuestas-paso">
            <span className="mon-ctl-antetitulo">{paso.nombre}</span>
            <strong className="is-num">{n(paso.valor)}</strong>
            <span>{paso.detalle}</span>
            <em>{paso.merma ?? ""}</em>
          </div>
        ))}
        </div>
      </section>

      <div className="mon-respuestas-medio">
        <section className="mon-ctl-panel mon-respuestas-duracion" aria-label="Duración de los envíos válidos">
          <header className="mon-ctl-panel-cabecera">
            <b>Duración de {modelo.envios.length === 1 ? "1 envío válido" : `los ${n(modelo.envios.length)} envíos válidos`}</b>
            <span
              className="mon-respuestas-mediana"
              title={`Entre el inicio y el fin${modelo.largas ? `. ${n(modelo.largas)} ${modelo.largas === 1 ? "duró" : "duraron"} más de 2 h` : ""}`}
            >
              Mediana {duracionLegible(modelo.mediana)}
            </span>
          </header>
          <div className="mon-barrido-columnas mon-respuestas-histograma" role="img" aria-label={modelo.tramos.map((tramo) => `${tramo.etiqueta}: ${n(tramo.casos)}`).join(", ")}>
            {modelo.tramos.map((tramo) => (
              <span key={tramo.etiqueta} className={tramo.corto && tramo.casos ? "is-corta" : undefined}>
                <b className="is-num">{n(tramo.casos)}</b>
                <i style={{ "--alto": `${(tramo.casos / maximoTramo) * 100}%` } as CSSProperties} />
                <em>{tramo.etiqueta}</em>
              </span>
            ))}
          </div>
        </section>
        <section className="mon-ctl-panel mon-respuestas-reglas" aria-label="Criterio de efectiva">
          <header className="mon-ctl-panel-cabecera"><b>Criterio de efectiva</b></header>
          <ul>
            {reglas.map((regla) => (
              <li key={regla.texto}>
                <span>{regla.texto}</span>
                <em className={`is-${regla.tipo}`}>{TIPO_DE_REGLA[regla.tipo]}</em>
              </li>
            ))}
          </ul>
          <NotaDelModo tono="neutro">Se edita en Insumos › Reglas.</NotaDelModo>
        </section>
      </div>

      <section className="mon-ctl-panel mon-respuestas-registro" aria-label="Registro de envíos válidos">
        <div className="mon-respuestas-filtros">
          <div className="mon-respuestas-chips" role="group" aria-label="Filtrar envíos válidos">
            {/* N45: el chip del kit, con el conteo como cifra aparte y el activo en el tono suave del módulo, como los
                filtros de Bandeja y Avisos; antes "Por revisar (34)" con el activo en negro. */}
            {CHIPS.map((chip) => (
              <ChipSeleccion
                key={chip.id}
                etiqueta={chip.id === "repetida" ? rotuloDeRepetidas(modelo) : chip.etiqueta}
                cifra={chip.id === "repetida" ? undefined : n(cuenta(chip.id))}
                activo={filtro === chip.id}
                onAlternar={() => setFiltro(chip.id)}
              />
            ))}
          </div>
          <label className="mon-cola-buscar mon-respuestas-buscar">
            <Search size={14} aria-hidden="true" />
            <input type="search" value={busqueda} placeholder="Buscar código" aria-label="Buscar código del caso" onChange={(event) => setBusqueda(event.target.value)} />
          </label>
        </div>
        <div className="mon-ctl-tabla-marco" data-scroll-reset="" ref={marco}>
          <table className="mon-ctl-tabla mon-respuestas-tabla">
            <thead>
              <tr>
                <th scope="col" className="is-casilla"><CasillaDeSeleccion seleccion={seleccion} nombre="Seleccionar los casos de la tabla" /></th>
                <th scope="col">Código</th>
                <th scope="col">{segmento}</th>
                <th scope="col">Envío</th>
                <th scope="col">Duración</th>
                <th scope="col">Código personal</th>
                <th scope="col">La hoja dice</th>
                <th scope="col">Responsable</th>
                <th scope="col">Marca</th>
                <th scope="col" title="Marcar para la próxima ronda de supervisión">Supervisión</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((envio, indice) => (
                <tr key={`${envio.responseId || envio.codigo}-${indice}`} className={seleccion.esta(envio.codigo) ? "is-seleccionada" : undefined}>
                  <td className="is-casilla">
                    {envio.codigo && envio.codigo !== "Sin código" ? <CasillaDeSeleccion seleccion={seleccion} clave={envio.codigo} nombre={`Seleccionar ${envio.codigo}`} /> : null}
                  </td>
                  <th scope="row">{envio.codigo}</th>
                  <td>{envio.categoria || "—"}</td>
                  <td className="is-num"><Fecha valor={envio.fecha}>{fechaCorta(envio.fecha)}</Fecha></td>
                  <td className="mon-respuestas-barra">
                    <i aria-hidden="true">
                      <b
                        className={envio.marcas.includes("corta") ? "is-corta" : undefined}
                        style={{ width: `${(Math.min(envio.segundos ?? 0, DOS_HORAS) / maximoDuracion) * 100}%` }}
                      />
                    </i>
                    <span className="is-num">{duracionLegible(envio.segundos)}</span>
                  </td>
                  <td className={`mon-respuestas-llave is-${envio.llave}`}>{ROTULO_DE_LLAVE[envio.llave]}</td>
                  <td>{envio.cruza ? envio.hojaDice || "—" : "—"}</td>
                  <td>{envio.cruza ? envio.responsable || "Sin asignar" : "—"}</td>
                  <td>
                    {envio.marcas.length ? envio.marcas.map((marca) => (
                      <span key={marca} className={`mon-respuestas-marca is-${marca}`}>{ETIQUETA_DE_MARCA[marca]}</span>
                    )) : <span className="mon-respuestas-marca is-efectiva">Efectiva</span>}
                  </td>
                  <td>{envio.codigo && envio.codigo !== "Sin código" ? <MarcarParaSupervisar codigo={envio.codigo} compacto /> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!visibles.length ? <EstadoVacio icono={<Search size={15} />} titulo="Ninguna efectiva cumple el filtro." /> : null}
          <AccionesDeSeleccion seleccion={seleccion} acciones={acciones} unidad={["caso", "casos"]} marco={marco} />
        </div>
        {/* Que marcar no excluye ya lo dice «Criterio de efectiva» (Aviso, no excluye): el pie sólo cuenta. */}
        <footer className="mon-respuestas-pie">
          {n(visibles.length)} de {n(modelo.envios.length)} envíos válidos
          {marcados.marcados.length ? `; ${n(marcados.marcados.length)} ${marcados.marcados.length === 1 ? "marcado" : "marcados"} para supervisar` : ""}
        </footer>
      </section>
    </div>
  );
}
