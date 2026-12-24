import type { CSSProperties, ReactNode } from "react";

import { Clock } from "../../../../vendor/lucide-react";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { formatoDecimal } from "../../../../lib/formatoNumero";
import { BloqueDeMonitoreo } from "../BloqueDeMonitoreo";
import {
  fechaDelEnvio,
  corteEnTexto,
  duracionDeCaso,
  type CasoDeDuracion,
  type ModeloCalidadDuracion,
} from "./calidadDuracionModelo";
import { DuracionPorResponsable } from "./DuracionPorResponsable";
import { useFilasALaVista } from "./filasALaVista";
import { claveDe, fmt, minutos, pausasEnTexto, ROTULO_DE_ORIGEN } from "./FichaDelCaso";
import "./calidad-duracion.css";
import { Fecha } from "../../../../components/Fecha";

const pct = (parte: number, base: number) => (base > 0 ? `${formatoDecimal((100 * parte) / base, 1)} %` : "0 %");

/**
 * Control › Calidad, la duración (checklist-calidad-duracion-2026-11-19): las efectivas de menos del umbral del
 * estudio por responsable y caso por caso, la distribución en escala y las apartadas por formulario abierto.
 *
 * `onAbrirCaso` lleva el caso a la ficha propia del perfil (territorial: la Bandeja). Sin él, la ficha va al lado
 * de la tabla y el caso elegido queda en la dirección (`foco`).
 */
export function CalidadDeDuracion({
  modelo,
  rotuloResponsable,
  antetitulo,
  onAbrirCaso,
  conDistribucion = true,
  accionDelCaso,
}: {
  modelo: ModeloCalidadDuracion;
  /** "Encuestador" en territorial, "Operador" en telefónico, "Responsable" en acreditación. */
  rotuloResponsable: string;
  antetitulo?: ReactNode;
  onAbrirCaso?: (caso: CasoDeDuracion) => void;
  /** Territorial ya pinta la distribución junto a la del GPS, con estos mismos cortes. */
  conDistribucion?: boolean;
  /** Lo que el perfil deja hacer con un caso desde su ficha (telefónico: marcarlo para la supervisión). */
  accionDelCaso?: (caso: CasoDeDuracion) => ReactNode;
}) {
  const umbral = corteEnTexto(modelo.umbralSegundos);
  const muyCorta = corteEnTexto(modelo.muyCortaSegundos);
  const apartar = corteEnTexto(modelo.apartarSegundos);
  // Con un umbral de 2 min o menos no hay segundo corte: toda corta es muy corta.
  const conMuyCorta = modelo.muyCortaSegundos < modelo.umbralSegundos;

  if (!modelo.publicado || modelo.efectivas === 0 || modelo.conDuracion === 0) {
    const sinRespuestas = !modelo.publicado || modelo.efectivas === 0;
    return (
      <BloqueDeMonitoreo marco="kit" className="mon-cdur-panel" antetitulo={antetitulo} titulo={`Entrevistas de menos de ${umbral}`} data-qa-geometry-empty="legitimo">
        <EstadoVacio
          icono={<Clock size={15} />}
          titulo={sinRespuestas ? "Sin envíos válidos en el corte" : "Ningún envío válido trae duración"}
          descripcion={sinRespuestas
            ? "La duración aparece cuando la plataforma trae envíos válidos."
            : "La base no tiene columna de duración ni columnas de inicio y fin legibles."}
        />
      </BloqueDeMonitoreo>
    );
  }

  return (
    <>
      <BloqueDeMonitoreo
        marco="kit"
        className="mon-cdur-panel"
        aria-labelledby="mon-cdur-cortas"
        data-qa-geometry-member="cortas"
        antetitulo={antetitulo}
        titulo={`Entrevistas de menos de ${umbral}`}
        tituloId="mon-cdur-cortas"
        bajada={bajadaDeBase(modelo)}
      >
        <ul className={`mon-cdur-cifras${conMuyCorta ? "" : " is-tres"}`} data-qa-geometry-group="calidad-duracion-cifras" data-qa-geometry-contract="equal">
          <Cifra clave="corta" rotulo={`Menos de ${umbral}`} valor={modelo.menosDelUmbral} base={modelo.conDuracion} />
          {conMuyCorta ? <Cifra clave="muy-corta" rotulo={`De ellas, menos de ${muyCorta}`} valor={modelo.muyCortas} base={modelo.conDuracion} /> : null}
          <Cifra clave="normal" rotulo={`De ${umbral} a ${apartar}`} valor={modelo.normales} base={modelo.conDuracion} />
          <Cifra clave="apartada" rotulo={`Más de ${apartar}, apartadas`} valor={modelo.apartadas} base={modelo.conDuracion} />
        </ul>
        {modelo.menosDelUmbral ? null : (
          <p className="mon-cdur-base" data-qa-geometry-empty="legitimo">{`Ningún envío válido dura menos de ${umbral}.`}</p>
        )}
      </BloqueDeMonitoreo>
      <DuracionPorResponsable modelo={modelo} rotulo={rotuloResponsable} onAbrirCaso={onAbrirCaso} accionDelCaso={accionDelCaso} />
      {conDistribucion ? <Distribucion modelo={modelo} umbral={umbral} muyCorta={muyCorta} apartar={apartar} /> : null}
      <TiempoPorSeccion modelo={modelo} />
      <Apartadas modelo={modelo} rotulo={rotuloResponsable} apartar={apartar} />
      <RecuperadasPorAuditoria modelo={modelo} rotuloResponsable={rotuloResponsable} />
    </>
  );
}

