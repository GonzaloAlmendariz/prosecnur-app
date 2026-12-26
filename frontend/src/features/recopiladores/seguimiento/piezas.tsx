// Piezas comunes de las tres pestañas de Seguimiento: el estado de las
// conexiones, la confirmación de volver a asignar al azar y la línea de resultado.

import type { ReactNode } from "react";

import { Alert } from "../../../components/Alert";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { Loader2, PlugZap } from "../../../vendor/lucide-react";
import { useAbrirConfiguracion } from "../../home/useAbrirConfiguracion";
import { useSeguimientoStore } from "./store";

/** ¿Mailchimp y SurveyMonkey están listos? `null` mientras se leen. */
export function useConexiones(): { mailchimp: boolean; surveymonkey: boolean; leidas: boolean } {
  const opciones = useSeguimientoStore((s) => s.opciones);
  return {
    mailchimp: Boolean(opciones?.mailchimp.connected && !opciones.mailchimp.error),
    surveymonkey: Boolean(opciones?.surveymonkey.connected && !opciones.surveymonkey.error),
    leidas: opciones !== null,
  };
}

type Servicio = "mailchimp" | "surveymonkey";

/**
 * Lo que falta conectar, con el botón que abre Configuración en Conexiones; nada si está todo.
 * Revamp 08-12: antes era una línea roja suelta, repetida en cada pestaña y sin acción. Auditoría M13 (09-12): va
 * en un solo sitio, bajo la cabecera de la pestaña (`CabeceraDeSeguimiento`), y en una pestaña que sin conexión no
 * tiene nada que mostrar se pinta como su único vacío (`forma="vacio"`).
 */
export function AvisoDeConexiones({ necesita, forma = "aviso" }: { necesita: readonly Servicio[]; forma?: "aviso" | "vacio" }) {
  const opciones = useSeguimientoStore((s) => s.opciones);
  const error = useSeguimientoStore((s) => s.errorOpciones);
  const abrirConfiguracion = useAbrirConfiguracion();
  if (error) return <Alert kind="error">{error}</Alert>;
  if (!opciones) {
    return <p className="rec-sync-estado"><Loader2 size={14} className="pulso-spin" aria-hidden /> Revisando las conexiones</p>;
  }
  const faltan: string[] = [];
  let claveMala = false;
  if (necesita.includes("mailchimp")) {
    if (opciones.mailchimp.error) claveMala = true;
    else if (!opciones.mailchimp.connected) faltan.push("Mailchimp");
  }
  if (necesita.includes("surveymonkey") && !opciones.surveymonkey.connected) faltan.push("SurveyMonkey");
  if (!faltan.length && !claveMala) return null;
  const consecuencia = `Sin ${faltan.length > 1 ? "esas conexiones" : "esa conexión"} no se leen las campañas ni las respuestas.`;
  const boton = (
    <PulsoButton variant="secondary" size="sm" onClick={() => abrirConfiguracion("connections")}>
      <PlugZap size={14} aria-hidden /> Abrir Cuentas conectadas
    </PulsoButton>
  );
  if (forma === "vacio") {
    return (
      <div className="rec-seg-vacio-conexion" data-qa-geometry-capacity="owned">
        <EstadoVacio
          tamano="normal"
          icono={<PlugZap size={20} aria-hidden />}
          titulo={claveMala ? "No se pudo leer Mailchimp con la clave guardada" : `Falta conectar ${faltan.join(" y ")}`}
          descripcion={claveMala ? 'Revisa la clave con "Verificar" en Ajustes, Cuentas conectadas.' : consecuencia}
          accion={boton}
        />
      </div>
    );
  }
  const texto = claveMala
    ? `No se pudo leer Mailchimp con la clave guardada: revísala con "Verificar".${faltan.length ? ` Falta conectar ${faltan.join(" y ")}.` : ""}`
    : `Falta conectar ${faltan.join(" y ")}. ${consecuencia}`;
  return (
    <div className="rec-seg-aviso-conexion" role="status">
      <Alert kind="warn" acciones={boton}>{texto}</Alert>
    </div>
  );
}

/** Pide confirmar algo que no se deshace (volver a asignar al azar). */
export function Confirmar({ texto, accion, ocupado, onConfirmar, onCancelar }: {
  texto: ReactNode;
  accion: string;
  ocupado: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  return (
    <div className="rec-seg-confirmar" role="group" aria-label={accion}>
      <p>{texto}</p>
      <span className="rec-seg-acciones">
        <PulsoButton variant="secondary" size="sm" onClick={onCancelar} disabled={ocupado}>Cancelar</PulsoButton>
        <PulsoButton variant="danger" confirm size="sm" onClick={onConfirmar} disabled={ocupado}>{accion}</PulsoButton>
      </span>
    </div>
  );
}

export function Resultado({ titulo, lineas }: { titulo: string; lineas: readonly { texto: string; error?: boolean; id?: string }[] }) {
  return (
    <div className="rec-seg-resultado" role="status">
      <b>{titulo}</b>
      {lineas.length ? (
        <ul>
          {lineas.map((l, i) => <li key={l.id ?? `${i}-${l.texto}`} className={l.error ? "is-error" : undefined}>{l.texto}</li>)}
        </ul>
      ) : null}
    </div>
  );
}

/** Estado de un paso o etiqueta corta en una píldora. */
export function Chip({ tono, children }: { tono?: "hecho" | "sigue" | "aviso"; children: ReactNode }) {
  return <span className={`rec-seg-chip${tono ? ` is-${tono}` : ""}`}>{children}</span>;
}
