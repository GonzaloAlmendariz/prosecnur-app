// Los controles del operativo en su panel lateral (`panel=operativo` de
// Reglas): las fechas de campo y las respuestas casi iguales. Dos cajas del kit
// sueltas en el cuerpo del panel, sin tarjeta que las contenga ni plegado
// (V-08 de la segunda pasada). Cada una se enciende con su switch, que no
// repite su estado en texto; sus campos quedan a la vista aunque esté apagada.
//
// La lista de preguntas se lee con `useInventarioDeBase`: mientras llega, el
// selector muestra lo guardado y espera; si falla, se dice la causa (V-07).
import { useId, useMemo, type ReactNode } from "react";
import { CalendarDays, Check, Copy, X } from "../../../vendor/lucide-react";
import { CLASE_CHIP_CON_CONTROLES, ChipControl } from "../../../components/ChipConControles";
import { Panel } from "../../../components/Panel";
import { LoadingBlock } from "../../../components/States";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { formatoConteo } from "../../../lib/formatoNumero";
import { CampoPregunta } from "../reglas/campos/CampoPregunta";
import type { InstrumentoOperationalConfig, InstrumentoUpstreamUniverseSummary } from "../types";
import type { LecturaDeConfiguracion } from "./RolesDeclarados";
import {
  avisoDelPeriodo,
  buildOperationalNarratives,
  DEFAULT_DUPLICATE_MINIMUM_COVERAGE,
  DEFAULT_DUPLICATE_SIMILARITY_THRESHOLD,
  MIN_DUPLICATE_COMPARISON_VARIABLES,
  rankOperationalVariables,
  validateOperationalConfig,
} from "../operationalControlsModel";
import { useInventarioDeBase } from "./useInventarioDeBase";
import { opcionesDeZona } from "./zonasHorarias";

/** El nombre de cada caja, también en el resumen de reglas: una sola palabra para cada control. */
const TITULO_DE_SECCION = { field_period: "Fechas de campo", duplicates: "Respuestas casi iguales" } as const;

type Props = {
  baseNombre?: string | null;
  value: InstrumentoOperationalConfig;
  configuracion?: LecturaDeConfiguracion;
  upstreamUniverse?: InstrumentoUpstreamUniverseSummary | null;
  disabled?: boolean;
  onChange: (value: InstrumentoOperationalConfig) => void;
};

