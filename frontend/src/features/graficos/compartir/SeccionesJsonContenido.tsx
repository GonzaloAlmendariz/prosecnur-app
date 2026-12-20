// Secciones JSON (C12): elegir qué componentes del plan viajan, cómo se importan y exportar o importar el archivo. La
// importación se valida primero y se escribe sólo tras confirmar. Mismo cuerpo en el diálogo de Láminas y en el
// popover del Editor anterior ("Selección avanzada"). El JSON exportado sale en el contenedor de archivo del kit, en
// forma bloque bajo los botones (ADR 0133, fase 5). Desde G2 de la segunda pasada (2026-11-14) usa el kit: interruptores
// con su descripción entera (antes se cortaba a dos líneas), el modo en un segmentado y, en el diálogo, las acciones en
// el pie fijo.

import { useId, useMemo, useRef } from "react";
import { Download, Upload } from "../../../vendor/lucide-react";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { AccionesCompartir } from "./ranuraAcciones";
import { ConfirmacionCompartir, MotivoNoDisponible } from "./ConfirmacionCompartir";
import { usePlanStore } from "../store";
import { GRAFICOS_JSON_SECTIONS, resumenImportacion, type ModoImportacionJson } from "./seccionesJson";
import { textoConfirmarImportacion } from "./textosConfirmacion";
import type { ControlCompartir } from "./useCompartirPlan";
import "./compartir.css";

const MODOS: readonly { valor: ModoImportacionJson; etiqueta: string; detalle: string }[] = [
  { valor: "merge", etiqueta: "Combinar", detalle: "Conserva lo existente y suma lo del archivo." },
  { valor: "replace", etiqueta: "Reemplazar", detalle: "Sustituye solo los componentes incluidos." },
];

export function SeccionesJsonContenido({ control }: { control: ControlCompartir }) {
  const { estado, disponibilidad, nSecciones } = control;
  const exportar = disponibilidad.exportarJson;
  const importar = disponibilidad.importarJson;
  const motivoExportarId = useId();
  const motivoImportarId = useId();
  const modoId = useId();
  const componentesId = useId();
  const archivoRef = useRef<HTMLInputElement>(null);
  const pendiente = estado.importacionPendiente;
  const entrega = control.entregas.json;
  const exportando = entrega.estado.fase === "en_curso";
  const preparando = estado.ocupado === "preparar-json";
  // El estilo del cliente del editor es el del proyecto hidratado: sus logos son los que existen aquí. La composición
  // (`componerImportacion`) aplica la misma regla sobre lo que relee del backend, así que el aviso dice lo que pasará.
  const estiloCliente = usePlanStore((s) => s.estiloCliente);
  const resumen = useMemo(
    () => (pendiente ? resumenImportacion({ estilo_cliente: estiloCliente }, pendiente.entrante, pendiente.secciones) : null),
    [estiloCliente, pendiente],
  );

  const acciones = (
    <div className="pulso-f6-compartir-botones">
      <PulsoButton variant="secondary" onClick={() => void control.exportarJson()}
        aria-describedby={exportar.habilitado ? undefined : motivoExportarId}
        disabled={!exportar.habilitado || exportando || nSecciones === 0}>
        <Download size={14} aria-hidden="true" /> Exportar componentes
      </PulsoButton>
      <PulsoButton variant="secondary" onClick={() => archivoRef.current?.click()}
        aria-describedby={importar.habilitado ? undefined : motivoImportarId}
        disabled={!importar.habilitado || preparando || estado.ocupado === "importar-json" || nSecciones === 0}
        aria-busy={preparando || undefined}>
        <Upload size={14} aria-hidden="true" /> {preparando ? "Leyendo archivo" : "Importar componentes"}
      </PulsoButton>
      <input
        ref={archivoRef}
        type="file"
        hidden
        tabIndex={-1}
        aria-hidden="true"
        accept=".json,application/json"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          void control.prepararImportacion(file);
        }}
      />
    </div>
  );
  const modoElegido = MODOS.find((m) => m.valor === estado.modo) ?? MODOS[0];

  return (
    <div className="pulso-f6-compartir-secciones">
      <div className="pulso-f6-compartir-secciones-cabecera">
        <h3 id={componentesId}>Componentes del plan</h3>
        <span className="pulso-f6-compartir-botones">
          <PulsoButton variant="secondary" size="sm" onClick={() => control.elegirTodas(true)} disabled={nSecciones === GRAFICOS_JSON_SECTIONS.length}>Todo</PulsoButton>
          <PulsoButton variant="secondary" size="sm" onClick={() => control.elegirTodas(false)} disabled={nSecciones === 0}>Nada</PulsoButton>
        </span>
      </div>

      <div
        className="pulso-f6-compartir-componentes"
        role="group"
        aria-labelledby={componentesId}
        data-qa-geometry-group="graficos/f6-secciones-json-componentes"
        data-qa-geometry-contract="equal"
      >
        {GRAFICOS_JSON_SECTIONS.map((section) => (
          <div key={section.id} className="pulso-f6-compartir-componente" data-qa-geometry-member>
            <PulsoSwitch
              size="sm"
              label={section.label}
              description={section.help}
              checked={estado.secciones[section.id]}
              onCheckedChange={(valor) => control.elegirSeccion(section.id, valor)}
            />
          </div>
        ))}
      </div>

      <div className="pulso-f6-compartir-modo">
        <span id={modoId} className="pulso-f6-compartir-modo-rotulo">Al importar</span>
        <GlidingRadioGroup
          value={estado.modo}
          options={MODOS}
          getOptionValue={(m) => m.valor}
          onValueChange={(modo) => control.elegirModo(modo)}
          className="pulso-f6-compartir-modo-opciones"
          aria-labelledby={modoId}
        >
          {(m) => <span>{m.etiqueta}</span>}
        </GlidingRadioGroup>
        <p className="pulso-f6-compartir-modo-detalle">{modoElegido.detalle}</p>
      </div>

      <AccionesCompartir>{acciones}</AccionesCompartir>

      {entrega.estado.fase !== "inactiva" && (
        <ContenedorEntregable estado={entrega.estado} forma="bloque" onCerrar={entrega.cerrar} />
      )}

      {!exportar.habilitado && <MotivoNoDisponible id={motivoExportarId} motivo={exportar.motivo} />}
      {!importar.habilitado && <MotivoNoDisponible id={motivoImportarId} motivo={importar.motivo} />}

      {pendiente && importar.habilitado && (
        <ConfirmacionCompartir
          texto={textoConfirmarImportacion(pendiente.modo, pendiente.seccionIds.length, pendiente.nombreArchivo, {
            ausentes: resumen?.ausentes.map((s) => s.label),
            logosDescartados: resumen?.logosDescartados.map((l) => l.rotulo),
          })}
          ocupado={estado.ocupado === "importar-json"}
          onConfirmar={() => void control.confirmarImportacion()}
          onCancelar={control.cancelarConfirmacion}
        />
      )}
    </div>
  );
}
