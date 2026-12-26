import { Termino } from "../../../../../components/Termino";
import { ArrowRightLeft } from "../../../../../vendor/lucide-react";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { LoadingBlock } from "../../../../../components/States";
import type { ChromeStatusTone } from "../../../../../components/ModuleCommandBar";
import type { CasoDeUmpConGps, EstadoDeCasoUmp } from "../../../../../api/monitoreoCasosUmp";
import { celdaEnFrase, fmt, rotuloDeAplicador } from "../rotulos";
import { CuotaPorVariable } from "../avance/CuotaPorVariable";
import { ROTULO_DE_ESTADO_DE_CASO, tiempoDesdeElAnterior } from "../avance/exploracionModel";
import type { FichaDeUmp } from "../avance/fichaUmpModel";
import { rotuloDeSexo } from "../avance/fichaUmpModel";
import type { ClaveDeAccion } from "../avance/manzanaEnUsoModelo";
import { rotuloDeMotivo } from "../avance/resumenModel";
import type { FilaDeUmpAvance } from "../avance/umpsModel";
import { normalizeRouteBlockCode } from "../../../routeCoverageModel";
import { cuandoDeCaso, fraseDeObservacion, rotuloDeManzana, textoDeMetros } from "./modeloRecorrido";
import { avisoDeCoordinacion, lista } from "./avisoDeCoordinacion";
import { duracionLegible } from "./duracion";
import { fraseDeLaManzanaCercana, type IndiceDeManzanas } from "../control/gpsJornadaModel";
import { lineaDeUmpCorregida } from "../control/umpCorregida";

const TONO_DE_CASO: Record<EstadoDeCasoUmp, ChromeStatusTone> = {
  cuenta: "success",
  observacion: "warn",
  no_cuenta: "danger",
  anulado_efectiva: "danger",
  anulado_sin_consentimiento: "danger",
};

const TONO_DE_UMP = { pendiente: "warn", subsanada: "info", completa: "success" } as const;

function plural(n: number, uno: string, varios: string): string {
  return `${fmt(n)} ${n === 1 ? uno : varios}`;
}

function duracion(segundos: number | null): string {
  return duracionLegible(segundos) ?? "Sin dato";
}

/** El caso elegido en el mapa, la lista o la historia. */
export function TarjetaDelCaso({
  caso,
  casos,
  manzanas,
}: {
  caso: CasoDeUmpConGps;
  casos: readonly CasoDeUmpConGps[];
  manzanas?: IndiceDeManzanas;
}) {
  // La manzana más cercana de la muestra va aparte sólo cuando no es la del propio formulario.
  const cercanaEsOtra = caso.lat != null && Boolean(caso.manzanaCercanaId)
    && normalizeRouteBlockCode(caso.manzanaCercanaId ?? "") !== normalizeRouteBlockCode(caso.idManzana);
  const sexo = rotuloDeSexo(caso.sexo);
  const celda = [sexo === "Sin dato" ? "" : celdaEnFrase(sexo), caso.edad != null ? `${fmt(caso.edad)} años` : ""].filter(Boolean).join(", ");
  const correccion = lineaDeUmpCorregida(caso);
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-rgps-bloque mon-rgps-caso"
      titulo={`Caso ${fmt(caso.orden)}`}
      acciones={<EstadoChip label={ROTULO_DE_ESTADO_DE_CASO[caso.estado]} tone={TONO_DE_CASO[caso.estado]} />}
    >
      <dl className="mon-rgps-datos">
        <div><dt>Cuándo</dt><dd>{cuandoDeCaso(caso)}</dd></div>
        <div><dt>Encuestador</dt><dd>{rotuloDeAplicador(caso.aplicador || caso.codigoPulso)}</dd></div>
        <div><dt>Ritmo</dt><dd>{tiempoDesdeElAnterior(caso, casos)}</dd></div>
        <div><dt>Celda</dt><dd>{celda || "Sin dato"}</dd></div>
        <div><dt>Distancia a la manzana de su UMP</dt><dd>{caso.lat == null ? "Sin GPS" : textoDeMetros(caso.distanciaPropiaM ?? null)}</dd></div>
        <div><dt>Duración</dt><dd>{duracion(caso.duracionSegundos)}</dd></div>
      </dl>
      {correccion ? <p className="mon-rgps-base">{correccion}</p> : null}
      {cercanaEsOtra ? (
        <p className="mon-rgps-base">{fraseDeLaManzanaCercana(caso.manzanaCercanaId ?? "", caso.distanciaCercanaM ?? null, manzanas)}</p>
      ) : null}
      {lista(caso.motivos).length ? (
        <p className="mon-rgps-base">{fraseDeObservacion(lista(caso.motivos), rotuloDeMotivo)}</p>
      ) : null}
    </BloqueDeMonitoreo>
  );
}

