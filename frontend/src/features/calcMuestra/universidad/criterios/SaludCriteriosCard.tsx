/**
 * Qué criterios de aula NO pueden evaluarse sobre el marco vigente.
 *
 * El mismo defecto volvió cuatro veces y siempre igual: un criterio declarado
 * sobre una columna que no lleva lo que dice, y el motor sigue adelante y
 * publica un marco. `exclude_level_patterns` buscaba «posgrado» en un número de
 * ciclo y no excluía ni una aula; `session_type` llegaba vacío en las 5.263
 * aulas del proyecto real, así que el criterio que DEFINE el marco no podía
 * declararse; `teacher_type` publicó nombres propios como categorías. En los
 * cuatro casos nadie se enteró.
 *
 * La distinción que esta tarjeta existe para hacer: un criterio **sin señal**
 * deja pasar a todos porque no había con qué filtrar, y eso **no es lo mismo**
 * que un criterio que se midió y no dejó fuera a nadie.
 *
 * El desglose por facultad no es decorativo: una columna con señal global puede
 * venir vacía en una facultad concreta, y ahí el criterio tampoco filtra.
 *
 * 5.12 (`enFila`): en la radiografía es uno de los tres paneles de la fila, con
 * el mismo contenido (sin las tres cifras de la maqueta, D21b: el motor publica
 * estados, no esas cuentas). En la fila el panel está siempre, también sin
 * datos, para que la fila conserve su marco (C2).
 */
import { useState } from "react";
import type {
  CalcMuestraSaludCriterioFila,
  CalcMuestraSaludCriterios,
} from "../../../../api/calcMuestra";
import { ShieldCheck } from "lucide-react";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { Panel } from "../../../../components/Panel";
import { fmtInt } from "../../sharedCore";
import { avisoSalud, categoriaLegible, cifraSalud, rotuloCriterio } from "./saludCriteriosTexto";

/** Sólo estos estados piden acción; el resto se resume sin ocupar sitio. */
/** Estados que dicen que un criterio no se puede evaluar. Única fuente: la
 *  pestaña de curso-horario la usa para decidir si Salud ocupa un panel. */
export const PROBLEMA = new Set(["sin_senal", "sin_coincidencia", "sin_categorias", "parcial"]);

const ETIQUETA: Record<string, string> = {
  sin_senal: "Sin señal",
  sin_coincidencia: "Categorías ausentes",
  sin_categorias: "Sin categorías",
  parcial: "Categorías incompletas",
  ok: "Evaluable",
  desconocido: "Sin medir",
};

function FilaCriterio({ fila }: { fila: CalcMuestraSaludCriterioFila }) {
  const [abierto, setAbierto] = useState(false);
  // Las facultades vienen ordenadas de la peor cubierta a la mejor; sólo son
  // interesantes las que no llegan a todas sus aulas.
  const flojas = fila.por_facultad.filter((f) => f.con_valor < f.aulas);
  // El aviso se redacta aquí desde los campos de la fila: el `aviso` armado
  // por el motor nombraba la variable por su clave interna.
  const aviso = avisoSalud(fila);
  return (
    <li className="cmv2-salud-crit" data-estado={fila.estado}>
      <div className="cmv2-salud-crit-head">
        <strong>{rotuloCriterio(fila.criterion_id, fila.label)}</strong>
        <span className="cmv2-salud-crit-estado">{ETIQUETA[fila.estado] ?? fila.estado}</span>
        <span className="cmv2-salud-crit-cifra">{cifraSalud(fila)}</span>
      </div>
      {aviso ? <p className="cmv2-salud-crit-aviso">{aviso}</p> : null}
      {fila.categorias_ausentes.length ? (
        <p className="cmv2-salud-crit-ausentes">
          No existen en la base: {fila.categorias_ausentes.map(categoriaLegible).join(", ")}
        </p>
      ) : null}
      {flojas.length ? (
        <>
          <button
            type="button"
            className="cmv2-salud-crit-mas"
            aria-expanded={abierto}
            onClick={() => setAbierto((v) => !v)}
          >
            {abierto ? "Ocultar" : "Ver"}{" "}
            {flojas.length === 1 ? "la facultad donde falta dato" : `las ${fmtInt(flojas.length)} facultades donde falta dato`}
          </button>
          {abierto ? (
            <ul className="cmv2-salud-crit-facs">
              {flojas.map((f) => (
                <li key={f.facultad}>
                  <span>{f.facultad}</span>
                  <span>
                    {fmtInt(f.con_valor)} de {fmtInt(f.aulas)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
    </li>
  );
}

export function SaludCriteriosCard({
  salud,
  enFila = false,
}: {
  salud: CalcMuestraSaludCriterios | null;
  /** Panel de la fila de la radiografía: se pinta siempre, con su vacío dentro. */
  enFila?: boolean;
}) {
  if (!enFila) return <SaludCriteriosContenido salud={salud} />;
  return (
    <Panel
      className="cmv2-salud-panel"
      aria-labelledby="cmv2-salud-panel-titulo"
      title={<span id="cmv2-salud-panel-titulo">Salud de los criterios</span>}
      data-qa-geometry-member
    >
      {salud && salud.filas.length ? (
        <SaludCriteriosContenido salud={salud} />
      ) : (
        <EstadoVacio
          icono={<ShieldCheck size={16} aria-hidden="true" />}
          titulo="Sin criterios de curso-horario evaluados"
          descripcion="La revisión aparece al construir el marco con criterios declarados."
        />
      )}
    </Panel>
  );
}

function SaludCriteriosContenido({ salud }: { salud: CalcMuestraSaludCriterios | null }) {
  if (!salud || !salud.filas.length) return null;
  const conProblema = salud.filas.filter((f) => PROBLEMA.has(f.estado));
  const sanos = salud.filas.length - conProblema.length;

  if (!conProblema.length) {
    // Decirlo con la cifra: «todo bien» sin número no distingue un marco sano
    // de una comprobación que no llegó a correr.
    return (
      <section className="cmv2-salud-card" data-estado="ok" aria-label="Salud de los criterios">
        <header>
          <strong>Los criterios de curso-horario se pueden evaluar</strong>
        </header>
        <p>
          {sanos === 1 ? (
            <>El criterio declarado encuentra su columna en el marco y sus categorías existen en la base.</>
          ) : (
            <>
              Los <strong>{fmtInt(sanos)}</strong> criterios declarados encuentran su columna
              en el marco y sus categorías existen en la base.
            </>
          )}
        </p>
      </section>
    );
  }

  return (
    <section className="cmv2-salud-card" data-estado="alerta" aria-label="Salud de los criterios">
      <header>
        <strong>
          {conProblema.length === 1
            ? "Un criterio no se puede evaluar sobre este marco"
            : `${fmtInt(conProblema.length)} criterios no se pueden evaluar sobre este marco`}
        </strong>
        <span>
          {sanos === 1 ? "El otro sí." : sanos > 1 ? `Los otros ${fmtInt(sanos)} sí.` : null} Reconstruye
          el marco después de corregir el mapeo.
        </span>
      </header>
      {/* C1 (E12 · A5): una fila por criterio roto, cada una con su texto;
          el alto es propio de cada fila, no igual. */}
      <ul
        className="cmv2-salud-lista"
        data-qa-geometry-group="calc-muestra/salud-criterios"
        data-qa-geometry-contract="intrinsic"
      >
        {conProblema.map((f) => (
          <FilaCriterio key={f.criterion_id} fila={f} />
        ))}
      </ul>
    </section>
  );
}
