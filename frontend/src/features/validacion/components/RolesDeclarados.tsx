import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, KeyRound, ListChecks, MessageSquare, User } from "../../../vendor/lucide-react";
import { apiV2RolesSugerencias } from "../../../api/client";
import { Panel } from "../../../components/Panel";
import { LoadingBlock } from "../../../components/States";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { serializarDireccion } from "../../../lib/navegacion/direccion";
import type { InstrumentoOperationalConfig, RolesSugerencias } from "../types";
import { textoCondicion } from "../casoValidoManualModel";
import { FichaDelCaso } from "./FichaDelCaso";
import { useInventarioDeBase } from "./useInventarioDeBase";

// =============================================================================
// RolesDeclarados — qué es un caso, quién lo recolectó y cuál cuenta
// =============================================================================
// Las verificaciones de Validación no pueden nombrar variables de un proyecto:
// preguntan por el rol y el estudio declara cuál es su columna. El problema es
// que declarar entre 190 columnas a ciegas es hostil, así que la app perfila la
// base y propone candidatas con la evidencia que las sostiene.
//
// Proponer no es decidir. Cada sugerencia se adopta con un clic explícito y
// dice qué efecto tendría — sobre todo el criterio de validez, que cambia el N
// del estudio y donde una variable de ruta se disfraza fácil de criterio.
//
// Cada rol es una caja del kit (`Panel`) suelta en el cuerpo del panel lateral,
// sin una tarjeta que las contenga (V-07 de la segunda pasada). La marca de
// lista espera a las sugerencias y a la lista de preguntas: antes, la captura
// se tomaba con los selectores todavía vacíos.

/** Universo de análisis en la gramática v3; si el manifiesto no lo resuelve, no hay botón. */
const A_UNIVERSO = (() => {
  const href = serializarDireccion({ modulo: "procesamiento", seccion: "analitica", panel: "universo" });
  return href && href !== "/" ? href : null;
})();

/** Si ya llegó del backend la configuración guardada; antes, `value` son los valores por defecto. */
export type LecturaDeConfiguracion = "leyendo" | "lista" | "error";

type Props = {
  value: InstrumentoOperationalConfig;
  configuracion?: LecturaDeConfiguracion;
  onChange: (next: InstrumentoOperationalConfig) => void;
  baseNombre?: string | null;
  disabled?: boolean;
};

