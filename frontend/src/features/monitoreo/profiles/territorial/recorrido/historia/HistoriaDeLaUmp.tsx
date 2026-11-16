import { useMemo, type CSSProperties, type ReactElement } from "react";
import { BloqueDeMonitoreo } from "../../../../core/BloqueDeMonitoreo";
import type { CasoDeUmpConGps } from "../../../../../../api/monitoreoCasosUmp";
import { fmt } from "../../rotulos";
import { PistaDeHorario, type EstadoDeMarca } from "../../lienzo/PistaDeHorario";
import { armarPista } from "../../lienzo/carrilesDeHorario";
import type { RegistroDeLlegadas } from "../../lienzo/animacion";
import { ROTULO_DE_ESTADO_EN_CAPA, estadoEnCapa } from "../modeloRecorrido";
import { duracionLegible } from "../duracion";
import type { CapituloDelRecorrido, HistoriaDelRecorrido } from "./modeloHistoria";
import "./historia.css";

/**
 * Color de cada jornada, en el orden en que aparecen: navy, pizarra, verde y,
 * sólo en la cuarta, el granate del módulo. Sin ámbar (el contorno de "en
 * observación") ni rojo (anulado); `--pulso-info-fg` tampoco, porque en
 * Monitoreo resuelve al granate del módulo y lo repetía junto a la observación.
 */
const TONOS_DE_JORNADA = [
  "var(--pulso-brand-navy)",
  "color-mix(in srgb, var(--pulso-brand-navy) 62%, var(--pulso-surface))",
  "var(--pulso-success-fg)",
  "var(--pulso-module-monitoring)",
  "var(--pulso-accent-steel)",
];
export const tonoDeJornada = (indice: number) => TONOS_DE_JORNADA[Math.max(0, indice) % TONOS_DE_JORNADA.length];

const COLOR_DE_ESTADO = {
  cuenta: "var(--pulso-brand-navy)",
  observacion: "var(--pulso-warn-accent)",
  "no-cuenta": "var(--pulso-text-faint)",
  anulado: "var(--pulso-danger-fg)",
} as const;

function enFrase(n: number, singular: string, plural: string): string {
  return `${fmt(n)} ${n === 1 ? singular : plural}`;
}

function detalleDeJornada(capitulo: CapituloDelRecorrido): string {
  const cuentan = capitulo.formularios.filter((formulario) => formulario.contaba).length;
  const observacion = capitulo.formularios.filter((formulario) => formulario.resultado === "observacion").length;
  return `${enFrase(capitulo.formularios.length, "formulario", "formularios")}, ${enFrase(cuentan, "cuenta", "cuentan")}${observacion ? `; ${fmt(observacion)} en observación` : ""}`;
}

/**
 * Historia de la UMP bajo el mapa del recorrido. Arriba, una casilla por
 * formulario que cuenta (del color de su jornada) hasta la raya de la meta, y
 * la frase con la cuenta. Debajo, una fila por capítulo con su pista de
 * horario. En la reproducción se llena a la vez que el mapa.
 */
