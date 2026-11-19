// Confirmación antes de eliminar láminas desde la Vista general (F6.3). Diálogo de alerta modal (Radix): el foco entra en
// «Cancelar» (la opción segura), Escape y el velo cancelan, y al cerrar el foco vuelve a la tarjeta de origen. No es un
// panel direccionable: confirma una selección efímera que un enlace no puede reproducir.
// Al cerrar, velo y tarjeta salen con un fundido (`data-state="closed"` en vistaGeneral.css) y Radix los retira al terminar
// su animación. Mientras salen, la tarjeta muestra lo último que decía y queda inerte: un segundo clic cae en el velo, que
// sigue recibiendo el puntero, y no en el informe de debajo.

import { nombreDeAtajo } from "../../../lib/teclado";
import * as Dialog from "@radix-ui/react-dialog";
import { useRef } from "react";
import { Trash2 } from "../../../vendor/lucide-react";
import { PulsoButton } from "../../../components/PulsoButton";
import { ATRIBUTOS_INERTES } from "../../../components/salidaDeModal";

type Props = {
  titulos: string[] | null;
  onConfirmar: () => void;
  onCancelar: () => void;
  /** Adónde vuelve el foco al cerrar. */
  retorno: () => HTMLElement | null;
};

const MAX_LISTADAS = 5;

const SIN_ATRIBUTOS: Record<string, string> = {};

export function ConfirmarEliminar({ titulos, onConfirmar, onCancelar, retorno }: Props) {
  const cancelarRef = useRef<HTMLButtonElement>(null);
  const abierto = !!titulos && titulos.length > 0;
  const ultimos = useRef(titulos);
  if (abierto) ultimos.current = titulos;
  const lista = abierto ? titulos : ultimos.current;
  const n = lista?.length ?? 0;
  return (
    <Dialog.Root open={abierto} onOpenChange={(siguiente) => { if (!siguiente) onCancelar(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="pulso-f6-vg-confirmar-velo" />
        <Dialog.Content
          role="alertdialog"
          className="pulso-f6-vg-confirmar"
          data-qa-surface="graficos/f6-vg-confirmar"
          {...(abierto ? SIN_ATRIBUTOS : ATRIBUTOS_INERTES)}
          onOpenAutoFocus={(e) => { e.preventDefault(); cancelarRef.current?.focus({ preventScroll: true }); }}
          onCloseAutoFocus={(e) => { e.preventDefault(); retorno()?.focus({ preventScroll: true }); }}
        >
          <Dialog.Title className="pulso-f6-vg-confirmar-titulo">
            {n === 1 ? "¿Eliminar esta lámina?" : `¿Eliminar ${n} láminas?`}
          </Dialog.Title>
          <Dialog.Description className="pulso-f6-vg-confirmar-texto">
            Se quitan del informe. Puedes deshacerlo justo después con Deshacer o con {nombreDeAtajo("Z")}.
          </Dialog.Description>
          <ul className="pulso-f6-vg-confirmar-lista">
            {(lista ?? []).slice(0, MAX_LISTADAS).map((t, i) => <li key={`${i}-${t}`}>{t}</li>)}
            {n > MAX_LISTADAS && <li className="is-resto">y {n - MAX_LISTADAS} más</li>}
          </ul>
          <div className="pulso-f6-vg-confirmar-acciones">
            <Dialog.Close asChild>
              <PulsoButton ref={cancelarRef} variant="secondary" size="lg">Cancelar</PulsoButton>
            </Dialog.Close>
            {/* D13: el paso final de una acción destructiva es el rojo relleno (`confirm`). R11-7: al pie de un diálogo,
                los botones van en lg (36), como pide el contrato A. */}
            <PulsoButton variant="danger" size="lg" confirm onClick={onConfirmar}>
              <Trash2 size={14} aria-hidden="true" />
              {n === 1 ? "Eliminar" : `Eliminar ${n}`}
            </PulsoButton>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
