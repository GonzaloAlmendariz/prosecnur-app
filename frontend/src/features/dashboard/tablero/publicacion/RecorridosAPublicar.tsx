/**
 * Publicación > Paquete, sección Recorridos (ítem 14 del checklist de 2026-11-26): qué recorridos viajan con el
 * tablero publicado. Un interruptor general, "Incluir recorridos", y uno por recorrido. Un recorrido que no viaja
 * sigue en Recorridos para presentarlo en la app. Sin recorridos la sección no se dibuja: "También viaja" ya lo dice.
 */

import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { Presentation } from "../../../../vendor/lucide-react";
import { editarDocumento } from "../datos/editarDocumento";
import { SeccionDeHoja } from "../editor/controles/Hoja";
import { nombreDelRecorrido, textoDeEscenas } from "../envoltura/recorridos";
import { incluyeRecorridos, publicarRecorrido, publicarTodosLosRecorridos } from "../modelo/publicarRecorridos";
import type { Tablero } from "../modelo/tipos";

export function RecorridosAPublicar({ tablero }: { tablero: Pick<Tablero, "recorridos"> }) {
  const { recorridos } = tablero;
  if (!recorridos.length) return null;
  const publicados = recorridos.filter((r) => r.publicar).length;
  return (
    <SeccionDeHoja titulo="Recorridos" icono={Presentation} cuenta={`${publicados} de ${recorridos.length}`} grupo="tablero/publicacion/recorridos" className="tablero-publicacion-recorridos-publicar">
      {/* El mismo interruptor que el de cada recorrido (y que los de Datos): un tamaño por módulo. */}
      <PulsoSwitch
        size="sm"
        label="Incluir recorridos"
        checked={incluyeRecorridos(tablero)}
        onCheckedChange={(si) => editarDocumento((d) => publicarTodosLosRecorridos(d, si))}
      />
      <ul className="tablero-hoja-lista tablero-publicacion-recorridos-lista" aria-label="Recorridos que se publican con el tablero" data-qa-geometry-group="tablero/publicacion/recorridos-lista" data-qa-geometry-contract="intrinsic">
        {recorridos.map((r) => {
          const nombre = nombreDelRecorrido(r);
          return (
            <li key={r.id} className="tablero-hoja-renglon">
              <PulsoSwitch
                size="sm"
                label={nombre}
                ariaLabel={`Publicar con el tablero: ${nombre}`}
                checked={r.publicar}
                onCheckedChange={(si) => editarDocumento((d) => publicarRecorrido(d, r.id, si))}
              />
              <span className="tablero-publicacion-recorrido-cuenta">{textoDeEscenas(r.pasos.length)}</span>
            </li>
          );
        })}
      </ul>
    </SeccionDeHoja>
  );
}
