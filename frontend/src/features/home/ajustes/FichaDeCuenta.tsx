import { useId, type ReactNode } from "react";
import { Alert } from "../../../components/Alert";
import { EstadoChip } from "../../../components/EstadoChip";
import type { ChromeStatusTone } from "../../../components/ModuleCommandBar";
import { PulsoButton } from "../../../components/PulsoButton";
import { ChevronDown, type LucideIcon } from "../../../vendor/lucide-react";

export type EstadoDeCuenta = { texto: string; tono: ChromeStatusTone };
export type MensajeDeCuenta = { tipo: "ok" | "error"; texto: string } | null;

/**
 * Una cuenta conectada en Ajustes, Cuentas: una fila con el servicio, para qué sirve, su estado y un botón que
 * despliega lo que se configura. Cerrada solo dice si está conectada y con qué; el formulario aparece al pedirlo.
 * La usan SurveyMonkey, Kobo, Google Sheets, Mailchimp, Hugging Face y Cloudflare.
 */
export function FichaDeCuenta({
  icono: Icono,
  titulo,
  paraQue,
  estado,
  actual,
  abierta,
  onAlternar,
  conectada,
  mensaje,
  children,
  tarjeta,
}: {
  icono: LucideIcon;
  titulo: string;
  paraQue: string;
  estado: EstadoDeCuenta;
  /** Con qué está conectada (cuenta, servidor, clave enmascarada). Solo cuando hay conexión. */
  actual?: ReactNode;
  abierta: boolean;
  onAlternar: () => void;
  conectada: boolean;
  mensaje?: MensajeDeCuenta;
  children: ReactNode;
  /** Ancla para los enlaces que abren Ajustes en esta cuenta (`foco=cloudflare`). */
  tarjeta?: string;
}) {
  const id = useId();
  return (
    <article
      className={`ajustes-cuenta${abierta ? " is-abierta" : ""}`}
      aria-labelledby={`${id}-titulo`}
      tabIndex={tarjeta ? -1 : undefined}
      data-tarjeta-de-configuracion={tarjeta}
    >
      <div className="ajustes-cuenta-fila">
        <span className="ajustes-cuenta-icono" aria-hidden="true">
          <Icono size={18} strokeWidth={2} />
        </span>
        <div className="ajustes-cuenta-texto">
          <h4 id={`${id}-titulo`}>{titulo}</h4>
          <p>{paraQue}</p>
          {conectada && actual ? <p className="ajustes-cuenta-actual">{actual}</p> : null}
        </div>
        <EstadoChip tone={estado.tono} label={estado.texto} />
        <PulsoButton
          variant="secondary"
          size="sm"
          aria-expanded={abierta}
          aria-controls={`${id}-detalle`}
          onClick={onAlternar}
          className="ajustes-cuenta-alternar"
        >
          {abierta ? "Cerrar" : conectada ? "Administrar" : "Conectar"}
          <ChevronDown size={14} aria-hidden="true" className="ajustes-cuenta-flecha" />
        </PulsoButton>
      </div>
      {abierta ? (
        <div className="ajustes-cuenta-detalle" id={`${id}-detalle`}>
          {children}
        </div>
      ) : null}
      {mensaje ? (
        <div className="ajustes-cuenta-mensaje" role={mensaje.tipo === "error" ? "alert" : "status"}>
          <Alert kind={mensaje.tipo === "error" ? "error" : "info"}>{mensaje.texto}</Alert>
        </div>
      ) : null}
    </article>
  );
}

/** Fila de botones al pie del formulario de una cuenta. */
export function AccionesDeCuenta({ children }: { children: ReactNode }) {
  return <div className="ajustes-cuenta-acciones">{children}</div>;
}