/**
 * "Levantados 6, 1 cedido por subsanación, 2 en observación. Falta real: 1." Con casos en las dos manzanas que
 * suman a la UMP (ADR 0149 §4), el reparto entre ambas, y la falta se nombra por la manzana donde la mide el motor:
 * "Levantados 7 (4 en el reemplazo y 3 en la titular). Falta en el reemplazo: 4."
 */
function fraseDeLevantados(ficha: FichaDeUmp, fila: FilaDeUmpAvance): string {
  const otra = fila.base.sumanDeLaOtra;
  const enUso = fila.base.reemplazo ? "el reemplazo" : "la titular";
  const laOtra = fila.base.reemplazo ? "la titular" : "el reemplazo";
  const partes = [otra > 0
    ? `Levantados ${fmt(ficha.levantadas)} (${fmt(ficha.levantadas - otra)} en ${enUso} y ${fmt(otra)} en ${laOtra})`
    : `Levantados ${fmt(ficha.levantadas)}`];
  if (fila.base.perdida) partes.push(`${plural(fila.base.perdida, "cedido", "cedidos")} por subsanación`);
  if (fila.base.ganancia) partes.push(`${plural(fila.base.ganancia, "recibido", "recibidos")} por subsanación`);
  if (fila.observacion) partes.push(`${fmt(fila.observacion)} en observación`);
  const falta = otra > 0 ? `Falta en ${enUso}` : "Falta real";
  return `${partes.join(", ")}.${fila.base.falta > 0 ? ` ${falta}: ${fmt(fila.base.falta)}.` : ""}`;
}

/**
 * Ficha de la UMP en el lateral del recorrido: estado, a quién se asignó,
 * quiénes llegaron, lo que cuenta frente a la meta, el aviso de la manzana en
 * uso, la cuota por variable, la subsanación sugerida y sus casos.
 */
