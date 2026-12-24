import { memo, useMemo, useState, type CSSProperties } from "react";
import { ChevronRight, Info, MapPin, Users } from "lucide-react";
import { Termino } from "../../../../../components/Termino";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { AbrirEnModulo } from "../../../../../components/AbrirEnModulo";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { CifraQueCuenta } from "../../../../../components/CifraQueCuenta";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { fmt, pct } from "../rotulos";
import { ReservaDeSiluetas, SiluetaDeDistrito } from "./SiluetaDeDistrito";
import { estaAtrasado, textoDelUmbral, umbralDeAtraso, type UmbralDeAtraso } from "./atrasoDeAvance";
import {
  construirDistritos,
  type CiudadDelAvance,
  type CuotasDeSexoYEdad,
  type DistribucionDeLasQueCuentan,
  type FilaDeDistrito,
  type GrupoDeCuota,
  type GrupoDeDistribucion,
  type ModeloDistritos,
} from "./distritosDeAvanceModelo";
import "./resumen.css";
import "./distritosDeAvance.css";
import { alClicDeFilaQueReenvia } from "../../../../../components/filaQueReenvia";

/**
 * Avance › Resumen › Distritos. A la izquierda, el avance de cada distrito
 * contra su meta, con el kit de la tabla de Resumen; a la derecha, las cuotas de
 * sexo y edad (o, sin cuotas, cómo se reparten las que cuentan). Un distrito se
 * abre en Recorrido por GPS.
 */
function DistritosDeAvanceImpl({ reports }: { reports: MonitoreoTerritorialDashboard | null }) {
  const modelo = useMemo(() => construirDistritos(reports), [reports]);
  return (
    <section
      className="mon-dis"
      aria-label="Distritos del avance"
      data-audit-ready="monitoreo-territorial-avance-distritos"
      data-qa-geometry-group="territorial-distritos"
      data-qa-geometry-contract="intrinsic"
    >
      <TablaDeDistritos modelo={modelo} />
      <div className="mon-dis-lateral" data-qa-geometry-member="lateral">
        {modelo.cuotas ? <CuotasDeSexoYEdadBloque cuotas={modelo.cuotas} cuentanEnLaTabla={modelo.suma.cuentan} /> : <Distribucion distribucion={modelo.distribucion} />}
      </div>
    </section>
  );
}

/** El título de la sub-vista Distritos en su rótulo. */
export const TITULO_DE_DISTRITOS = "Avance por distrito";
/** Con distritos de más de una provincia la tabla va por ciudad. */
export const TITULO_POR_CIUDAD = "Avance por ciudad";

function bajadaDeDistritos(modelo: ModeloDistritos): string | undefined {
  const total = modelo.filas.length;
  if (!total) return undefined;
  const distritos = `${fmt(total)} ${total === 1 ? "distrito" : "distritos"}, ${fmt(modelo.conAvance)} con avance`;
  if (!modelo.ciudades) return distritos;
  const atrasadas = modelo.ciudades.filter((ciudad) => ciudad.meta != null && ciudad.cuentan === 0).length;
  const ciudades = `${fmt(modelo.ciudades.length)} ciudades, ${distritos}`;
  return atrasadas ? `${ciudades}; ${fmt(atrasadas)} ${atrasadas === 1 ? "ciudad sin iniciar" : "ciudades sin iniciar"}` : ciudades;
}