export default function InstrumentoOperationalControls({
  baseNombre,
  value,
  configuracion = "lista",
  upstreamUniverse,
  disabled = false,
  onChange,
}: Props) {
  const inventario = useInventarioDeBase(baseNombre);
  const errors = validateOperationalConfig(value);
  const narratives = useMemo(() => buildOperationalNarratives(value), [value]);
  const porFecha = useMemo(() => rankOperationalVariables(inventario.variables, "period"), [inventario.variables]);
  const porCompletitud = useMemo(
    () => rankOperationalVariables(inventario.variables, "duplicates").filter((v) => !value.duplicates.variables.includes(v.name)),
    [inventario.variables, value.duplicates.variables],
  );
  const similitud = Math.round((value.duplicates.similarity_threshold || DEFAULT_DUPLICATE_SIMILARITY_THRESHOLD) * 100);
  const cobertura = Math.round((value.duplicates.minimum_coverage || DEFAULT_DUPLICATE_MINIMUM_COVERAGE) * 100);
  const elegidas = value.duplicates.variables;

  function update<K extends keyof InstrumentoOperationalConfig>(key: K, patch: Partial<InstrumentoOperationalConfig[K]>) {
    onChange({ ...value, [key]: Object.assign({}, value[key], patch) });
  }

  // Sin la configuración guardada, los valores por defecto dirían "apagado" sobre controles encendidos.
  if (configuracion !== "lista") {
    return (
      <div className="pulso-operativo" data-audit-ready={configuracion === "error" ? "vacio:configuracion-ilegible" : "false"}>
        {configuracion === "error" ? (
          <p className="pulso-operativo-error" role="alert">No se pudo leer la configuración guardada del operativo.</p>
        ) : (
          <LoadingBlock variant="inline" minHeight={120} label="Leyendo la configuración guardada" />
        )}
      </div>
    );
  }

  return (
    <div
      className="pulso-operativo"
      data-audit-ready={inventario.lectura === "leyendo" ? "false" : "validacion-operativo"}
      aria-busy={inventario.lectura === "leyendo" ? true : undefined}
      data-qa-geometry-group="validacion/operativo"
      data-qa-geometry-contract="intrinsic"
    >
      {inventario.lectura === "error" ? (
        <p className="pulso-operativo-error" role="alert">
          No se pudo leer la lista de preguntas de la base. Lo guardado se conserva.
        </p>
      ) : null}

      {upstreamUniverse?.applied ? (
        <p className="pulso-operativo-universo" role="status">
          <Check size={14} aria-hidden="true" />
          <span>
            Encuestas incluidas: {formatoConteo(upstreamUniverse.included)} de {formatoConteo(upstreamUniverse.total)} recibidas
          </span>
        </p>
      ) : null}

      <SeccionOperativa
        icono={<CalendarDays size={14} aria-hidden="true" />}
        titulo={TITULO_DE_SECCION.field_period}
        descripcion="Señala entrevistas fechadas antes del inicio o después del cierre."
        aviso={avisoDelPeriodo(value.field_period)}
        activa={value.field_period.enabled}
        disabled={disabled}
        onToggle={(enabled) => update("field_period", { enabled })}
        error={errors.field_period}
      >
        <CampoDePregunta rotulo="Variable de fecha">
          <CampoPregunta
            variables={porFecha}
            inventario={inventario.lectura}
            valor={value.field_period.variable}
            ariaLabel="Variable de fecha"
            placeholder="Elegir variable"
            onCambio={(variable) => update("field_period", { variable })}
          />
        </CampoDePregunta>
        <PulsoFieldRow geometryGroup="validacion/operativo-fechas" className="pulso-operativo-fechas">
          <PulsoField label="Inicio">
            <PulsoInput
              size="sm"
              type="date"
              value={value.field_period.start_date}
              max={value.field_period.end_date || undefined}
              onChange={(e) => update("field_period", { start_date: e.target.value })}
            />
          </PulsoField>
          <PulsoField label="Cierre">
            <PulsoInput
              size="sm"
              type="date"
              value={value.field_period.end_date}
              min={value.field_period.start_date || undefined}
              onChange={(e) => update("field_period", { end_date: e.target.value })}
            />
          </PulsoField>
        </PulsoFieldRow>
        <PulsoField label="Zona horaria">
          <PulsoSelect
            size="sm"
            value={value.field_period.timezone || undefined}
            placeholder="Elegir zona"
            options={opcionesDeZona(value.field_period.timezone)}
            disabled={disabled || !value.field_period.enabled}
            onValueChange={(timezone) => update("field_period", { timezone })}
          />
        </PulsoField>
        <p className="pulso-operativo-nota">
          Una fecha vacía no cuenta como fuera del periodo; la revisa la regla de completitud.
        </p>
      </SeccionOperativa>

      <SeccionOperativa
        icono={<Copy size={14} aria-hidden="true" />}
        titulo={TITULO_DE_SECCION.duplicates}
        descripcion={`Señala pares de entrevistas que coinciden en ${similitud} % o más de las preguntas elegidas.`}
        activa={value.duplicates.enabled}
        disabled={disabled}
        onToggle={(enabled) => update("duplicates", { enabled })}
        error={errors.duplicates}
      >
        <CampoDePregunta
          rotulo="Preguntas que se comparan"
          detalle={elegidas.length
            ? `${formatoConteo(elegidas.length)} ${elegidas.length === 1 ? "elegida" : "elegidas"}, mínimo ${formatoConteo(MIN_DUPLICATE_COMPARISON_VARIABLES)}`
            : `Mínimo ${formatoConteo(MIN_DUPLICATE_COMPARISON_VARIABLES)}`}
        >
          <CampoPregunta
            variables={porCompletitud}
            inventario={inventario.lectura}
            valor=""
            ariaLabel="Agregar pregunta a la comparación"
            placeholder="Agregar pregunta"
            onCambio={(variable) => {
              if (variable) update("duplicates", { variables: [...elegidas, variable] });
            }}
          />
        </CampoDePregunta>
        {elegidas.length ? (
          <ul className="pulso-operativo-elegidas" aria-label="Preguntas que se comparan">
            {elegidas.map((variable) => (
              <li key={variable} className={CLASE_CHIP_CON_CONTROLES}>
                <code>{variable}</code>
                <ChipControl
                  aria-label={`Quitar ${variable}`}
                  disabled={disabled || !value.duplicates.enabled}
                  onClick={() => update("duplicates", { variables: elegidas.filter((item) => item !== variable) })}
                >
                  <X size={12} aria-hidden="true" />
                </ChipControl>
              </li>
            ))}
          </ul>
        ) : (
          <p className="pulso-operativo-nota">Ninguna pregunta elegida.</p>
        )}
        <p className="pulso-operativo-nota">
          Se exige respuesta comparable en al menos {cobertura} % de las preguntas. Se señalan las dos entrevistas; ninguna se elimina.
        </p>
      </SeccionOperativa>

      {narratives.length > 0 ? (
        <Panel variant="subtle" className="pulso-operativo-reglas" title="Reglas que se añadirán">
          <div className="pulso-operativo-reglas-lista">
            {narratives.map((item) => (
              <article key={item.key}>
                <strong>{TITULO_DE_SECCION[item.key]}</strong>
                <dl>
                  <dt>Base</dt><dd>{item.universe}</dd>
                  <dt>Variables</dt><dd>{item.variables}</dd>
                  <dt>Condición</dt><dd>{item.condition}</dd>
                  <dt>Se marca cuando</dt><dd>{item.violation}</dd>
                  <dt>Acción</dt><dd>{item.action}</dd>
                </dl>
              </article>
            ))}
          </div>
        </Panel>
      ) : null}
    </div>
  );
}

