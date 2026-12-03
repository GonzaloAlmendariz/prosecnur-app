import type { ReactNode } from "react";

/**
 * Un grupo rotulado dentro de la lista lateral de una pestaña (fuentes por público, cuotas por tipo,
 * cortes por público). Antes cada vista repetía la sección con su `h3` de antetítulo; la guarda
 * `cajasPropias.contract.test.ts` cuenta esos títulos sueltos y aquí queda uno solo.
 */
export function GrupoDeLista({
  rotulo,
  rotuloClassName,
  className,
  ariaLabel,
  children,
}: {
  rotulo: ReactNode;
  rotuloClassName?: string;
  className?: string;
  ariaLabel?: string;
  children: ReactNode;
}) {
  return (
    <section className={["acr-pr-grupo", className].filter(Boolean).join(" ")} aria-label={ariaLabel}>
      <h3 className={["acr-av-antetitulo", rotuloClassName].filter(Boolean).join(" ")}>{rotulo}</h3>
      {children}
    </section>
  );
}
