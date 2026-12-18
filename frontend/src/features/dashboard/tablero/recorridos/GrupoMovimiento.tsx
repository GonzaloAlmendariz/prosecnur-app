/**
 * Grupos Movimiento y Nota del expositor del panel de la escena (contrato de escenas, 1.8; prototipo aprobado,
 * `armar.js`, `grupoMovimiento` y `grupoNota`): la llegada (viaje o fundido), la entrada por partes con el Switch del
 * kit y los segundos en la reproducción automática (vacío: los que pide leer la escena, `modelo/tiempoDeLectura.ts`); la nota que solo ve quien presenta.
 */

import { PulsoField } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { ArrowRight, FileText } from "../../../../vendor/lucide-react";
import { Segmentado } from "../editor/controles/Segmentado";
import { segundosDePartida } from "../modelo/tiempoDeLectura";
import { ponerMovimiento, ponerTexto } from "../modelo/operacionesDeEscenas";
import { useArmado } from "./armado";
import { CampoLargo } from "./CampoLargo";
import { GrupoDelPanel } from "./GrupoDelPanel";
import { segundosDe } from "./modeloDelArmado";
import { textoDeDuracion } from "./resumenDelRecorrido";

export function GrupoMovimiento() {
  const a = useArmado();
  const e = a.escena;
  const m = e.movimiento;
  // `null` toma el viaje, salvo en una escena de clase, que llega con fundido (contrato, 1.8).
  const llegada = m.llegada ?? (e.clase ? "fundido" : "viaje");
  const porPartes = m.por_partes !== false;
  return (
    <GrupoDelPanel grupo="movimiento" titulo="Movimiento" icono={ArrowRight} resumen={[llegada === "viaje" ? "Viaje" : "Fundido", m.segundos === null ? null : textoDeDuracion(m.segundos)].filter(Boolean).join(", ")}>
      <PulsoField label="Llegada" group>
        <Segmentado valor={llegada} opciones={[["viaje", "Viaje"], ["fundido", "Fundido"]] as const} alCambiar={(v) => a.editar((x) => ponerMovimiento(x, { llegada: v }))} etiqueta="Llegada a la escena" />
      </PulsoField>
      <PulsoSwitch size="sm" label="Entrada por partes" checked={porPartes} onCheckedChange={(v) => a.editar((x) => ponerMovimiento(x, { por_partes: v }))} />
      <PulsoField label="Duración en la reproducción automática">
        <span className="tablero-rec-duracion">
          <PulsoInput
            key={`d-${e.id}-${m.segundos ?? ""}`}
            size="sm"
            numeric
            inputMode="numeric"
            defaultValue={m.segundos === null ? "" : String(m.segundos)}
            placeholder={String(segundosDePartida(e))}
            aria-label="Segundos en la reproducción automática"
            onBlur={(ev) => a.editar((x) => ponerMovimiento(x, { segundos: segundosDe(ev.currentTarget.value) }))}
            onKeyDown={(ev) => {
              if (ev.key === "Enter") a.editar((x) => ponerMovimiento(x, { segundos: segundosDe(ev.currentTarget.value) }));
            }}
          />
          <small>segundos</small>
        </span>
      </PulsoField>
    </GrupoDelPanel>
  );
}

export function GrupoNota() {
  const a = useArmado();
  const e = a.escena;
  return (
    <GrupoDelPanel grupo="nota" titulo="Nota del expositor" icono={FileText} resumen={e.nota.trim() ? "Con nota" : "Sin nota"}>
      <CampoLargo key={`n-${e.id}`} rotulo="Nota" valor={e.nota} filas={3} filasMaximas={10} largoMaximo={4000} ayuda="No se publica." alCambiar={(nota) => a.editar((x) => ponerTexto(x, { nota }))} />
    </GrupoDelPanel>
  );
}
