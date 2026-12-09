// Vacío de sección de Procesamiento: una sola forma para "falta un paso anterior" en Validación,
// Codificación, Analítica y Gráficos (auditoría estética 09-12, R17). Es el vacío del kit centrado en el
// panel, con la causa y el botón al paso que falta; antes cada sección dibujaba el suyo (tarjeta con tres
// pasos, título suelto, vacío chico arriba). La causa se dice una sola vez: la sección no suma una banda
// de aviso encima que repita lo mismo (R19).

import { PulsoButtonEnlace } from "../../components/PulsoButton";
import { EmptyState } from "../../components/States";
import { BarChart2, Database } from "../../vendor/lucide-react";
import "./processingPrereqGate.css";

type Props = {
  /** La causa, en sustantivo: "Faltan el formulario y las respuestas". */
  titulo: string;
  /** Qué se habilita cuando se resuelve, en una frase. */
  detalle: string;
  /** El paso que falta. */
  destino: "carga" | "analitica";
};

const DESTINO = {
  carga: { to: "/carga", rotulo: "Ir a Carga", Icon: Database },
  analitica: { to: "/analitica", rotulo: "Ir a Analítica", Icon: BarChart2 },
} as const;

export function ProcessingPrereqGate({ titulo, detalle, destino }: Props) {
  const { to, rotulo, Icon } = DESTINO[destino];
  return (
    <div className="pulso-processing-vacio" data-vacio-de-seccion={destino}>
      <EmptyState
        icon={<Icon size={18} aria-hidden="true" />}
        title={titulo}
        hint={detalle}
        cta={<PulsoButtonEnlace variant="primary" size="md" nav href={to}>{rotulo}</PulsoButtonEnlace>}
      />
    </div>
  );
}

/** El vacío de una sección cuando todavía no hay formulario y respuestas. */
export function VacioSinInsumos({ seccion }: { seccion: string }) {
  return (
    <ProcessingPrereqGate
      titulo="Faltan el formulario y las respuestas"
      detalle={`${seccion} se habilita cuando Carga tiene el formulario y las respuestas del estudio.`}
      destino="carga"
    />
  );
}
