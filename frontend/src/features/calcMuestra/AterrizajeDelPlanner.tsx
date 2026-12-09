
import type { PlannerModos, PlannerTipoPerfil } from "../../api/planner";
import { ETIQUETA_PERFIL } from "../estudio/copiaDelEstudio";
import { EnlaceFichaDelEstudio } from "../estudio/EnlaceFichaDelEstudio";
import { PerfilNoDeclarado } from "../estudio/PerfilNoDeclarado";
import { deskDeModo } from "./navegacion";
import type { ActiveDesk } from "./sharedCore";
import { TIPOS_DE_ESTUDIO } from "./SelectorTipo";
import { Panel } from "../../components/Panel";
import { PulsoButton } from "../../components/PulsoButton";
import { useNavigate } from "react-router-dom";

/**
 * Aterrizaje de Cálculo de muestra según el Planner (ADR 0122, fase P2).
 *
 * El tipo de estudio ya no se elige aquí: lo fija el perfil de recojo que el
 * estudio declara en el Planner (`GET /api/planner/modos`). Este componente
 * reemplaza al selector de tipos:
 *
 * - con un modo declarado y sin escenario, un solo botón: «Empezar el diseño»;
 * - con un escenario de OTRO modo, dice cuál declara el Planner y qué se pierde
 *   al cambiar (`perdidas`), con confirmación;
 * - sin modo, el vacío propio del Planner; si la muestra la entrega el cliente,
 *   lo dice.
 */

export type DecisionDeAterrizaje =
  | { tipo: "cargando" }
  | { tipo: "error"; mensaje: string }
  | { tipo: "sin-perfil" }
  | { tipo: "cuotas-en-hojas" }
  | { tipo: "del-cliente"; perfiles: PlannerTipoPerfil[] }
  | { tipo: "empezar"; desk: ActiveDesk; titulo: string }
  | { tipo: "cambiar"; desk: ActiveDesk; titulo: string; actual: string }
  | { tipo: "al-dia"; desk: ActiveDesk };

function tituloDe(desk: string): string {
  return TIPOS_DE_ESTUDIO.find((t) => t.id === desk)?.title ?? desk.replace(/_/g, " ");
}

export function decidirAterrizaje(
  modos: PlannerModos | null,
  currentDesk: ActiveDesk,
  hayEscenario: boolean,
  error: string | null = null,
): DecisionDeAterrizaje {
  if (!modos) return error ? { tipo: "error", mensaje: error } : { tipo: "cargando" };
  const desk = deskDeModo(modos.calc.modo) as ActiveDesk | null;
  if (!desk) {
    if (modos.calc.delCliente.length) return { tipo: "del-cliente", perfiles: modos.calc.delCliente };
    // Territorial por cuotas: el tipo SÍ está declarado, pero no hay selección aleatoria que calcular
    // (planner_modos.R devuelve calc.modo = NULL). Decir "no declara su tipo" sería falso.
    if (modos.hojasRuta.modo === "cuotas") return { tipo: "cuotas-en-hojas" };
    return { tipo: "sin-perfil" };
  }
  if (!hayEscenario) return { tipo: "empezar", desk, titulo: tituloDe(desk) };
  if (desk === currentDesk) return { tipo: "al-dia", desk };
  return { tipo: "cambiar", desk, titulo: tituloDe(desk), actual: tituloDe(currentDesk) };
}

