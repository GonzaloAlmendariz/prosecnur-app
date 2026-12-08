// "Cómo funciona" de un experimento (pedido de Gonzalo, 2026-12-02; patrón aprobado sobre Lista): un panel lateral
// con una animación de cinco pasos y su texto. Avanza solo y se puede pausar, retroceder o repetir. Con movimiento
// reducido no avanza solo y los pasos aparecen sin desplazamiento.

import { Fragment, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, CirclePlay, RotateCcw } from "../../../../vendor/lucide-react";
import { Sideover } from "../../../../components/Sideover";
import { ESCENAS } from "./escenas";
import { GUIONES, type PasoGuion, type TipoExperimento } from "./guiones";
import { PANEL_COMO_FUNCIONA } from "./panelComoFunciona";
import "./comoFunciona.css";

const DURACION_PASO = 5200;

const movimientoReducido = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** El texto del paso, con el término del oficio marcado la primera vez. */
function TextoPaso({ paso }: { paso: PasoGuion }) {
  const i = paso.termino ? paso.texto.indexOf(paso.termino) : -1;
  if (i < 0 || !paso.termino) return <p>{paso.texto}</p>;
  return (
    <p>
      {paso.texto.slice(0, i)}<dfn>{paso.termino}</dfn>{paso.texto.slice(i + paso.termino.length)}
    </p>
  );
}

function Reproductor({ tipo }: { tipo: TipoExperimento }) {
  const guion = GUIONES[tipo];
  const reducido = movimientoReducido();
  // -1: la escena se monta vacía y en el cuadro siguiente pasa al 0, para que el primer paso también entre animado.
  const [paso, setPaso] = useState(-1);
  const [pausado, setPausado] = useState(reducido);
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    setPaso(-1);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setPaso((p) => (p < 0 ? 0 : p))));
    return () => cancelAnimationFrame(id);
  }, [tipo, vuelta]);

  useEffect(() => {
    if (pausado || paso < 0 || paso >= guion.pasos.length - 1) return;
    const t = window.setTimeout(() => setPaso((p) => p + 1), DURACION_PASO);
    return () => window.clearTimeout(t);
  }, [paso, pausado, guion.pasos.length]);

  const actual = guion.pasos[Math.max(paso, 0)]!;
  const ultimo = paso >= guion.pasos.length - 1;
  return (
    <div className="xfx-cf">
      <div className={`xfx-cf-escena${paso >= 0 ? " is-lista" : ""}`} key={`${tipo}-${vuelta}`} data-paso={paso} aria-hidden="true">
        {ESCENAS[tipo](paso)}
      </div>
      <div className="xfx-cf-texto" aria-live="polite">
        <h4>{Math.max(paso, 0) + 1}. {actual.titulo}</h4>
        <TextoPaso paso={actual} />
      </div>
      <div className="xfx-cf-nav">
        <button type="button" className="xfp-boton" aria-label="Paso anterior" disabled={paso <= 0} onClick={() => setPaso((p) => Math.max(0, p - 1))}>
          <ChevronLeft size={14} aria-hidden="true" />
        </button>
        <button type="button" className="xfp-boton" onClick={() => setPausado((v) => !v)} disabled={ultimo}>
          {pausado || ultimo ? "Seguir" : "Pausa"}
        </button>
        <span className="xfx-cf-pasos" role="group" aria-label={`Paso ${Math.max(paso, 0) + 1} de ${guion.pasos.length}`}>
          {guion.pasos.map((p, i) => (
            <button
              key={p.titulo}
              type="button"
              aria-label={`Ir al paso ${i + 1}: ${p.titulo}`}
              aria-current={i === paso ? "step" : undefined}
              className={i < paso ? "is-hecho" : i === paso ? (pausado || reducido ? "is-hecho" : "is-actual") : undefined}
              style={{ ["--xfx-cf-dur" as string]: `${DURACION_PASO}ms` }}
              onClick={() => setPaso(i)}
            />
          ))}
        </span>
        <button type="button" className="xfp-boton" onClick={() => { setPausado(reducido); setVuelta((v) => v + 1); }}>
          <RotateCcw size={13} aria-hidden="true" /> Repetir
        </button>
        <button type="button" className="xfp-boton" aria-label="Paso siguiente" disabled={ultimo} onClick={() => setPaso((p) => Math.min(guion.pasos.length - 1, p + 1))}>
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** Botón "Cómo funciona" de la cabecera del experimento; abre el panel lateral (`?panel=como-funciona`). */
export function ComoFunciona({ tipo }: { tipo: TipoExperimento }) {
  return (
    <Sideover
      panel={PANEL_COMO_FUNCIONA}
      alto="contenido"
      title={GUIONES[tipo].titulo}
      subtitle="Cómo funciona"
      closeLabel={`Cerrar la explicación de ${GUIONES[tipo].titulo}`}
      icon={<CirclePlay size={16} />}
      trigger={
        <button type="button" className="xfp-boton">
          <CirclePlay size={13} aria-hidden="true" /> Cómo funciona
        </button>
      }
    >
      <Fragment key={tipo}>
        <Reproductor tipo={tipo} />
      </Fragment>
    </Sideover>
  );
}