/** "Sobre 812 efectivas con duración: 640 por auditoría y 172 por inicio y fin, 3 sin duración". */
function bajadaDeBase(modelo: ModeloCalidadDuracion): string {
  const sin = modelo.sinDuracion ? `, ${fmt(modelo.sinDuracion)} sin duración` : "";
  if (!modelo.conAuditoria) return `Sobre ${fmt(modelo.conDuracion)} envíos válidos con duración${sin}`;
  const porInicioFin = Math.max(0, modelo.conDuracion - modelo.conAuditoria);
  const origen = porInicioFin
    ? `${fmt(modelo.conAuditoria)} por auditoría y ${fmt(porInicioFin)} por inicio y fin`
    : `todas por auditoría`;
  return `Sobre ${fmt(modelo.conDuracion)} envíos válidos con duración: ${origen}${sin}`;
}

function Cifra({ clave, rotulo, valor, base }: { clave: string; rotulo: string; valor: number; base: number }) {
  return (
    <li className={`is-${clave}`} data-qa-geometry-member={clave}>
      <span className="mon-cdur-cifra-rotulo"><i aria-hidden="true" />{rotulo}</span>
      <p className="mon-cdur-cifra-valor"><b>{fmt(valor)}</b><span>({pct(valor, base)})</span></p>
    </li>
  );
}

function Distribucion({ modelo, umbral, muyCorta, apartar }: { modelo: ModeloCalidadDuracion; umbral: string; muyCorta: string; apartar: string }) {
  const enEscala = modelo.conDuracion - modelo.apartadas;
  const maximo = Math.max(1, ...modelo.distribucion.map((barra) => barra.casos));
  const tope = modelo.distribucion.length ? modelo.distribucion[modelo.distribucion.length - 1].hasta : 0;
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-cdur-panel"
      aria-labelledby="mon-cdur-distribucion"
      data-qa-geometry-member="distribucion"
      titulo="Distribución de la duración"
      tituloId="mon-cdur-distribucion"
      bajada={`${fmt(enEscala)} envíos válidos de hasta ${apartar}, la mitad central entre ${minutos(modelo.p25Minutos)} y ${minutos(modelo.p75Minutos)}`}
      acciones={(
        <span className="mon-cdur-leyenda" aria-hidden="true">
          <span className="is-muy-corta">{`Menos de ${muyCorta}`}</span>
          {modelo.muyCortaSegundos < modelo.umbralSegundos ? <span className="is-corta">{`De ${muyCorta} a ${umbral}`}</span> : null}
          <span className="is-normal">Normal</span>
        </span>
      )}
    >
      {modelo.distribucion.length ? (
        <div className="mon-cdur-escala">
        <ol className="mon-cdur-histograma" aria-label="Envíos válidos por tramo de duración">
          {modelo.distribucion.map((barra) => (
            <li
              key={barra.desde}
              className={`is-${barra.clase === "muy_corta" ? "muy-corta" : barra.clase}`}
              title={`${formatoDecimal(barra.desde, 1)} a ${formatoDecimal(barra.hasta, 1)} min: ${fmt(barra.casos)}`}
            >
              <span className="mon-cdur-barra" style={{ "--alto": `${(barra.casos / maximo) * 100}%` } as CSSProperties}>
                <span className="pulso-sr-only">{`${formatoDecimal(barra.desde, 1)} a ${formatoDecimal(barra.hasta, 1)} min: ${fmt(barra.casos)}`}</span>
              </span>
            </li>
          ))}
        </ol>
        <MarcaDeEscala minutos={modelo.umbralSegundos / 60} tope={tope} clase="is-umbral" rotulo={`${umbral}, umbral`} lado="izquierda" />
        {modelo.medianaMinutos != null ? <MarcaDeEscala minutos={modelo.medianaMinutos} tope={tope} clase="is-mediana" rotulo={`Mediana ${minutos(modelo.medianaMinutos)}`} lado="derecha" /> : null}
        </div>
      ) : (
        <p className="mon-cdur-base" data-qa-geometry-empty="legitimo">{`Ningún envío válido dura ${apartar} o menos.`}</p>
      )}
      {modelo.distribucion.length ? (
        <p className="mon-cdur-eje" aria-hidden="true">
          <span>0 min</span>
          <span>{`${formatoDecimal(modelo.distribucion[modelo.distribucion.length - 1].hasta, 1)} min`}</span>
        </p>
      ) : null}
    </BloqueDeMonitoreo>
  );
}

