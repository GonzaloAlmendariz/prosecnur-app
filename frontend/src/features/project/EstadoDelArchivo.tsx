import { useState } from "react";
import { PulsoButton } from "../../components/PulsoButton";
import { reintentarGuardados, useGuardadoDeModulos } from "../../lib/guardadoDeModulos";
import { AlertTriangle, CheckCircle2, Circle, Loader2 } from "../../vendor/lucide-react";
import { estadoDelArchivo } from "./modeloEstadoDelArchivo";
import type { UseProjectReturn } from "./useProject";

type Props = { project: Pick<UseProjectReturn, "status" | "guardando" | "error"> };

const CLASE = { guardando: "is-guardando", error: "is-error", "sin-guardar": "is-dirty", guardado: "is-saved" } as const;

/** El estado del guardado dentro del chip del proyecto. `clase` es la del chip que lo lleva. */
export function EstadoDelArchivo({ project, clase }: Props & { clase: string }) {
  const modulos = useGuardadoDeModulos();
  const estado = estadoDelArchivo({ status: project.status, guardando: project.guardando, error: project.error, modulos });
  if (!estado) return null;
  const Icono = { guardando: Loader2, error: AlertTriangle, "sin-guardar": Circle, guardado: CheckCircle2 }[estado.clave];
  return (
    <span className={`${clase} ${CLASE[estado.clave]}`} role="status" title={estado.detalle} aria-label={`${estado.texto}. ${estado.detalle}`}>
      <Icono size={estado.clave === "sin-guardar" ? 7 : 10} fill={estado.clave === "sin-guardar" ? "currentColor" : "none"}
        className={estado.clave === "guardando" ? "pulso-spin" : undefined} aria-hidden="true" />
      {estado.texto}
    </span>
  );
}

/** Junto al chip, no dentro: el chip ya es un botón. Dura hasta que el cambio llega. */
export function ReintentarGuardado() {
  const { fallidos } = useGuardadoDeModulos();
  const [enviando, setEnviando] = useState(false);
  if (!fallidos.length && !enviando) return null;
  return (
    <PulsoButton variant="secondary" size="sm" disabled={enviando} title={fallidos.map((f) => f.area).join(", ")}
      onClick={() => {
        setEnviando(true);
        void reintentarGuardados().finally(() => setEnviando(false));
      }}>
      Reintentar
    </PulsoButton>
  );
}
