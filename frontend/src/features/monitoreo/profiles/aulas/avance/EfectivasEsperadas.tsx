import { EstadoChip } from "../../../../../components/EstadoChip";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { fechaCorta } from "../../../../../lib/formatoFecha";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { fmt } from "../kpisDeAulas";
import { fraseDelRendimiento, fraseDeEsperadas, type EsperadasDelGrupo, type LecturaDeEsperadas } from "./efectivasEsperadasModelo";
import "./efectivasEsperadas.css";

const CHIP: Record<LecturaDeEsperadas, { label: string; tone: "success" | "warn" | "danger" | "neutral" }> = {
  alcanza: { label: "Alcanza con lo agendado", tone: "success" },
  puede: { label: "Alcanza con el rendimiento medio", tone: "warn" },
  "no-alcanza": { label: "No alcanza con lo agendado", tone: "danger" },
  "sin-agenda": { label: "Sin aulas agendadas", tone: "danger" },
  "sin-calculo": { label: "Sin rendimiento comparable", tone: "neutral" },
};

/** Más aulas que éstas van detrás de "aulas más": la tarjeta mide lo mismo en todas. */
const AULAS_A_LA_VISTA = 6;

function Aulas({ grupo }: { grupo: EsperadasDelGrupo }) {
  const filas = (aulas: EsperadasDelGrupo["aulas"]) => aulas.map((aula) => (
    <li key={aula.codigo}>
      <b>{aula.codigo}</b>
      <span>{fechaCorta(aula.fecha)}</span>
      <span className="aulas-pf-num">{`${fmt(aula.alumnos)} alumnos`}</span>
    </li>
  ));
  const resto = grupo.aulas.slice(AULAS_A_LA_VISTA);
  return (
    <div className="aulas-pfe-aulas">
      <ul aria-label={`Aulas agendadas de ${grupo.nombre}`}>{filas(grupo.aulas.slice(0, AULAS_A_LA_VISTA))}</ul>
      {resto.length ? (
        <details>
          <summary>{resto.length === 1 ? "1 aula más" : `${fmt(resto.length)} aulas más`}</summary>
          <ul>{filas(resto)}</ul>
        </details>
      ) : null}
    </div>
  );
}

function Grupo({ grupo }: { grupo: EsperadasDelGrupo }) {
  const [, escribirFoco] = useFocoMonitoreo();
  // La barra llega a la cuota; lo que pase de ella no suma.
  const total = grupo.logradas + grupo.faltan;
  const parte = (n: number) => `${(100 * Math.min(n, grupo.faltan)) / total}%`;
  const desde = grupo.desde ?? 0;
  const hasta = grupo.hasta ?? 0;
  const pideReservas = grupo.lectura === "no-alcanza" || grupo.lectura === "sin-agenda";
  const rendimiento = fraseDelRendimiento(grupo);
  return (
    <li className="aulas-pfe-grupo">
      <div className="aulas-pfe-linea">
        <h4>{grupo.nombre}</h4>
        <EstadoChip {...CHIP[grupo.lectura]} />
      </div>
      <p className="aulas-pfe-frase"><b>{`Faltan ${fmt(grupo.faltan)}.`}</b> {grupo.lectura === "sin-agenda" ? null : fraseDeEsperadas(grupo)}</p>
      <span
        className="aulas-pfe-barra"
        role="img"
        aria-label={`${fmt(grupo.logradas)} logradas, ${grupo.hasta == null ? "sin cálculo de esperadas" : `entre ${fmt(desde)} y ${fmt(hasta)} esperadas`} y ${fmt(grupo.faltan)} por lograr`}
      >
        <i className="is-logradas" style={{ width: `${(100 * grupo.logradas) / total}%` }} />
        <i className="is-desde" style={{ width: parte(desde) }} />
        <i className="is-hasta" style={{ width: `calc(${parte(hasta)} - ${parte(desde)})` }} />
      </span>
      {grupo.aulas.length ? <Aulas grupo={grupo} /> : null}
      {rendimiento || pideReservas ? (
        <div className="aulas-pfe-pie">
          {rendimiento ? <p>{rendimiento}</p> : null}
          {pideReservas ? (
            <PulsoButton
              variant="secondary"
              size="sm"
              onClick={() => escribirFoco(`facultad:${grupo.valor}`, { seccion: "modelo", pestana: "muestra", panel: "banco" })}
            >
              Reservas de la facultad
            </PulsoButton>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/** Lo que darían las aulas agendadas de cada facultad a la que le faltan efectivas. */
export function EfectivasEsperadas({ grupos }: { grupos: readonly EsperadasDelGrupo[] }) {
  if (!grupos.length) return null;
  return (
    <section className="aulas-pf-panel aulas-pfe" aria-labelledby="aulas-pfe-titulo">
      <header className="aulas-pf-cabecera">
        <h3 id="aulas-pfe-titulo" className="aulas-pf-titulo">Efectivas esperadas de las aulas agendadas</h3>
        <span className="aulas-pfe-leyenda" aria-hidden="true">
          <span className="is-logradas">Logradas</span>
          <span className="is-desde">Con el rendimiento más bajo</span>
          <span className="is-hasta">Con el rendimiento medio</span>
        </span>
      </header>
      <ul className="aulas-pfe-lista">{grupos.map((grupo) => <Grupo key={grupo.clave} grupo={grupo} />)}</ul>
    </section>
  );
}
