// Regla guiada de la pestaña Restricciones (flujos 2026-12-07). Cada tipo de pregunta tiene una regla de todos los
// días y se arma rellenando sus datos, sin piezas: un rango de números, un formato de texto (DNI, celular, correo), una
// fecha hasta hoy o de los últimos días, cuántas opciones se marcan y las opciones que van solas. Al aplicar se escribe
// también el mensaje que la describe; el campo queda a la vista para ajustarlo.

import { useState } from "react";
import { PulsoInput } from "../../../../components/PulsoInput";
import { matchTextRule } from "../../inspector/logic/textRules";
import { TextRuleSuite } from "../../inspector/logic/TextRuleSuite";
import { parseExpression, type LogicScope } from "../../logic";
import type { BuilderNode } from "../../types";
import { armadorQueCubre } from "../../canvas/constructor/armadorQueCubre";
import { CuantasOpcionesEntrada } from "./CuantasOpcionesEntrada";
import { OpcionesSolasEntrada } from "./OpcionesSolasEntrada";
import { RangoEntrada } from "./RangoEntrada";
import { escribirFechaReciente, leerFechaHastaHoy, mensajeFechaReciente, mensajeMultiple, modosGuiados, seArmaGuiada } from "./reglaGuiadaModelo";
import "./armador.css";

export type ReglaGuiadaProps = {
  node: BuilderNode;
  scope: LogicScope;
  /** Escribe varias columnas de la fila de una vez (constraint y constraint_message). */
  onCampos: (cambios: Record<string, string>) => void;
};

export function ReglaGuiada({ node, scope, onCampos }: ReglaGuiadaProps) {
  const base = node.typeInfo.base;
  const raw = node.constraint.trim();
  const mensaje = node.constraint_message ?? "";
  const modos = modosGuiados(base);
  // La regla vigente no la entiende el armador (una condición, una expresión): el armador abre vacío y aplicar la
  // reemplaza. Se dice antes de que pase.
  const reemplaza = !!raw && !seArmaGuiada(base, raw);
  const vigente = reemplaza ? "" : raw;
  // Al aplicar se escribe el mensaje que describe la regla nueva, para que no quede el de la anterior ("entre 0 y
  // 110" con un rango nuevo de 18 a 99). En una selección múltiple cubre las dos partes que puedan quedar.
  const conMensaje = (constraint: string, sugerido: string) => {
    if (!constraint) { onCampos({ constraint: "", constraint_message: "" }); return; }
    const opciones = base === "select_multiple" ? scope.catalogsByListName.get(node.typeInfo.listName)?.items ?? [] : [];
    const propuesto = base === "select_multiple" ? mensajeMultiple(constraint, opciones) || sugerido : sugerido;
    onCampos({ constraint, constraint_message: propuesto || mensaje });
  };
  if (!modos.length) return null;
  const opciones = scope.catalogsByListName.get(node.typeInfo.listName)?.items ?? [];
  const cubre = armadorQueCubre(base, vigente);
  const modo = modos[0]!;
  return (
    <div className="xfa-guiada" data-testid="regla-guiada">
      {reemplaza ? <p className="xfp-aviso" role="status">La regla de esta pregunta no se arma aquí: al aplicar una, se reemplaza.</p> : null}
      {modo === "rango" ? (
        <RangoEntrada key={`rango-${node.rowIndex}-${reemplaza}`} constraint={cubre === "rango" ? vigente : ""} onAplicar={conMensaje} />
      ) : modo === "formato" ? (
        <TextRuleSuite key={`formato-${node.rowIndex}-${reemplaza}`} active={vigente ? matchTextRule(parseExpression(vigente)) : null} galeriaAbierta onApply={conMensaje} onClear={() => conMensaje("", "")} />
      ) : modo === "dias" ? (
        <FechaReciente key={`dias-${node.rowIndex}-${reemplaza}`} raw={vigente} onAplicar={conMensaje} />
      ) : (
        <>
          <CuantasOpcionesEntrada key={`cuantas-${node.rowIndex}-${reemplaza}`} constraint={vigente} totalOpciones={opciones.length} onAplicar={conMensaje} />
          <OpcionesSolasEntrada key={`solas-${node.rowIndex}-${reemplaza}`} constraint={vigente} opciones={opciones} onAplicar={conMensaje} />
        </>
      )}
    </div>
  );
}

/** "Hasta hoy" o "de los últimos N días" para una fecha: los dos casos que más se piden. */
function FechaReciente({ raw, onAplicar }: { raw: string; onAplicar: (constraint: string, mensaje: string) => void }) {
  const vigente = leerFechaHastaHoy(raw);
  const [dias, setDias] = useState<string>(vigente?.dias != null ? String(vigente.dias) : "");
  const n = dias.trim() === "" ? null : Math.floor(Number(dias));
  const valido = n === null || (Number.isFinite(n) && n > 0);
  const siguiente = valido ? escribirFechaReciente(n) : null;
  const cambio = siguiente !== null && siguiente !== raw;
  return (
    <section className="xfa-bloque" data-testid="fecha-reciente">
      <div className="xfa-cuantas__frase">
        <span>Hasta hoy y no más de</span>
        <PulsoInput size="sm" type="number" min={1} aria-label="Días hacia atrás" className="xfa-cuantas__numero xfa-dias" value={dias} placeholder="sin límite" onChange={(e) => setDias(e.target.value)} />
        <span>días atrás</span>
      </div>
      {!valido ? <p className="xfa-bloque__resultado is-aviso" role="status"><span>Los días deben ser un número mayor que cero.</span></p> : null}
      {cambio ? (
        <div className="xfa-bloque__acciones">
          <button type="button" className="pulso-primary" onClick={() => siguiente && onAplicar(siguiente, mensajeFechaReciente(n))}>Aplicar</button>
        </div>
      ) : null}
    </section>
  );
}