export function FichaDelRecorrido({
  ficha,
  fila,
  casos,
  cargandoCasos,
  elegido,
  variables,
  momento,
  onElegirCaso,
  onAccion,
  onSugerencia,
}: {
  ficha: FichaDeUmp;
  fila: FilaDeUmpAvance;
  /** Los casos con GPS y hora; `null` mientras llegan o si fallaron. */
  casos: readonly CasoDeUmpConGps[] | null;
  cargandoCasos: boolean;
  elegido: string | null;
  /** La cuota por variable; en la reproducción, la reconstruida con lo llegado. */
  variables: FichaDeUmp["variables"];
  /** "14/06, 16:58" en la reproducción; vacío con el corte entero. */
  momento: string;
  onElegirCaso: (id: string) => void;
  onAccion: (clave: ClaveDeAccion, umpId: string) => void;
  onSugerencia: () => void;
}) {
  const aviso = avisoDeCoordinacion(fila.manzanaEnUso);
  const cuota = lista(variables);
  const enUsoReemplazo = ficha.tipo === "Reemplazo";
  const lugar = `${ficha.distrito}, ${enUsoReemplazo ? `en uso ${rotuloDeManzana(ficha.ump, true)}, ` : ""}manzana ${ficha.manzana}`;
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-rgps-bloque mon-rgps-ficha"
      titulo={`UMP ${ficha.ump}`}
      bajada={lugar}
      acciones={<EstadoChip label={ficha.rotuloDeEstado} tone={TONO_DE_UMP[ficha.estado]} />}
    >
      <dl className="mon-rgps-datos">
        <div><dt>Asignada a</dt><dd>{ficha.aplicador}</dd></div>
        <div><dt>Último formulario</dt><dd>{fila.base.ultimoCaso || "Sin formularios"}</dd></div>
      </dl>
      {ficha.llegaron || ficha.origen ? (
        <p className="mon-rgps-base">{[ficha.llegaron, ficha.origen].filter(Boolean).join(". ")}</p>
      ) : null}
      <dl className="mon-rgps-cifras" data-qa-geometry-group="territorial-recorrido-cifras" data-qa-geometry-contract="equal">
        <div><dt><Termino>Efectivas</Termino></dt><dd><b>{fmt(ficha.cuentan)}</b> de {fmt(ficha.meta)}</dd></div>
        <div><dt>En el corte</dt><dd><b>{ficha.enCorte == null ? "Sin dato" : fmt(ficha.enCorte)}</b>{ficha.noCuentan ? ` (${plural(ficha.noCuentan, "no cuenta", "no cuentan")})` : ""}</dd></div>
      </dl>
      <p className="mon-rgps-base">{fraseDeLevantados(ficha, fila)}</p>
      {aviso ? (
        <div className="mon-rgps-aviso" role="note">
          <span>{aviso.texto}</span>
          <span className="mon-rgps-aviso-acciones">
            {aviso.acciones.map((accion) => (
              <button data-estilo-propio key={accion.clave} type="button" className="mon-rgps-enlace" onClick={() => onAccion(accion.clave, aviso.umpId)}>
                {accion.rotulo}
              </button>
            ))}
          </span>
        </div>
      ) : null}
      {cuota.length ? <p className="mon-rgps-subtitulo">Cuota por variable{fila.base.sumanDeLaOtra > 0 ? ` en ${fila.base.reemplazo ? "el reemplazo" : "la titular"}` : ""}{momento ? <span className="mon-rgps-momento"> al {momento}</span> : null}</p> : null}
      <CuotaPorVariable variables={cuota} titulo={`Cuota de la UMP ${ficha.ump}`} />
      {ficha.sugerencia ? (
        <div className="mon-rgps-aviso" role="note">
          <ArrowRightLeft size={14} aria-hidden="true" />
          <span>Subsanación sugerida desde la {ficha.sugerencia}</span>
          <button type="button" data-estilo-propio className="mon-rgps-enlace" onClick={onSugerencia}>Revisar</button>
        </div>
      ) : null}
      <p className="mon-rgps-subtitulo">Casos de la UMP</p>
      <CasosDeLaUmp ficha={ficha} casos={casos} cargando={cargandoCasos} elegido={elegido} onElegir={onElegirCaso} />
    </BloqueDeMonitoreo>
  );
}

function CasosDeLaUmp({
  ficha,
  casos,
  cargando,
  elegido,
  onElegir,
}: {
  ficha: FichaDeUmp;
  casos: readonly CasoDeUmpConGps[] | null;
  cargando: boolean;
  elegido: string | null;
  onElegir: (id: string) => void;
}) {
  if (casos?.length) {
    return (
      <ol className="mon-rgps-casos" aria-label={`Casos de la UMP ${ficha.ump}`} data-qa-geometry-capacity="owned">
        {casos.map((caso) => (
          <li key={caso.id}>
            <button type="button" data-estilo-propio aria-pressed={elegido === caso.id} onClick={() => onElegir(caso.id)}>
              <span className={`mon-rgps-num is-caso-${caso.estado}`} aria-hidden="true">{caso.orden}</span>
              <span>{cuandoDeCaso(caso)}</span>
              <span>{[rotuloDeSexo(caso.sexo), caso.edad != null ? fmt(caso.edad) : ""].filter(Boolean).join(", ")}</span>
              <span className="mon-rgps-cifra">{caso.lat == null ? "Sin GPS" : textoDeMetros(caso.distanciaPropiaM ?? null)}</span>
            </button>
          </li>
        ))}
      </ol>
    );
  }
  if (cargando) return <LoadingBlock label="Trayendo los formularios de la UMP" variant="inline" />;
  if (ficha.casos?.length) {
    return (
      <ol className="mon-rgps-casos" aria-label={`Casos de la UMP ${ficha.ump}`}>
        {ficha.casos.map((caso) => (
          <li key={caso.id}>
            <span className="mon-rgps-caso-fila">
              <span>{caso.fecha}{caso.hora ? `, ${caso.hora}` : ""}</span>
              <span>{caso.sexo}, {caso.edad}</span>
              <span className="mon-rgps-cifra">{caso.rotuloDeEstado}</span>
            </span>
          </li>
        ))}
      </ol>
    );
  }
  return <p className="mon-rgps-base">Sin casos en el corte.</p>;
}