function TablaDeDistritos({ modelo }: { modelo: ModeloDistritos }) {
  const [, escribirFoco] = useFocoMonitoreo();
  // Las ciudades abiertas: el detalle por distrito se pliega (con 12 ciudades y 53 distritos, el atraso se lee por ciudad).
  const [abiertas, setAbiertas] = useState<ReadonlySet<string>>(() => new Set());
  const total = modelo.filas.length;
  const nombresDeDistritos = useMemo(() => modelo.filas.map((f) => f.nombre), [modelo.filas]);
  const titulo = modelo.ciudades ? TITULO_POR_CIUDAD : TITULO_DE_DISTRITOS;
  // El color de alerta va en los atrasados frente al avance del propio estudio (atrasoDeAvance.ts).
  const umbral = umbralDeAtraso(modelo.suma.cuentan, modelo.suma.meta);
  const abrirDistrito = (fila: FilaDeDistrito) => (fila.ubigeo ? () => escribirFoco(`distrito:${fila.ubigeo}`, { seccion: "avance", pestana: "recorrido", panel: null }) : undefined);
  const alternar = (codigo: string) => setAbiertas((previas) => {
    const siguientes = new Set(previas);
    if (siguientes.has(codigo)) siguientes.delete(codigo); else siguientes.add(codigo);
    return siguientes;
  });
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-res-panel mon-dis-tabla-panel"
      aria-label={titulo}
      data-qa-geometry-member="distritos"
      // W7: el rótulo nombra lo que se ve ("Avance por distrito"), no la pestaña ("Resumen", que el selector ya
      // dice); por eso la tarjeta no repite el título y sólo lleva su conteo.
      antetitulo={<RotuloDePestana titulo={titulo} />}
      titulo={null}
      bajada={total && umbral ? (
        <>
          {bajadaDeDistritos(modelo)}
          {/* La clave del color de alerta, en el mismo lugar que en Resumen. */}
          <span className="mon-res-atraso-clave mon-dis-atraso-clave"><span>{textoDelUmbral(umbral)}</span></span>
        </>
      ) : bajadaDeDistritos(modelo)}
    >
      {total ? (
        <div className="mon-res-tabla-marco" data-qa-geometry-capacity="owned" tabIndex={0} aria-label="Avance por distrito, con desplazamiento">
          <ReservaDeSiluetas distritos={nombresDeDistritos}>
          <table className={`mon-res-tabla mon-dis-tabla${modelo.ciudades ? " is-por-ciudad" : ""}`} aria-label={titulo}>
            <thead>
              <tr>
                <th scope="col">{modelo.ciudades ? "Ciudad y distrito" : "Distrito"}</th>
                <th scope="col">Efectivas / meta</th>
                <th scope="col" className="is-num">Avance</th>
                <th scope="col" className="is-num">Faltan</th>
                <th scope="col" className="is-num"><Termino>En observación</Termino></th>
                <th scope="col" className="is-num">En el corte</th>
              </tr>
            </thead>
            {modelo.ciudades ? modelo.ciudades.map((ciudad, indice) => (
              <GrupoDeCiudad
                key={ciudad.codigo || "sin-ubigeo"}
                ciudad={ciudad}
                indice={indice}
                umbral={umbral}
                abierta={abiertas.has(ciudad.codigo)}
                onAlternar={() => alternar(ciudad.codigo)}
                abrirDistrito={abrirDistrito}
              />
            )) : (
              <tbody data-filas-reenvian="" data-clic-delegado="la fila entera elige o abre su caso" onClick={alClicDeFilaQueReenvia}>
                {modelo.filas.map((fila, indice) => (
                  <FilaDeLaTabla key={fila.clave} fila={fila} indice={indice} umbral={umbral} onAbrir={abrirDistrito(fila)} />
                ))}
              </tbody>
            )}
            <tfoot>
              <tr>
                <th scope="row">{modelo.ciudades ? "Suma de ciudades" : "Suma de distritos"}</th>
                <td>{fmt(modelo.suma.cuentan)} / {modelo.suma.meta == null ? "Sin meta" : fmt(modelo.suma.meta)}</td>
                <td className="is-num">{modelo.suma.avance}</td>
                <td className={`is-num${modelo.suma.faltan > 0 ? " is-falta" : ""}`} title="Lo que falta en cada distrito, sin compensar con el excedente de otro">
                  {fmt(modelo.suma.faltan)}<small> en distritos</small>
                </td>
                <td className="is-num">{fmt(modelo.suma.observacion)}</td>
                <td className="is-num">{fmt(modelo.suma.enCorte)}</td>
              </tr>
            </tfoot>
          </table>
          </ReservaDeSiluetas>
        </div>
      ) : (
        <div data-qa-geometry-empty="legitimo">
          <EstadoVacio
            tamano="normal"
            icono={<MapPin size={18} />}
            titulo="Faltan los distritos del estudio"
            descripcion="Los distritos y su meta salen de la muestra de Hojas de ruta."
            accion={<AbrirEnModulo modulo="hojas-ruta" ruta="/hojas-ruta?seccion=muestra" vista="la muestra" />}
          />
        </div>
      )}
      {total && modelo.sinDistrito ? (
        <p className="mon-res-nota mon-dis-sin-distrito" role="note">
          <Info size={14} aria-hidden="true" />
          <span>{textoSinDistrito(modelo.sinDistrito)}</span>
        </p>
      ) : null}
    </BloqueDeMonitoreo>
  );
}

