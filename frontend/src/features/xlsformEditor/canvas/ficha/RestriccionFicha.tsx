// Restricción desde la ficha de la pregunta (flujos 2026-12-07). Antes, toda restricción nueva obligaba a ir a la
// pestaña Restricciones y armarla arrastrando piezas a un hueco. Las de todos los días se arman aquí, en la fila que
// se abrió, sin cambiar de pestaña: un rango de números, una fecha hasta hoy o de los últimos días, un formato de texto
// (DNI, celular, correo), cuántas opciones se marcan y las opciones que van solas. Las demás siguen en Restricciones.

import { useState } from "react";
import { PulsoInput } from "../../../../components/PulsoInput";
import { matchTextRule } from "../../inspector/logic/textRules";
import { TextRuleSuite } from "../../inspector/logic/TextRuleSuite";
import { parseExpression, type LogicScope } from "../../logic";
import { CuantasOpcionesEntrada } from "../../pestanas/armador/CuantasOpcionesEntrada";
import { OpcionesSolasEntrada } from "../../pestanas/armador/OpcionesSolasEntrada";
import { RangoEntrada } from "../../pestanas/armador/RangoEntrada";
import type { BuilderNode } from "../../types";
import { armadorQueCubre } from "../constructor/armadorQueCubre";
import { BotonIr, CampoTexto } from "./piezasFicha";
import { escribirFechaReciente, leerFechaHastaHoy, mensajeFechaReciente, mensajeMultiple, modosEnFicha, type ModoFicha } from "./modeloRestriccionFicha";

export type RestriccionFichaProps = {
  node: BuilderNode;
  scope: LogicScope;
  /** Escribe varias columnas de la fila de una vez (constraint y constraint_message). */
  onCampos: (cambios: Record<string, string>) => void;
  /** Lleva a la pestaña Restricciones, para las reglas que no se arman aquí. */
  onIrRestricciones: () => void;
};

export function RestriccionFicha({ node, scope, onCampos, onIrRestricciones }: RestriccionFichaProps) {
  const base = node.typeInfo.base;
  const raw = node.constraint.trim();
  const mensaje = node.constraint_message ?? "";
  const modos = modosEnFicha(base);
  // Al cambiar la regla desde la ficha se escribe el mensaje que la describe, para que no quede uno de la regla
  // anterior ("entre 0 y 110" con un rango nuevo de 18 a 99). El campo queda a la vista para ajustarlo después.
  // Quitar la regla quita también su mensaje.
  // En una selección múltiple el mensaje cubre las dos partes de la regla que puedan quedar (cuántas y solas).
  const conMensaje = (constraint: string, sugerido: string) => {
    if (!constraint) { onCampos({ constraint: "", constraint_message: "" }); return; }
    const opciones = base === "select_multiple" ? scope.catalogsByListName.get(node.typeInfo.listName)?.items ?? [] : [];
    const propuesto = base === "select_multiple" ? mensajeMultiple(constraint, opciones) || sugerido : sugerido;
    onCampos({ constraint, constraint_message: propuesto || mensaje });
  };
  const otra = (
    <div className="xfh-det__pie">
      <BotonIr onClick={onIrRestricciones}>Crear en Restricciones</BotonIr>
    </div>
  );

  // Sin regla, el armador del tipo se abre directo: cada tipo tiene una sola familia de reglas de todos los días.
  if (!modos.length) {
    return (
      <>
        <p className="xfh-det__p">Limita qué respuestas acepta y muestra un mensaje si no cumple.</p>
        {otra}
      </>
    );
  }

  const editor = editorDe(raw ? null : modos[0]!, base, raw, node, scope, conMensaje);
  if (editor) {
    return (
      <div className="xfh-restriccion" data-testid="restriccion-ficha">
        {editor}
        {raw ? (
          <CampoTexto etiqueta="Mensaje si no se cumple" valor={mensaje} onCambio={(v) => onCampos({ constraint_message: v })} placeholder="Sin mensaje: la plataforma muestra su aviso genérico" />
        ) : null}
        <div className="xfh-det__pie">
          {raw ? <button type="button" className="xfh-boton" onClick={() => onCampos({ constraint: "", constraint_message: "" })}>Quitar la restricción</button> : null}
          <BotonIr onClick={onIrRestricciones}>{raw ? "Abrir en Restricciones" : "Otra regla en Restricciones"}</BotonIr>
        </div>
      </div>
    );
  }
  return null;
}

/** El armador que corresponde a la regla elegida o a la que ya tiene la pregunta; `null` si no se arma aquí. */
function editorDe(
  modo: ModoFicha | null,
  base: string,
  raw: string,
  node: BuilderNode,
  scope: LogicScope,
  conMensaje: (constraint: string, sugerido: string) => void,
) {
  const cubre = armadorQueCubre(base, raw);
  const opciones = scope.catalogsByListName.get(node.typeInfo.listName)?.items ?? [];
  if (modo === "rango" || (!modo && cubre === "rango")) {
    return <RangoEntrada key={`rango-${node.rowIndex}`} constraint={raw} onAplicar={conMensaje} />;
  }
  if (modo === "formato" || (!modo && base === "text" && raw && matchTextRule(parseExpression(raw)))) {
    const activa = raw ? matchTextRule(parseExpression(raw)) : null;
    return <TextRuleSuite key={`formato-${node.rowIndex}`} active={activa} galeriaAbierta onApply={conMensaje} onClear={() => conMensaje("", "")} />;
  }
  if (modo === "dias" || (!modo && base === "date" && leerFechaHastaHoy(raw) !== null)) {
    return <FechaReciente key={`dias-${node.rowIndex}`} raw={raw} onAplicar={conMensaje} />;
  }
  if (base === "select_multiple" && (modo === "cuantas" || (!modo && cubre === "opciones"))) {
    return (
      <>
        <CuantasOpcionesEntrada key={`cuantas-${node.rowIndex}`} constraint={raw} totalOpciones={opciones.length} onAplicar={conMensaje} />
        <OpcionesSolasEntrada key={`solas-${node.rowIndex}`} constraint={raw} opciones={opciones} onAplicar={conMensaje} />
      </>
    );
  }
  return null;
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
        <PulsoInput size="sm" type="number" min={1} aria-label="Días hacia atrás" className="xfa-cuantas__numero xfh-dias" value={dias} placeholder="sin límite" onChange={(e) => setDias(e.target.value)} />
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