export function AterrizajeDelPlanner({ decision, perdidas, confirmando, reiniciando = false, onEmpezar, onPedirCambio, onCancelar, onConfirmar }: {
  decision: DecisionDeAterrizaje;
  perdidas: readonly string[];
  /** El cambio ya se pidió y espera confirmación. */
  confirmando: boolean;
  /** El reinicio ya salió y espera al backend: sin segundo reinicio ni vuelta al escenario viejo. */
  reiniciando?: boolean;
  onEmpezar: (desk: ActiveDesk) => void;
  onPedirCambio: (desk: ActiveDesk) => void;
  onCancelar: () => void;
  onConfirmar: () => void;
}) {
  if (decision.tipo === "cargando") {
    return <Panel className="cmv2-aterrizaje" aria-busy="true" data-audit-ready="false">{null}</Panel>;
  }
  if (decision.tipo === "error") {
    return (
      <Panel
        className="cmv2-aterrizaje"
        role="status"
        aria-labelledby="cmv2-aterrizaje-titulo"
        title={<span id="cmv2-aterrizaje-titulo">No se pudo leer el tipo del estudio</span>}
        hint={decision.mensaje}
        data-audit-ready="vacio:planner-ilegible"
      >
        {null}
      </Panel>
    );
  }
  if (decision.tipo === "sin-perfil") {
    return <PerfilNoDeclarado detalle="Cálculo de muestra abre en el modo que fija el tipo del estudio." />;
  }
  if (decision.tipo === "cuotas-en-hojas") {
    return (
      <Panel
        className="cmv2-aterrizaje"
        role="status"
        aria-labelledby="cmv2-aterrizaje-titulo"
        title={<span id="cmv2-aterrizaje-titulo">Las cuotas se fijan en Hojas de ruta</span>}
        hint="Un estudio territorial por cuotas no tiene selección aleatoria: el tamaño y las cuotas por zona se definen en Hojas de ruta."
        data-audit-ready="vacio:muestra-por-cuotas"
      >
        <AccionesCuotas />
      </Panel>
    );
  }
  if (decision.tipo === "del-cliente") {
    return (
      <Panel
        className="cmv2-aterrizaje"
        role="status"
        aria-labelledby="cmv2-aterrizaje-titulo"
        title={<span id="cmv2-aterrizaje-titulo">La muestra la entrega el cliente</span>}
        hint={`En un estudio ${decision.perfiles.map((t) => ETIQUETA_PERFIL[t].toLowerCase()).join(", ")} la muestra no se calcula aquí.`}
        data-audit-ready="vacio:muestra-del-cliente"
      >
        <EnlaceFichaDelEstudio>Ver la ficha del estudio</EnlaceFichaDelEstudio>
      </Panel>
    );
  }
  if (decision.tipo === "al-dia") {
    return (
      <Panel
        className="cmv2-aterrizaje"
        role="status"
        aria-labelledby="cmv2-aterrizaje-titulo"
        title={<span id="cmv2-aterrizaje-titulo">El escenario ya es el que fija el tipo del estudio</span>}
        data-audit-ready="calc-muestra-aterrizaje"
      >
        <div><PulsoButton variant="secondary" onClick={onCancelar}>Volver al escenario</PulsoButton></div>
      </Panel>
    );
  }
  if (decision.tipo === "empezar") {
    return (
      <Panel
        className="cmv2-aterrizaje"
        aria-labelledby="cmv2-aterrizaje-titulo"
        title={<span id="cmv2-aterrizaje-titulo">{decision.titulo}</span>}
        hint="Es el diseño que fija el tipo declarado en la ficha del estudio."
        data-audit-ready="calc-muestra-aterrizaje"
      >
        <div>
          <PulsoButton variant="primary" disabled={reiniciando} onClick={() => onEmpezar(decision.desk)}>
            Empezar el diseño
          </PulsoButton>
        </div>
      </Panel>
    );
  }
  return (
    <Panel
      className="cmv2-aterrizaje"
      aria-labelledby="cmv2-aterrizaje-titulo"
      title={<span id="cmv2-aterrizaje-titulo">El tipo del estudio pide "{decision.titulo}"</span>}
      hint={`Este escenario es "${decision.actual}". Para cambiarlo hay que reiniciar el cálculo.`}
      data-audit-ready="calc-muestra-aterrizaje"
      aria-busy={reiniciando || undefined}
    >
      {confirmando ? (
        <>
          {perdidas.length ? (
            <ul className="cmv2-sal-nota">
              {perdidas.map((p) => <li key={p}>{p}</li>)}
            </ul>
          ) : null}
          <div className="cmv2-aterrizaje-acciones">
            <PulsoButton variant="secondary" disabled={reiniciando} onClick={onCancelar}>Conservar el escenario</PulsoButton>
            <PulsoButton variant="primary" disabled={reiniciando} onClick={onConfirmar}>Reiniciar como "{decision.titulo}"</PulsoButton>
          </div>
        </>
      ) : (
        <div className="cmv2-aterrizaje-acciones">
          <PulsoButton variant="secondary" onClick={onCancelar}>Volver al escenario</PulsoButton>
          <PulsoButton variant="primary" onClick={() => onPedirCambio(decision.desk)}>Cambiar a "{decision.titulo}"</PulsoButton>
        </div>
      )}
    </Panel>
  );
}

/**
 * Las acciones del aterrizaje por cuotas: el destino real (Hojas de ruta) como botón principal y la
 * Ficha como secundaria, con la misma geometría que la entrega territorial aleatoria. Antes sólo había
 * un enlace subrayado a la Ficha, y para ir a donde la tarjeta manda había que buscar el módulo arriba.
 */
function AccionesCuotas() {
  const navigate = useNavigate();
  return (
    <div className="cmv2-aterrizaje-acciones">
      <PulsoButton variant="primary" onClick={() => navigate("/hojas-ruta")}>Abrir Hojas de ruta</PulsoButton>
      <EnlaceFichaDelEstudio className="pulso-button pulso-button--secondary pulso-button--md">Ver la ficha del estudio</EnlaceFichaDelEstudio>
    </div>
  );
}

/** Lo que dice el indicador de la barra mientras no hay modo: el mismo motivo que la tarjeta, no un selector que ya no existe. */
export function indicadorDelAterrizaje(decision: DecisionDeAterrizaje): string {
  switch (decision.tipo) {
    case "cargando": return "Leyendo el tipo del estudio";
    case "error": return "No se pudo leer el tipo del estudio";
    case "sin-perfil": return "Falta declarar el tipo en la Ficha del estudio";
    case "cuotas-en-hojas": return "Territorial por cuotas, sin selección aleatoria";
    case "del-cliente": return "La muestra la entrega el cliente";
    case "empezar": return `${decision.titulo}, por empezar`;
    case "cambiar": return `La Ficha pide "${decision.titulo}"`;
    case "al-dia": return "Escenario al día con la Ficha";
  }
}
