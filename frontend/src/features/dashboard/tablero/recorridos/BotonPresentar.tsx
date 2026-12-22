/**
 * "Presentar" en la barra del módulo cuando la sección es Diseño (auditoría del editor, K1: "Presentar también en
 * Diseño, desde la escena del bloque seleccionado"). Con un bloque elegido que está en una escena, la presentación
 * empieza en esa escena; si no, en el recorrido abierto por última vez, desde la escena que se vio (como en
 * Recorridos). La presentación es la de Recorridos (`?panel=presentar`); al terminarla, o con "Atrás", se vuelve a la
 * dirección de Diseño de la que salió (`vueltaDeLaPresentacion.ts`). Sin escenas, apagado.
 *
 * En la lectura de Recorridos, "Presentar" es la tercera posición del control "Armar, Leer, Presentar" (`ModoDeRecorridos`), en el
 * mismo extremo de la barra.
 */

import { useLocation, useNavigate } from "react-router-dom";

import { PulsoButton } from "../../../../components/PulsoButton";
import { Play } from "../../../../vendor/lucide-react";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { useTableroStore } from "../estado/useTableroStore";
import { direccionParaPresentar, dondePresentar } from "./presentarDesdeDiseno";
import { recordarVuelta } from "./vueltaDeLaPresentacion";

export function BotonPresentar({ bloques }: { bloques: readonly string[] }) {
  const documento = useTableroStore((s) => s.documento);
  const ultimo = useRecorridosStore((s) => s.ultimoRecorrido);
  const ultimaEscena = useRecorridosStore((s) => s.ultimaLamina);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const donde = documento ? dondePresentar(documento, bloques, ultimo, ultimaEscena) : null;
  const recorrido = donde ? documento?.recorridos.find((r) => r.id === donde.recorrido) : undefined;
  const numero = donde && recorrido ? recorrido.pasos.findIndex((p) => p.id === donde.escena) + 1 : 0;
  const ayuda = !donde || !recorrido
    ? "Todavía no hay escenas que presentar"
    : donde.porBloque || numero > 1
      ? `Presentar ${recorrido.nombre} desde la escena ${numero}`
      : `Presentar ${recorrido.nombre}`;
  return (
    <PulsoButton
      variant="secondary"
      size="sm"
      className="tablero-barra-herramienta tablero-barra-presentar"
      aria-label="Presentar"
      disabled={!donde}
      ayuda={ayuda}
      onClick={() => {
        if (!donde) return;
        recordarVuelta(`${pathname}${search}`);
        navigate(direccionParaPresentar(donde));
      }}
    >
      <Play size={15} aria-hidden="true" />
      <span className="tablero-barra-rotulo">Presentar</span>
    </PulsoButton>
  );
}