/** Una línea vertical sobre la escala del histograma, con su rótulo arriba (umbral del estudio y mediana). */
function MarcaDeEscala({ minutos: valor, tope, clase, rotulo, lado }: {
  minutos: number; tope: number; clase: string; rotulo: string; lado: "izquierda" | "derecha";
}) {
  if (!(tope > 0) || valor < 0 || valor > tope) return null;
  const posicion = (valor / tope) * 100;
  // El umbral rotula a su izquierda y la mediana a su derecha, para no pisarse; cerca del borde, hacia dentro.
  const aLaIzquierda = posicion > 80 || (lado === "izquierda" && posicion > 20);
  return (
    <span className={`mon-cdur-marca ${clase}${aLaIzquierda ? " is-izquierda" : ""}`} style={{ left: `${posicion}%` }} aria-hidden="true">
      <span>{rotulo}</span>
    </span>
  );
}

/** Las apartadas por formulario abierto, también para la vista de Duración territorial. */
export function ApartadasDeDuracion({ modelo, rotuloResponsable }: { modelo: ModeloCalidadDuracion; rotuloResponsable: string }) {
  return <Apartadas modelo={modelo} rotulo={rotuloResponsable} apartar={corteEnTexto(modelo.apartarSegundos)} />;
}

function Apartadas({ modelo, rotulo, apartar }: { modelo: ModeloCalidadDuracion; rotulo: string; apartar: string }) {
  const { visibles: casos, boton } = useFilasALaVista(modelo.casosApartados);
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-cdur-panel"
      aria-labelledby="mon-cdur-apartadas"
      data-qa-geometry-member="apartadas"
      titulo={`Apartadas: más de ${apartar}`}
      tituloId="mon-cdur-apartadas"
      bajada={`${fmt(modelo.apartadas)} ${modelo.apartadas === 1 ? "envío válido" : "envíos válidos"} ${modelo.conAuditoria ? `de más de ${apartar}` : "con el formulario abierto"}; no se revisan y no entran en la distribución ni en la mediana${modelo.notaApartados ? `. ${modelo.notaApartados}` : ""}`}
    >
      {casos.length ? (
        <div className="mon-cdur-tabla-marco" data-qa-geometry-capacity="owned">
          <table className="mon-cdur-tabla" aria-labelledby="mon-cdur-apartadas">
            <thead>
              <tr>
                <th scope="col">Caso</th>
                <th scope="col">{rotulo}</th>
                <th scope="col">Envío</th>
                <th scope="col" className="is-num">Duración</th>
                {modelo.conAuditoria ? <th scope="col">Origen</th> : null}
              </tr>
            </thead>
            <tbody>
              {casos.map((caso) => (
                <tr key={claveDe(caso)}>
                  <th scope="row">{caso.caso || caso.responseId || "Sin código"}</th>
                  <td>{caso.responsable}</td>
                  <td className="is-fecha"><Fecha valor={caso.fecha}>{caso.fecha ? fechaDelEnvio(caso.fecha) : "Sin fecha"}</Fecha></td>
                  <td className="is-num">{duracionDeCaso(caso.segundos)}</td>
                  {modelo.conAuditoria ? <td>{ROTULO_DE_ORIGEN[caso.origen ?? ""]}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
          {boton}
        </div>
      ) : (
        <p className="mon-cdur-base" data-qa-geometry-empty="legitimo">{`Ningún envío válido pasa de ${apartar}.`}</p>
      )}
    </BloqueDeMonitoreo>
  );
}

/**
 * Tiempo por sección del formulario sobre las efectivas con auditoría: la mediana de cada sección con su barra, la
 * mitad central (P25 a P75) y su parte del tiempo activo. Sin auditoría no se pinta.
 */
export function TiempoPorSeccion({ modelo }: { modelo: ModeloCalidadDuracion }) {
  if (!modelo.conAuditoria) return null;
  const maximo = Math.max(0, ...modelo.secciones.map((fila) => fila.medianaMinutos ?? 0));
  const base = modelo.conAuditoriaEnEscala;
  const ilegibles = modelo.auditoriaIlegible
    ? `. ${fmt(modelo.auditoriaIlegible)} ${modelo.auditoriaIlegible === 1 ? "registro de auditoría ilegible: ese envío se mide" : "registros de auditoría ilegibles: esos envíos se miden"} por inicio y fin`
    : "";
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-cdur-panel"
      aria-labelledby="mon-cdur-secciones"
      data-qa-geometry-member="secciones"
      titulo="Tiempo por sección"
      tituloId="mon-cdur-secciones"
      bajada={`Mediana de cada sección sobre ${fmt(base)} ${base === 1 ? "envío válido" : "envíos válidos"} con auditoría y de hasta ${corteEnTexto(modelo.apartarSegundos)}, sin las pausas${ilegibles}`}
    >
      {modelo.secciones.length ? (
        <div className="mon-cdur-tabla-marco" data-qa-geometry-capacity="owned">
          <table className="mon-cdur-tabla mon-cdur-secciones" aria-labelledby="mon-cdur-secciones">
            <thead>
              <tr>
                <th scope="col">Sección</th>
                <th scope="col" className="is-barra"><span className="pulso-sr-only">Mediana en la escala</span></th>
                <th scope="col" className="is-num">Mediana</th>
                <th scope="col" className="is-num">Mitad central</th>
                <th scope="col" className="is-num">% del tiempo</th>
              </tr>
            </thead>
            <tbody>
              {modelo.secciones.map((fila) => (
                <tr key={fila.seccion}>
                  <th scope="row">{fila.seccion}</th>
                  <td className="is-barra" aria-hidden="true">
                    <span className="mon-cdur-seccion-barra" style={{ "--ancho": `${maximo > 0 ? ((fila.medianaMinutos ?? 0) / maximo) * 100 : 0}%` } as CSSProperties} />
                  </td>
                  <td className="is-num">{minutos(fila.medianaMinutos)}</td>
                  <td className="is-num">{fila.p25Minutos != null && fila.p75Minutos != null ? `${formatoDecimal(fila.p25Minutos, 1)} a ${formatoDecimal(fila.p75Minutos, 1)} min` : "sin dato"}</td>
                  <td className="is-num">{fila.porcentaje == null ? "sin dato" : `${formatoDecimal(fila.porcentaje, 1)} %`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mon-cdur-base" data-qa-geometry-empty="legitimo">Los registros de auditoría no traen secciones: el formulario no tiene grupos.</p>
      )}
    </BloqueDeMonitoreo>
  );
}

/** Las efectivas que fin menos inicio dejaba apartadas y que la duración activa devuelve a la escala. */
export function RecuperadasPorAuditoria({ modelo, rotuloResponsable }: { modelo: ModeloCalidadDuracion; rotuloResponsable: string }) {
  const { visibles: casos, boton } = useFilasALaVista(modelo.casosRecuperados);
  if (!modelo.conAuditoria) return null;
  const apartar = corteEnTexto(modelo.apartarSegundos);
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-cdur-panel"
      aria-labelledby="mon-cdur-recuperadas"
      data-qa-geometry-member="recuperadas"
      titulo="Recuperadas por auditoría"
      tituloId="mon-cdur-recuperadas"
      bajada={`${fmt(modelo.recuperadas)} ${modelo.recuperadas === 1 ? "envío válido pasaba" : "envíos válidos pasaban"} de ${apartar} por inicio y fin; sin las pausas ${modelo.recuperadas === 1 ? "entra" : "entran"} en la escala${modelo.notaRecuperados ? `. ${modelo.notaRecuperados}` : ""}`}
    >
      {casos.length ? (
        <div className="mon-cdur-tabla-marco" data-qa-geometry-capacity="owned">
          <table className="mon-cdur-tabla" aria-labelledby="mon-cdur-recuperadas">
            <thead>
              <tr>
                <th scope="col">Caso</th>
                <th scope="col">{rotuloResponsable}</th>
                <th scope="col">Envío</th>
                <th scope="col" className="is-num">Inicio y fin</th>
                <th scope="col" className="is-num">Duración activa</th>
                <th scope="col" className="is-num">Pausas</th>
              </tr>
            </thead>
            <tbody>
              {casos.map((caso) => (
                <tr key={claveDe(caso)}>
                  <th scope="row">{caso.caso || caso.responseId || "Sin código"}</th>
                  <td>{caso.responsable}</td>
                  <td className="is-fecha"><Fecha valor={caso.fecha}>{caso.fecha ? fechaDelEnvio(caso.fecha) : "Sin fecha"}</Fecha></td>
                  <td className="is-num">{caso.inicioFinSegundos == null ? "sin dato" : duracionDeCaso(caso.inicioFinSegundos)}</td>
                  <td className="is-num">{duracionDeCaso(caso.segundos)}</td>
                  <td className="is-num">{pausasEnTexto(caso)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {boton}
        </div>
      ) : (
        <p className="mon-cdur-base" data-qa-geometry-empty="legitimo">{`Ningún envío válido con auditoría pasaba de ${apartar} por inicio y fin.`}</p>
      )}
    </BloqueDeMonitoreo>
  );
}