export default function RolesDeclarados({ value, onChange, baseNombre, disabled, configuracion = "lista" }: Props) {
  const [sug, setSug] = useState<RolesSugerencias | null>(null);
  const [cargando, setCargando] = useState(true);
  const inventario = useInventarioDeBase(baseNombre);
  const navigate = useNavigate();

  useEffect(() => {
    let vivo = true;
    setCargando(true);
    // Las sugerencias son una ayuda, no un requisito: si fallan, el analista
    // sigue pudiendo declarar los roles a mano.
    apiV2RolesSugerencias(baseNombre)
      .then((r) => { if (vivo) setSug(r); })
      .catch(() => { if (vivo) setSug(null); })
      .finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, [baseNombre]);

  const identidad = value.identity;
  const validez = value.caso_valido;
  const abiertas = value.abiertas ?? { enabled: false, variables: [] };
  const listo = configuracion !== "leyendo" && !cargando && inventario.lectura !== "leyendo";

  // Cada variable se nombra por su enunciado; el código queda en el título.
  const enunciado = (variable: string) => inventario.variables.find((v) => v.name === variable)?.label || variable;

  function setIdentidad(patch: Partial<InstrumentoOperationalConfig["identity"]>) {
    onChange({ ...value, identity: { ...identidad, ...patch } });
  }
  function setAbiertas(patch: Partial<InstrumentoOperationalConfig["abiertas"]>) {
    onChange({ ...value, abiertas: { ...abiertas, ...patch } });
  }

  // Sin la configuración guardada, los valores por defecto dirían "Sin declarar" sobre roles declarados.
  if (configuracion !== "lista") {
    return (
      <div className="pulso-roles" data-audit-ready={configuracion === "error" ? "vacio:configuracion-ilegible" : "false"}>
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
      className="pulso-roles"
      data-audit-ready={listo ? "validacion-roles" : "false"}
      aria-busy={listo ? undefined : true}
      data-qa-geometry-group="validacion/roles"
      data-qa-geometry-contract="intrinsic"
    >
      {/* --- Identidad del caso ------------------------------------------- */}
      <RolBloque
        icono={<KeyRound size={14} aria-hidden="true" />}
        titulo="Identidad del caso"
        ayuda="Variables que identifican a la persona encuestada. Con ellas se detectan casos repetidos."
        activo={identidad.enabled}
        onToggle={(enabled) => setIdentidad({ enabled })}
        disabled={disabled}
        resumen={identidad.variables.length ? identidad.variables.map(enunciado).join(" + ") : "Sin declarar"}
      >
        {!cargando && sug?.identidad.llaves.length ? (
          <Sugerencias
            titulo="Sugeridas"
            items={sug.identidad.llaves.map((k) => ({
              clave: k.variable,
              etiqueta: k.etiqueta || k.variable,
              porque: k.porque,
              yaEsta: identidad.variables.includes(k.variable),
            }))}
            onUsar={(clave) =>
              setIdentidad({
                enabled: true,
                variables: [...new Set([...identidad.variables, clave])],
              })
            }
            disabled={disabled}
          />
        ) : !cargando && sug && !identidad.variables.length ? (
          <p className="pulso-rol-bloque-ayuda">Ninguna variable de la base distingue a cada caso.</p>
        ) : null}
      </RolBloque>

      {/* --- Agente -------------------------------------------------------- */}
      <RolBloque
        icono={<User size={14} aria-hidden="true" />}
        titulo="Quién recolectó"
        ayuda="La variable del encuestador. Con ella se detectan variantes de un mismo nombre."
        activo={identidad.enabled && identidad.agent_variable.length > 0}
        disabled={disabled}
        resumen={identidad.agent_variable ? enunciado(identidad.agent_variable) : "Sin declarar"}
      >
        {!cargando && sug?.identidad.agentes.length ? (
          <Sugerencias
            titulo="Sugeridas"
            items={sug.identidad.agentes.map((a) => ({
              clave: a.variable,
              etiqueta: a.etiqueta || a.variable,
              porque: a.porque,
              yaEsta: identidad.agent_variable === a.variable,
            }))}
            onUsar={(clave) => setIdentidad({ enabled: true, agent_variable: clave })}
            disabled={disabled}
          />
        ) : !cargando && sug && !identidad.agent_variable ? (
          <p className="pulso-rol-bloque-ayuda">La base no tiene una variable que identifique a quien recolectó.</p>
        ) : null}
      </RolBloque>

      {/* --- Ficha del caso: para buscar la ficha física desde Hallazgos --- */}
      <RolBloque
        icono={<FileText size={14} aria-hidden="true" />}
        titulo="Ficha del caso"
        ayuda="El número de encuesta y quién la digitó. Salen en la tabla de casos de Hallazgos y en el caso completo."
        activo={Boolean(identidad.survey_number_variable || identidad.typist_variable)}
        disabled={disabled}
      >
        <FichaDelCaso
          variables={inventario.variables}
          inventario={inventario.lectura}
          numero={identidad.survey_number_variable}
          digitador={identidad.typist_variable}
          disabled={disabled}
          onChange={setIdentidad}
        />
      </RolBloque>

      {/* --- Universo de análisis: se define en Analítica (Gonzalo, 2026-10-16:
          "debería ser algo de Analítica"). Validación lo respeta: no revisa
          los casos que no cuentan. Aquí sólo se muestra. */}
      <RolBloque
        icono={<ListChecks size={14} aria-hidden="true" />}
        titulo="Universo de análisis"
        ayuda="Se define en Analítica. Las verificaciones no revisan los casos que quedan fuera."
        activo={validez.enabled}
        disabled={disabled}
        resumen={validez.enabled && validez.condiciones.length
          ? validez.condiciones.map((c) => textoCondicion(c)).join(" y ")
          : "Cuentan todos los casos"}
        accion={A_UNIVERSO ? (
          <PulsoButton variant="secondary" size="sm" nav onClick={() => navigate(A_UNIVERSO)}>
            Abrir Analítica
          </PulsoButton>
        ) : null}
      />

      {/* --- Preguntas abiertas que se vigilan ----------------------------- */}
      <RolBloque
        icono={<MessageSquare size={14} aria-hidden="true" />}
        titulo="Respuestas abiertas vigiladas"
        ayuda='Las de "otro, especifique" ya se vigilan. Aquí se suman las preguntas de texto que no dependen de otra.'
        activo={abiertas.enabled}
        onToggle={(enabled) => setAbiertas({ enabled })}
        disabled={disabled}
        resumen={abiertas.variables.length
          ? abiertas.variables.join(" + ")
          : "Solo las que dependen de otra pregunta"}
      >
        {!cargando && sug?.abiertas?.length ? (
          <Sugerencias
            titulo="Preguntas de texto independientes"
            items={sug.abiertas.map((a) => ({
              clave: a.variable,
              etiqueta: a.etiqueta ? `${a.etiqueta} (${a.variable})` : a.variable,
              porque: a.porque,
              // Declarar una columna operativa alertaría en CADA caso de la
              // base —un teléfono no tiene letras—, así que el riesgo se dice
              // antes del clic, no después.
              aviso: a.probable_operativa
                ? `Parece captura operativa; alertaría en los ${a.n_respuestas} casos`
                : `${a.n_respuestas} respuestas, ${a.palabras_promedio} palabras en promedio`,
              tono: a.probable_operativa ? ("warn" as const) : ("ok" as const),
              yaEsta: abiertas.variables.includes(a.variable),
            }))}
            onUsar={(clave) =>
              setAbiertas({
                enabled: true,
                variables: [...new Set([...abiertas.variables, clave])],
              })
            }
            onQuitar={(clave) =>
              setAbiertas({ variables: abiertas.variables.filter((v) => v !== clave) })
            }
            disabled={disabled}
          />
        ) : null}
      </RolBloque>
    </div>
  );
}

/**
 * Un rol: caja del kit con su ícono, su nombre y, si se declara con un
 * interruptor, el switch a la derecha. El switch no repite su estado en texto
 * (lo dice `aria-checked`); el resumen dice qué quedó declarado.
 */
function RolBloque({
  icono, titulo, ayuda, activo, onToggle, resumen, children, disabled, accion,
}: {
  icono: ReactNode;
  titulo: string;
  ayuda: string;
  activo: boolean;
  onToggle?: (v: boolean) => void;
  resumen?: string;
  children?: ReactNode;
  disabled?: boolean;
  accion?: ReactNode;
}) {
  return (
    <Panel
      className={`pulso-rol-bloque${activo ? " is-activo" : ""}`}
      title={
        <span className="pulso-rol-bloque-titulo">
          <span className="pulso-rol-bloque-icono">{icono}</span>
          {titulo}
        </span>
      }
      actions={onToggle ? (
        <PulsoSwitch
          size="sm"
          ariaLabel={`Declarar ${titulo.toLowerCase()}`}
          checked={activo}
          disabled={disabled}
          onCheckedChange={onToggle}
        />
      ) : undefined}
    >
      <div className="pulso-rol-bloque-cuerpo">
        <p className="pulso-rol-bloque-ayuda">{ayuda}</p>
        {resumen || accion ? (
          <div className="pulso-rol-bloque-pie">
            {resumen ? <span className="pulso-rol-bloque-resumen">{resumen}</span> : null}
            {accion}
          </div>
        ) : null}
        {children}
      </div>
    </Panel>
  );
}

function Sugerencias({
  titulo, items, onUsar, onQuitar, disabled,
}: {
  titulo: string;
  items: Array<{
    clave: string;
    etiqueta: string;
    porque: string;
    aviso?: string;
    tono?: "ok" | "warn";
    yaEsta: boolean;
  }>;
  onUsar: (clave: string) => void;
  onQuitar?: (clave: string) => void;
  disabled?: boolean;
}) {
  if (!items.length) return null;
  return (
    <div className="pulso-rol-sugerencias">
      <p className="pulso-rol-sugerencias-titulo">{titulo}</p>
      <ul data-qa-geometry-group="validacion/roles-sugerencias" data-qa-geometry-contract="intrinsic">
        {items.map((it) => (
          <li key={it.clave} className={it.tono === "warn" ? "is-aviso" : undefined}>
            <div>
              <code title={it.clave}>{it.etiqueta}</code>
              {it.aviso && <span className="pulso-rol-sugerencia-aviso">{it.aviso}</span>}
              <p>{it.porque}</p>
            </div>
            {it.yaEsta && onQuitar ? (
              <PulsoButton variant="ghost" size="sm" disabled={disabled}
                           onClick={() => onQuitar(it.clave)}
                           aria-label={`Quitar ${it.etiqueta}`}>
                Quitar
              </PulsoButton>
            ) : (
              <PulsoButton variant="secondary" size="sm" disabled={disabled || it.yaEsta}
                           onClick={() => onUsar(it.clave)}
                           aria-label={`Usar ${it.etiqueta}`}>
                {it.yaEsta ? "En uso" : "Usar"}
              </PulsoButton>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