/** Lo del corte que ninguna fila recoge, con su base: "2 encuestas del corte sin distrito (0 cuentan)". */
export function textoSinDistrito(sin: { enCorte: number; cuentan: number }): string {
  const encuestas = sin.enCorte === 1 ? "1 encuesta del corte" : `${fmt(sin.enCorte)} encuestas del corte`;
  return `${encuestas} sin distrito (${fmt(sin.cuentan)} ${sin.cuentan === 1 ? "cuenta" : "cuentan"})`;
}

/** Una ciudad con su subtotal; al abrirla, sus distritos debajo. */
function GrupoDeCiudad({ ciudad, indice, umbral, abierta, onAlternar, abrirDistrito }: {
  ciudad: CiudadDelAvance;
  indice: number;
  umbral: UmbralDeAtraso | null;
  abierta: boolean;
  onAlternar: () => void;
  abrirDistrito: (fila: FilaDeDistrito) => (() => void) | undefined;
}) {
  const distritos = ciudad.filas.length;
  const atrasada = estaAtrasado(ciudad.cuentan, ciudad.meta, umbral);
  return (
    <tbody className={`mon-dis-ciudad-grupo${abierta ? " is-abierta" : ""}`} data-filas-reenvian="" data-clic-delegado="la fila entera elige o abre su caso" onClick={alClicDeFilaQueReenvia}>
      <tr className={`mon-dis-ciudad is-${ciudad.tono}${atrasada ? " is-atrasado" : ""}`}>
        <th scope="row">
          <button type="button" data-estilo-propio className="mon-dis-ciudad-boton" aria-expanded={abierta} onClick={onAlternar}>
            <ChevronRight size={14} aria-hidden="true" className="mon-dis-ciudad-chevron" />
            <span className="mon-dis-ciudad-nombre">{ciudad.nombre}</span>
            <small>{fmt(distritos)} {distritos === 1 ? "distrito" : "distritos"}</small>
          </button>
        </th>
        <td>
          <span className="mon-res-avance">
            <span className="mon-res-avance-barra" aria-hidden="true">
              <i data-entra="llena" style={{ width: `${ciudad.proporcion * 100}%`, "--i": indice } as CSSProperties} />
            </span>
            <span><CifraQueCuenta clave={`territorial:ciudades:${ciudad.codigo}`} valor={ciudad.cuentan} formato={fmt} /> / {ciudad.meta == null ? "Sin meta" : fmt(ciudad.meta)}</span>
          </span>
        </td>
        <td className="is-num is-avance">{ciudad.avance}{atrasada ? <span className="pulso-sr-only">, atrasada</span> : null}</td>
        <td className={`is-num${(ciudad.faltan ?? 0) > 0 ? " is-falta" : ""}`}>{ciudad.faltan == null ? "" : fmt(ciudad.faltan)}</td>
        <td className="is-num">{fmt(ciudad.observacion)}</td>
        <td className="is-num">{fmt(ciudad.enCorte)}</td>
      </tr>
      {abierta ? ciudad.filas.map((fila, posicion) => (
        <FilaDeLaTabla key={fila.clave} fila={fila} indice={posicion} umbral={umbral} onAbrir={abrirDistrito(fila)} dentro />
      )) : null}
    </tbody>
  );
}

