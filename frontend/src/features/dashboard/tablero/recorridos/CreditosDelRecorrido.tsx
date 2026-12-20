/**
 * Créditos de la portada en el formato del recorrido (`PanelDelFormato`): quién elaboró el recorrido y por encargo de
 * quién (`Recorrido.elaborado_por`, `Recorrido.por_encargo_de`).
 *
 * Cada campo tiene tres estados, los mismos que lee la portada (`modelo/creditosDeRecorrido.ts`):
 * - vacío: hereda de la identidad del tablero, y si no la hay, PULSO PUCP o el cliente de la Ficha del estudio. El
 *   texto de ejemplo del campo muestra ese valor heredado;
 * - con texto: fija el crédito;
 * - oculto ("" guardado): la portada no lleva esa línea.
 *
 * Se guarda al salir del campo o con Intro, no en cada tecla: así deshacer vuelve al texto anterior entero.
 */

import { useEffect, useState } from "react";

import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { useEstudioDeclarado } from "../../../estudio/useEstudioDeclarado";
import { useTableroStore } from "../estado/useTableroStore";
import { creditosHeredados } from "../modelo/creditosDeRecorrido";
import type { Recorrido } from "../modelo/tipos";
import { creditosRecorrido } from "./accionesDeRecorridos";

type Clave = "elaborado_por" | "por_encargo_de";

function CampoDeCredito({ recorrido, clave, rotulo, heredado }: { recorrido: Recorrido; clave: Clave; rotulo: string; heredado: string }) {
  const guardado = recorrido[clave];
  const oculto = guardado !== undefined && guardado.trim() === "";
  const [texto, setTexto] = useState(guardado ?? "");
  useEffect(() => setTexto(guardado ?? ""), [guardado, recorrido.id]);
  const guardar = (valor: string) => {
    const limpio = valor.trim();
    if (oculto && !limpio) return;
    // Vacío vuelve a heredar (null borra la clave); "" queda reservado para ocultar.
    if (limpio !== (guardado ?? "").trim() || (!limpio && guardado !== undefined)) creditosRecorrido(recorrido.id, { [clave]: limpio || null });
  };
  const ejemplo = oculto ? "No se muestra en la portada" : heredado || (clave === "por_encargo_de" ? "Sin encargo" : "Sin crédito");
  return (
    <div className="tablero-rec-credito">
      <PulsoField label={rotulo}>
        <PulsoInput
          size="sm"
          value={texto}
          maxLength={120}
          placeholder={ejemplo}
          onChange={(e) => setTexto(e.target.value)}
          onBlur={() => guardar(texto)}
          onKeyDown={(e) => {
            if (e.key === "Enter") guardar(texto);
          }}
        />
      </PulsoField>
      {oculto ? (
        <PulsoButton variant="secondary" size="sm" onClick={() => creditosRecorrido(recorrido.id, { [clave]: null })}>
          Mostrar en la portada
        </PulsoButton>
      ) : (
        <PulsoButton variant="secondary" size="sm" onClick={() => creditosRecorrido(recorrido.id, { [clave]: "" })}>
          Ocultar en la portada
        </PulsoButton>
      )}
    </div>
  );
}

export function CreditosDelRecorrido({ recorrido }: { recorrido: Recorrido }) {
  const cliente = useEstudioDeclarado().estado?.planner.estudio.cliente ?? "";
  const documento = useTableroStore((s) => s.documento);
  const heredados = creditosHeredados(documento ?? undefined, cliente);
  return (
    <div className="tablero-rec-creditos">
      <CampoDeCredito recorrido={recorrido} clave="elaborado_por" rotulo="Elaborado por" heredado={heredados.elaborado_por} />
      <CampoDeCredito recorrido={recorrido} clave="por_encargo_de" rotulo="Por encargo de" heredado={heredados.por_encargo_de} />
    </div>
  );
}
