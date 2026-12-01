// Confirmación al salir del constructor con cambios sin guardar ("Cancelar" o
// la flecha de volver). Es una pregunta de un paso sobre lo que se está
// editando: un diálogo controlado, sin dirección propia, porque no tiene
// sentido enlazarlo ni abrirlo desde fuera del constructor.

import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import { AlertTriangle } from "../../../vendor/lucide-react";

export function ConfirmarDescarte({ abierto, nuevo, nombre, onSeguir, onDescartar }: {
  abierto: boolean;
  nuevo: boolean;
  nombre: string;
  onSeguir: () => void;
  onDescartar: () => void;
}) {
  return (
    <Dialog
      open={abierto}
      onOpenChange={(siguiente) => {
        if (!siguiente) onSeguir();
      }}
      size="sm"
      tono="aviso"
      icon={<AlertTriangle size={16} aria-hidden="true" />}
      title="Cambios sin guardar"
      closeLabel="Cerrar la confirmación"
      footer={(
        <>
          <PulsoButton variant="secondary" onClick={onSeguir}>Seguir editando</PulsoButton>
          <PulsoButton variant="danger" onClick={onDescartar}>Descartar cambios</PulsoButton>
        </>
      )}
    >
      <p className="ind-confirmacion">
        {nuevo
          ? `"${nombre || "El indicador nuevo"}" no se guardó: al salir no queda en el catálogo.`
          : `Los cambios de "${nombre}" se descartan y el indicador queda como estaba.`}
      </p>
    </Dialog>
  );
}