/** Una de las dos cajas: cabecera con ícono, nombre y switch; campos debajo, deshabilitados si está apagada. */
function SeccionOperativa({
  icono,
  titulo,
  descripcion,
  aviso = null,
  activa,
  disabled,
  onToggle,
  error,
  children,
}: {
  icono: ReactNode;
  titulo: string;
  descripcion: string;
  /** El estado guardado cuando la caja no tiene nada que mostrar en sus campos (p. ej. sin periodo declarado). */
  aviso?: string | null;
  activa: boolean;
  disabled?: boolean;
  onToggle: (enabled: boolean) => void;
  error?: string;
  children: ReactNode;
}) {
  const errorId = useId();
  return (
    <Panel
      className={`pulso-operativo-seccion${activa ? " is-activa" : ""}`}
      title={
        <span className="pulso-operativo-seccion-titulo">
          <span className="pulso-operativo-seccion-icono">{icono}</span>
          {titulo}
        </span>
      }
      actions={
        <PulsoSwitch
          size="sm"
          ariaLabel={`Activar ${titulo.toLowerCase()}`}
          checked={activa}
          disabled={disabled}
          describedBy={activa && error ? errorId : undefined}
          onCheckedChange={onToggle}
        />
      }
    >
      <div className="pulso-operativo-seccion-cuerpo">
        <p className="pulso-operativo-descripcion">{descripcion}</p>
        {aviso ? <p className="pulso-operativo-nota">{aviso}</p> : null}
        <fieldset className="pulso-operativo-campos" disabled={!activa || disabled}>
          {children}
        </fieldset>
        {activa && error ? (
          <p id={errorId} className="pulso-operativo-error" role="alert">{error}</p>
        ) : null}
      </div>
    </Panel>
  );
}

/** Rótulo de un selector de pregunta, que no es un control nativo y no lo enlaza `PulsoField`. */
function CampoDePregunta({ rotulo, detalle, children }: { rotulo: string; detalle?: string; children: ReactNode }) {
  return (
    <div className="pulso-operativo-campo" role="group" aria-label={rotulo}>
      <span className="pulso-operativo-rotulo">
        {rotulo}
        {detalle ? <small>{detalle}</small> : null}
      </span>
      {children}
    </div>
  );
}