export function HistoriaDeLaUmp({
  modelo,
  casos,
  reproduciendo,
  llegados,
  registro,
  elegido,
  onElegirCaso,
  onCapitulo,
}: {
  modelo: HistoriaDelRecorrido;
  casos: ReadonlyMap<string, CasoDeUmpConGps>;
  reproduciendo: boolean;
  /** Ids llegados en la reproducción; `null` con el corte entero. */
  llegados: ReadonlySet<string> | null;
  registro: RegistroDeLlegadas;
  elegido: string | null;
  onElegirCaso: (id: string) => void;
  onCapitulo: (capitulo: CapituloDelRecorrido) => void;
}) {
  const ahora = performance.now();
  const jornadas = modelo.capitulos.filter((capitulo) => capitulo.tipo === "jornada");
  const pistas = useMemo(() => new Map(modelo.capitulos.map((capitulo) => [capitulo.clave, armarPista(capitulo.formularios.flatMap((formulario) => {
    const caso = casos.get(formulario.id);
    return caso ? [{ id: caso.id, hora: caso.hora24 || caso.hora, duracionSegundos: caso.duracionSegundos }] : [];
  }))])), [casos, modelo.capitulos]);

  if (!modelo.capitulos.length) {
    return (
      <BloqueDeMonitoreo marco="kit" className="mon-hist" titulo={`Historia de la UMP ${modelo.ump}`}>
        <p className="mon-hist-base">La manzana en uso no tiene formularios, anulaciones ni subsanaciones en el corte.</p>
      </BloqueDeMonitoreo>
    );
  }

  const huecos = Math.max(0, modelo.meta - modelo.casillas.length);
  const raya = <span key="meta" className="mon-hist-meta" aria-hidden="true"><b>Meta {fmt(modelo.meta)}</b></span>;
  const piezas: ReactElement[] = [];
  modelo.casillas.forEach((casilla, indice) => {
    if (indice === modelo.meta) piezas.push(raya);
    const estilo = { "--mon-hist-tono": tonoDeJornada(casilla.tono) } as CSSProperties;
    piezas.push(
      <button
        key={casilla.id}
        type="button"
        data-estilo-propio
        className={`mon-hist-casilla mon-hist-formulario${casilla.observacion ? " is-observacion" : ""}${reproduciendo && registro.reciente(casilla.id, ahora) ? " is-nueva" : ""}`}
        aria-pressed={elegido === casilla.id}
        title={`Formulario ${casilla.numero ?? ""}, ${casilla.hora}${casilla.perfil ? `, ${casilla.perfil}` : ""}${casilla.observacion ? ", en observación" : ""}`}
        style={estilo}
        onClick={() => onElegirCaso(casilla.id)}
      >
        <span className="mon-hist-casilla-cabeza">
          <b>{casilla.numero ?? ""}</b>
          <span>{casilla.hora}</span>
        </span>
        <span>{casilla.sexo}</span>
        <span>{casilla.edad}</span>
      </button>,
    );
  });
  for (let i = 0; i < huecos; i += 1) {
    if (modelo.casillas.length + i === modelo.meta) piezas.push(raya);
    piezas.push(<span key={`vacia-${i}`} className="mon-hist-casilla is-vacia" aria-hidden="true" />);
  }
  if (modelo.casillas.length + huecos === modelo.meta) piezas.push(raya);
  for (const subsanacion of modelo.subsanaciones) {
    piezas.push(
      <span key={subsanacion.clave} className="mon-hist-casilla is-subsanacion" title={subsanacion.texto}>
        {subsanacion.delta > 0 ? "+" : "−"}{fmt(Math.abs(subsanacion.delta))}
      </span>,
    );
  }

  const estadoDeMarca = (id: string): EstadoDeMarca => {
    if (!llegados) return "normal";
    if (!llegados.has(id)) return "espera";
    return registro.reciente(id, ahora) ? "nueva" : "normal";
  };
  const colorDeMarca = (id: string) => {
    const caso = casos.get(id);
    return caso ? COLOR_DE_ESTADO[estadoEnCapa(caso)] : "var(--pulso-text-faint)";
  };
  const tituloDeMarca = (id: string) => {
    const caso = casos.get(id);
    if (!caso) return "Formulario";
    const duracion = duracionLegible(caso.duracionSegundos);
    const minutos = duracion ? `, ${duracion}` : "";
    return `Formulario ${caso.orden}, ${caso.hora24 || caso.hora}${minutos}, ${ROTULO_DE_ESTADO_EN_CAPA[estadoEnCapa(caso)].toLowerCase()}`;
  };

  return (
    <BloqueDeMonitoreo marco="kit" className="mon-hist" titulo={`Historia de la UMP ${modelo.ump}`}>
      <div className="mon-hist-casillas" role="group" aria-label={`Formularios que cuentan en la UMP ${modelo.ump} frente a la meta de ${fmt(modelo.meta)}`}>
        {piezas}
      </div>
      <p className="mon-hist-frase">{modelo.frase}</p>
      {!modelo.cuadra ? (
        <p className="mon-hist-base">Las casillas suman {fmt(modelo.neto)} y el corte dice {fmt(modelo.cuentanHoy)}: hay formularios en la otra manzana o sin fecha.</p>
      ) : null}
      <span className="mon-hist-leyenda">
        {jornadas.map((capitulo) => (
          <span key={capitulo.clave}><i style={{ background: tonoDeJornada(capitulo.tono) }} />{capitulo.fecha}</span>
        ))}
        <span><i className="is-observacion" />En observación</span>
        {modelo.subsanaciones.length ? <span><i className="is-subsanacion" />Subsanación</span> : null}
        <span><i className="is-vacia" />Por llenar</span>
      </span>
      <ol className="mon-hist-capitulos">
        {modelo.capitulos.map((capitulo) => {
          const pista = pistas.get(capitulo.clave);
          const esJornada = capitulo.tipo === "jornada";
          return (
            <li key={capitulo.clave} className={`mon-hist-capitulo${capitulo.visto ? "" : " is-pendiente"}`}>
              <button type="button" data-estilo-propio className="mon-hist-capitulo-info" onClick={() => onCapitulo(capitulo)}>
                <span
                  className={`mon-hist-numero${esJornada ? " is-jornada" : ""}`}
                  style={esJornada ? { background: tonoDeJornada(capitulo.tono) } : undefined}
                  aria-hidden="true"
                >
                  {capitulo.numero}
                </span>
                <span className="mon-hist-capitulo-texto">
                  <b>{capitulo.fecha}{capitulo.tipo === "anulacion" ? ", anulación" : capitulo.tipo !== "jornada" ? ", subsanación" : ""}</b>
                  {esJornada ? <small>{capitulo.encuestador}</small> : null}
                  <small>{esJornada ? detalleDeJornada(capitulo) : capitulo.texto}</small>
                </span>
              </button>
              <div className="mon-hist-capitulo-pista">
                {esJornada && pista ? (
                  <PistaDeHorario
                    pista={pista}
                    etiqueta={`Horario del ${capitulo.fecha}`}
                    colorDe={colorDeMarca}
                    numeroDe={(id) => casos.get(id)?.orden ?? ""}
                    tituloDe={tituloDeMarca}
                    estadoDe={estadoDeMarca}
                    elegido={elegido}
                    onElegir={onElegirCaso}
                  />
                ) : null}
              </div>
              <div className="mon-hist-capitulo-total">
                <b>{capitulo.visto ? `${fmt(llegados ? capitulo.actual : capitulo.acumulado)} de ${fmt(modelo.meta)}` : "Aún no"}</b>
                <span>{capitulo.delta >= 0 ? "+" : "−"}{fmt(Math.abs(capitulo.delta))}</span>
              </div>
            </li>
          );
        })}
      </ol>
    </BloqueDeMonitoreo>
  );
}
