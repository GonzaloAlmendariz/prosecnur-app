// Los avisos del enlace de "Otros": en Preguntas, junto a la opción, con "Confirmar"; en Aplicar, uno por
// pregunta, porque lo ya aplicado con el enlace anterior hay que volver a aplicarlo.

import type { PlanPregunta } from "../../api/dashboard";
import { leerAvisoOtro, type AvisoOtro } from "../../api/codificacionAvisoOtro";
import { Alert } from "../../components/Alert";
import { PulsoButton } from "../../components/PulsoButton";
import { cleanCodificacionLabel } from "./codificacionLabels";

const rotulo = (r: string) => cleanCodificacionLabel(r) || r;

export function textoDelAvisoOtro(aviso: AvisoOtro): { titulo: string; detalle: string } {
  if (aviso.tipo === "corregido") {
    return {
      titulo: 'Opción "Otros" corregida',
      detalle: `El texto estaba unido a "${rotulo(aviso.antes)}" y ahora lo está a "${rotulo(aviso.ahora)}". Si ya aplicaste la codificación, vuelve a aplicarla.`,
    };
  }
  return {
    titulo: 'Opción "Otros" por revisar',
    detalle: `El texto está unido a "${rotulo(aviso.antes)}". Al aplicar, esa opción se desmarca en las respuestas cuyo texto recibe un código.`,
  };
}

export function AvisoOpcionOtros({ aviso, ocupada, onConfirmar }: {
  aviso: AvisoOtro;
  ocupada: boolean;
  onConfirmar: () => void;
}) {
  const { titulo, detalle } = textoDelAvisoOtro(aviso);
  return (
    <Alert
      kind="warn"
      icon={false}
      acciones={(
        <PulsoButton variant="secondary" size="sm" disabled={ocupada} onClick={onConfirmar}>
          Confirmar opción
        </PulsoButton>
      )}
    >
      <strong>{titulo}</strong>
      <span className="pulso-preg-insp-aviso-detalle">{detalle}</span>
    </Alert>
  );
}

export function AvisosOpcionOtrosEnAplicar({ preguntas }: { preguntas: readonly PlanPregunta[] }) {
  const avisos = preguntas.flatMap((p) => {
    const aviso = leerAvisoOtro(p.aviso_otro);
    return aviso ? [{ parent: p.parent, ...textoDelAvisoOtro(aviso) }] : [];
  });
  if (avisos.length === 0) return null;
  return (
    <div className="pulso-aplicar-aviso">
      {avisos.map((a) => (
        <Alert key={a.parent} kind="warn">
          <strong>{a.parent}: {a.titulo.charAt(0).toLowerCase() + a.titulo.slice(1)}.</strong> {a.detalle}
        </Alert>
      ))}
    </div>
  );
}
