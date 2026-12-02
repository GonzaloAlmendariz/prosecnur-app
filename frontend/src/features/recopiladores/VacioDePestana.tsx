// La pestaña del prototipo aprobado (ADR 0155 §1) que todavía no tiene vista propia en la app:
// su título, la causa y adónde ir para hacer hoy lo mismo. No inventa contenido (C5): la vista
// llega en la etapa del tipo de campaña.
//
// Contrato de Superficie: C1 lo declara el panel de la pestaña que lo contiene
// (`material-campo/<modo>/<sección>/<pestaña>`); C3, el vacío vive en su caja con borde
// (`EstadoVacio`, alto intrínseco) y es el dueño de su capacidad; el scroll es del panel (C4).

import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { EstadoVacio } from "../../components/EstadoVacio";
import { PulsoButton } from "../../components/PulsoButton";

export type DestinoDelVacioDePestana = { label: string; href: string };

type Props = {
  icono: ReactNode;
  titulo: string;
  /** La causa, en una línea: por qué no hay vista y dónde está hoy lo mismo. */
  causa: string;
  destinos?: readonly DestinoDelVacioDePestana[];
};

export function VacioDePestana({ icono, titulo, causa, destinos = [] }: Props) {
  const navigate = useNavigate();
  return (
    <div className="rec-vacio-sin-plan" data-qa-geometry-capacity="owned">
      <EstadoVacio
        tamano="normal"
        icono={icono}
        titulo={titulo}
        descripcion={causa}
        accion={destinos.length ? (
          <span className="rec-vacio-destinos">
            {destinos.map((d) => (
              <PulsoButton key={d.href} variant="secondary" size="accion" nav onClick={() => navigate(d.href)}>
                {d.label}
              </PulsoButton>
            ))}
          </span>
        ) : null}
      />
    </div>
  );
}
