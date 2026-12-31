// Pendientes del estudio: lo primero de la portada de Material de campo (ADR 0169). Cada renglón es un paso que falta
// o algo que dejó de corresponder a su origen, con el botón que lo resuelve. Salen de `piezasDeCampana.ts`.
//
// Contrato de Superficie: C1 `material-campo/pendientes` (intrinsic); C2 un renglón de alto fijo por pendiente; C3 seis
// a la vista y el resto tras un botón; C5 sin pendientes, una línea que lo dice.

import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { Panel } from "../../../components/Panel";
import { PulsoButton, PulsoButtonEnlace } from "../../../components/PulsoButton";
import { Skeleton } from "../../../components/Skeleton";
import { formatoConteo, formatoConteoDe } from "../../../lib/formatoNumero";
import { AlertTriangle, Check, Circle } from "../../../vendor/lucide-react";
import type { AccionDePendiente, Pendiente } from "./piezasDeCampana";
import "./portadaDeMaterial.css";

const A_LA_VISTA = 6;

type Props = {
  /** `null` mientras se lee la preparación. */
  pendientes: readonly Pendiente[] | null;
  /** La lectura falló: se dice, para no dar por resuelto lo que no se pudo leer. */
  sinLeer: boolean;
  onResolver: (accion: Exclude<AccionDePendiente, { tipo: "ir" }>) => void;
  ocupado?: boolean;
};

function Accion({ pendiente, onResolver, ocupado }: { pendiente: Pendiente; onResolver: Props["onResolver"]; ocupado: boolean }) {
  const navegar = useNavigate();
  const { accion, rotuloAccion } = pendiente;
  const nombre = `${rotuloAccion}: ${pendiente.texto}, ${pendiente.de}`;
  if (accion.tipo === "ir") {
    return (
      <PulsoButtonEnlace variant="secondary" size="sm" href={accion.href} aria-label={nombre} onClick={(e) => { e.preventDefault(); navegar(accion.href); }}>
        {rotuloAccion}
      </PulsoButtonEnlace>
    );
  }
  return <PulsoButton variant="secondary" size="sm" aria-label={nombre} disabled={ocupado} onClick={() => onResolver(accion)}>{rotuloAccion}</PulsoButton>;
}

export function PendientesDelEstudio({ pendientes, sinLeer, onResolver, ocupado = false }: Props) {
  const [todos, setTodos] = useState(false);
  const visibles = pendientes ? (todos ? pendientes : pendientes.slice(0, A_LA_VISTA)) : [];
  const resto = (pendientes?.length ?? 0) - A_LA_VISTA;
  return (
    <Panel
      className="rec-pend"
      title={<>Pendientes{pendientes?.length ? <small className="rec-pend-cuenta">{formatoConteo(pendientes.length)}</small> : null}</>}
      data-qa-geometry-group="material-campo/pendientes"
      data-qa-geometry-contract="intrinsic"
    >
      {sinLeer ? (
        <p className="rec-pend-linea" role="alert"><AlertTriangle size={15} aria-hidden /> No se pudo leer el estado de las campañas.</p>
      ) : !pendientes ? (
        <div role="status" aria-busy="true" className="rec-pend-espera">
          <span className="pulso-sr-only">Leyendo los pendientes</span>
          <Skeleton forma="fila" /><Skeleton forma="fila" />
        </div>
      ) : pendientes.length ? (
        <>
          <ul className="rec-pend-lista">
            {visibles.map((p) => (
              <li key={p.id} className={p.urgente ? "is-urgente" : undefined}>
                {p.urgente ? <AlertTriangle size={15} aria-label="Requiere revisión" /> : <Circle size={11} aria-hidden />}
                <span className="rec-pend-texto"><b>{p.texto}</b>{p.detalle ? <span>{p.detalle}</span> : null}</span>
                <span className="rec-pend-de" title={p.de}>{p.de}</span>
                <Accion pendiente={p} onResolver={onResolver} ocupado={ocupado} />
              </li>
            ))}
          </ul>
          {resto > 0 ? (
            <PulsoButton variant="ghost" size="sm" onClick={() => setTodos((v) => !v)} aria-expanded={todos}>
              {todos ? "Ver los primeros" : `Ver ${formatoConteoDe(resto, "pendiente")} más`}
            </PulsoButton>
          ) : null}
        </>
      ) : (
        <p className="rec-pend-linea"><Check size={15} aria-hidden /> Sin pendientes.</p>
      )}
    </Panel>
  );
}