function FilaDeLaTabla({ fila, indice, umbral, onAbrir, dentro = false }: { fila: FilaDeDistrito; indice: number; umbral: UmbralDeAtraso | null; onAbrir?: () => void; dentro?: boolean }) {
  const atrasado = estaAtrasado(fila.cuentan, fila.meta, umbral);
  const nombre = (
    <span className="mon-ter-con-silueta">
      <SiluetaDeDistrito distrito={fila.nombre} lado={30} tono={fila.tono === "completo" ? "ok" : fila.tono === "sin-avance" ? "falta" : "neutro"} />
      {fila.nombre}
    </span>
  );
  return (
    <tr data-clic-delegado="el tbody que la contiene reenvía el clic al botón del distrito" className={`is-${fila.tono}${dentro ? " is-dentro" : ""}${atrasado ? " is-atrasado" : ""}`}>
      <th scope="row">
        {onAbrir ? (
          <button type="button" data-estilo-propio className="mon-dis-distrito" onClick={onAbrir} aria-label={`${fila.nombre}, ver en Recorrido por GPS`} title="Ver en Recorrido por GPS">
            {nombre}
          </button>
        ) : nombre}
      </th>
      <td>
        <span className="mon-res-avance">
          <span className="mon-res-avance-barra" aria-hidden="true">
            <i data-entra="llena" style={{ width: `${fila.proporcion * 100}%`, "--i": indice } as CSSProperties} />
          </span>
          <span><CifraQueCuenta clave={`territorial:distritos:${fila.clave}`} valor={fila.cuentan} formato={fmt} /> / {fila.meta == null ? "Sin meta" : fmt(fila.meta)}</span>
        </span>
      </td>
      <td className="is-num is-avance">{fila.avance}{atrasado ? <span className="pulso-sr-only">, atrasado</span> : null}</td>
      <td className={`is-num${(fila.faltan ?? 0) > 0 ? " is-falta" : ""}`}>{fila.faltan == null ? "" : fmt(fila.faltan)}</td>
      <td className="is-num">{fmt(fila.observacion)}</td>
      <td className="is-num">{fmt(fila.enCorte)}</td>
    </tr>
  );
}

