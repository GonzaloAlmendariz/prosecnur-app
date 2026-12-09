// Salto a otro módulo (9 dic 2026, identidad entre módulos). Cada módulo
// escribía su propio botón para lo mismo: "Abrir Monitoreo", "Ir a Monitoreo",
// "Abrir en Material de campo", "Ver en Hojas de ruta", con un botón primario
// en un lado, un enlace suelto en otro y una clase propia en un tercero. Aquí
// el salto lleva siempre el ícono del módulo de destino en su color, de modo
// que se reconoce como un cambio de módulo antes de leerlo, y la flecha de
// navegación del kit (K4).
//
// El rótulo nombra el destino con "Abrir": "Abrir Monitoreo" o, si apunta a una
// vista concreta, "Abrir <vista> en <módulo>" (`vista`). Sin `ruta`, va al
// módulo.

import type { CSSProperties } from "react";
import { useNavigate } from "react-router-dom";

import { PROSECNUR_MODULES, type ProsecnurModuleSlug } from "../lib/modules";
import { PulsoButton, type PulsoButtonSize } from "./PulsoButton";
import "./abrir-en-modulo.css";

export type AbrirEnModuloProps = {
  modulo: ProsecnurModuleSlug;
  /** Dirección dentro del módulo (`/monitoreo?modo=territorial&seccion=insumos`). Sin ella, el módulo. */
  ruta?: string;
  /** La vista de destino cuando no es el módulo entero: "Abrir Fuentes en Monitoreo". */
  vista?: string;
  /** `secondary` (por omisión) en el cuerpo; `primary` cuando el salto es LA acción del panel; `link` dentro de un texto. */
  variant?: "primary" | "secondary" | "link";
  size?: PulsoButtonSize;
  disabled?: boolean;
  /** Para un salto que además hace algo antes de navegar (guardar una selección, cerrar un panel). */
  onAntes?: () => void;
  className?: string;
};

export function rotuloAbrirEnModulo(modulo: ProsecnurModuleSlug, vista?: string): string {
  const titulo = PROSECNUR_MODULES.find((m) => m.slug === modulo)?.title ?? modulo;
  return vista ? `Abrir ${vista} en ${titulo}` : `Abrir ${titulo}`;
}

export function AbrirEnModulo({
  modulo, ruta, vista, variant = "secondary", size = "sm", disabled, onAntes, className,
}: AbrirEnModuloProps) {
  const navigate = useNavigate();
  const meta = PROSECNUR_MODULES.find((m) => m.slug === modulo);
  const Icono = meta?.icon;
  const destino = ruta ?? meta?.to ?? "/";
  return (
    <PulsoButton
      variant={variant}
      size={size}
      nav
      disabled={disabled}
      className={["pulso-abrir-en-modulo", className].filter(Boolean).join(" ")}
      data-modulo-destino={modulo}
      style={{ "--pulso-abrir-tono": meta?.tone.accent } as CSSProperties}
      onClick={() => {
        onAntes?.();
        navigate(destino);
      }}
    >
      {Icono ? <Icono size={size === "sm" ? 14 : 15} className="pulso-abrir-en-modulo-icono" aria-hidden /> : null}
      {rotuloAbrirEnModulo(modulo, vista)}
    </PulsoButton>
  );
}
