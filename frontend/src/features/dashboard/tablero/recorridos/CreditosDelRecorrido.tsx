/**
 * Créditos de la portada en el formato del recorrido (`PanelDelFormato`): quién elaboró el recorrido y por encargo de
 * quién (`Recorrido.elaborado_por`, `Recorrido.por_encargo_de`). Vacío, la portada dice "PULSO PUCP" y no lleva la
 * línea del encargo. Un recorrido nuevo nace con el cliente de la Ficha del estudio en "Por encargo de" (mismo criterio
 * que el Dashboard); el campo lo muestra de ejemplo cuando está vacío.
 *
 * Se guarda al salir del campo o con Intro, no en cada tecla: así deshacer vuelve al texto anterior entero.
 */

import { useEffect, useState } from "react";

import { PulsoField } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { useEstudioDeclarado } from "../../../estudio/useEstudioDeclarado";
import type { Recorrido } from "../modelo/tipos";
import { ELABORADO_POR_DE_PARTIDA } from "../vista/maquetas/aperturas";
import { creditosRecorrido } from "./accionesDeRecorridos";

type Clave = "elaborado_por" | "por_encargo_de";

function CampoDeCredito({ recorrido, clave, rotulo, partida }: { recorrido: Recorrido; clave: Clave; rotulo: string; partida: string }) {
  const guardado = recorrido[clave] ?? "";
  const [texto, setTexto] = useState(guardado);
  useEffect(() => setTexto(guardado), [guardado, recorrido.id]);
  const guardar = (valor: string) => {
    if (valor.trim() !== guardado.trim()) creditosRecorrido(recorrido.id, { [clave]: valor.trim() });
  };
  return (
    <PulsoField label={rotulo}>
      <PulsoInput
        size="sm"
        value={texto}
        maxLength={120}
        placeholder={partida}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => guardar(texto)}
        onKeyDown={(e) => {
          if (e.key === "Enter") guardar(texto);
        }}
      />
    </PulsoField>
  );
}

export function CreditosDelRecorrido({ recorrido }: { recorrido: Recorrido }) {
  const cliente = useEstudioDeclarado().estado?.planner.estudio.cliente.trim() ?? "";
  return (
    <div className="tablero-rec-creditos">
      <CampoDeCredito recorrido={recorrido} clave="elaborado_por" rotulo="Elaborado por" partida={ELABORADO_POR_DE_PARTIDA} />
      <CampoDeCredito recorrido={recorrido} clave="por_encargo_de" rotulo="Por encargo de" partida={cliente || "Sin encargo"} />
    </div>
  );
}