function CuotasDeSexoYEdadBloque({ cuotas, cuentanEnLaTabla }: { cuotas: CuotasDeSexoYEdad; cuentanEnLaTabla: number }) {
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-res-panel mon-dis-cuotas"
      aria-labelledby="mon-dis-cuotas-titulo"
      /* C1: Sexo, Edad y Distritos con faltante son secciones independientes, cada una a su alto. */
      data-qa-geometry-group="territorial-avance-distritos-cuotas"
      data-qa-geometry-contract="intrinsic"
      titulo="Cuotas de sexo y edad"
      tituloId="mon-dis-cuotas-titulo"
      bajada={`${fmt(cuotas.gruposCerrados)} de ${fmt(cuotas.grupos)} ${cuotas.grupos === 1 ? "meta por distrito cumplida" : "metas por distrito cumplidas"}`}
    >
      <div className="mon-dis-cuotas-cifra">
        {cuotas.cerradas
          ? <EstadoChip label="Cuotas cerradas" tone="success" />
          : <EstadoChip label={`Faltan ${fmt(cuotas.faltan)} en distritos`} tone="warn" />}
        {cuotas.logradas !== cuentanEnLaTabla ? (
          <p className="mon-res-nota" role="note">
            <Info size={14} aria-hidden="true" />
            <span>
              La cuota suma {fmt(cuotas.logradas)} casos y la tabla {fmt(cuentanEnLaTabla)}: un caso cuya respuesta y manzana caen en distritos distintos cuenta en los dos.
            </span>
          </p>
        ) : null}
      </div>
      <ListaDeCuota titulo="Sexo" grupos={cuotas.sexo} sinGrupo={cuotas.sinGrupoDeSexo} />
      <ListaDeCuota titulo="Edad" grupos={cuotas.edad} />
      {cuotas.conFaltante.length ? (
        <div className="mon-dis-seccion">
          <h4 className="mon-dis-subtitulo">Distritos con faltante</h4>
          <table className="mon-dis-faltante">
            <thead>
              <tr>
                <th scope="col">Distrito</th>
                <th scope="col" className="is-num">Por sexo</th>
                <th scope="col" className="is-num">Por edad</th>
              </tr>
            </thead>
            <tbody>
              {cuotas.conFaltante.map((fila) => (
                <tr key={fila.clave}>
                  <th scope="row">{fila.nombre}</th>
                  <td className="is-num">{fmt(fila.faltanSexo)}</td>
                  <td className="is-num">{fmt(fila.faltanEdad)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </BloqueDeMonitoreo>
  );
}

function ListaDeCuota({ titulo, grupos, sinGrupo = 0 }: { titulo: string; grupos: readonly GrupoDeCuota[]; sinGrupo?: number }) {
  return (
    <div className="mon-dis-seccion">
      <h4 className="mon-dis-subtitulo">{titulo}</h4>
      {grupos.length ? (
        <ul className="mon-dis-grupos" data-qa-geometry-group={`territorial-distritos-${titulo.toLowerCase()}`} data-qa-geometry-contract="equal">
          {grupos.map((grupo, indice) => (
            <li key={grupo.clave} className={grupo.faltan > 0 ? "is-falta" : "is-completo"} data-qa-geometry-member={grupo.clave}>
              <span className="mon-dis-grupo-rotulo">{grupo.rotulo}</span>
              <span className="mon-dis-grupo-barra" aria-hidden="true">
                <i data-entra="llena" style={{ width: `${grupo.proporcion * 100}%`, "--i": indice } as CSSProperties} />
              </span>
              <span className="mon-dis-grupo-cifra">{fmt(grupo.logradas)} / {fmt(grupo.meta)}</span>
              <span className="mon-dis-grupo-estado">{grupo.faltan > 0 ? `Faltan ${fmt(grupo.faltan)} en distritos` : "Completa"}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mon-res-base" data-qa-geometry-empty="legitimo">Sin metas de {titulo.toLowerCase()} en la cuota.</p>
      )}
      {sinGrupo > 0 ? <p className="mon-res-base">{fmt(sinGrupo)} sin grupo de sexo</p> : null}
    </div>
  );
}

function Distribucion({ distribucion }: { distribucion: DistribucionDeLasQueCuentan }) {
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-res-panel mon-dis-cuotas"
      aria-labelledby="mon-dis-reparto-titulo"
      titulo="Sexo y edad de las efectivas"
      tituloId="mon-dis-reparto-titulo"
      bajada={distribucion.casos ? `${fmt(distribucion.casos)} ${distribucion.casos === 1 ? "encuesta" : "encuestas"}` : undefined}
    >
      {distribucion.casos ? (
        <>
          <ListaDeReparto titulo="Sexo" grupos={distribucion.sexo} />
          <ListaDeReparto titulo="Edad" grupos={distribucion.edad} />
        </>
      ) : (
        // C5, categoría 3: el corte de Distritos no trae las respuestas una a una (`response_audit`).
        <div data-qa-geometry-empty="desconexion">
          <EstadoVacio
            icono={<Users size={16} />}
            titulo="Sin sexo ni edad en este corte"
            descripcion="El estudio no declara cuotas de sexo y edad, y el corte no trae las respuestas una a una."
          />
        </div>
      )}
    </BloqueDeMonitoreo>
  );
}

function ListaDeReparto({ titulo, grupos }: { titulo: string; grupos: readonly GrupoDeDistribucion[] }) {
  return (
    <div className="mon-dis-seccion">
      <h4 className="mon-dis-subtitulo">{titulo}</h4>
      <ul className="mon-dis-grupos is-reparto" data-qa-geometry-group={`territorial-distritos-reparto-${titulo.toLowerCase()}`} data-qa-geometry-contract="equal">
        {grupos.map((grupo, indice) => (
          <li key={grupo.clave} data-qa-geometry-member={grupo.clave}>
            <span className="mon-dis-grupo-rotulo">{grupo.rotulo}</span>
            <span className="mon-dis-grupo-barra" aria-hidden="true">
              <i data-entra="llena" style={{ width: `${grupo.proporcion * 100}%`, "--i": indice } as CSSProperties} />
            </span>
            <span className="mon-dis-grupo-cifra">{fmt(grupo.casos)} ({pct(grupo.proporcion * 100)})</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const DistritosDeAvance = memo(DistritosDeAvanceImpl);
