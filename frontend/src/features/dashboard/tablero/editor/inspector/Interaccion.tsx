/**
 * Grupo Interacción del inspector de un bloque (plan, etapa E5; prototipo
 * `22-v15-maq-lienzo-inspector-interaccion` y `22-v18-maq-hab-interaccion-declarar`).
 *
 * - Lector: qué puede hacer el lector con el bloque.
 * - Detalle del puntero: qué muestra el detalle de una barra o un segmento
 *   (`aspecto.detalle`, `lector/publicado/DetallePuntero.tsx`), con una vista previa hecha
 *   con una opción real del bloque.
 */

import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { Eye, MessageSquare } from "../../../../../vendor/lucide-react";
import { ayudaDelValor, CAMPOS_DEL_DETALLE, CON_DETALLE, conDetalle, contenidoDelDetalle, DetallePuntero, leerDetalle } from "../../lector/publicado/DetallePuntero";
import { conPermiso, leerPermisos, PERMISOS_DEL_LECTOR } from "../../lector/publicado/permisosDelLector";
import type { CargaDeBloque } from "../../modelo/contratoVista";
import type { Bloque, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { parcharBloque } from "./accionesInspector";
import { SeccionDelInspector } from "./SeccionDelInspector";

export type InteraccionProps = {
  bloque: Bloque;
  tablero: Tablero;
  fuente: ReadonlyMap<string, VariableDeFuente>;
  carga: CargaDeBloque;
};

function DetalleDelPuntero({ bloque, tablero, carga }: InteraccionProps) {
  if (!CON_DETALLE.has(bloque.tipo)) return null;
  const campos = leerDetalle(bloque.aspecto);
  const r = carga.estado === "listo" ? carga.resultado : null;
  const celda = r?.celdas.find((c) => c.estado === "publicable" && c.valor !== null) ?? null;
  const elegidos = CAMPOS_DEL_DETALLE.filter(([k]) => campos[k]).map(([, n]) => n);
  return (
    <SeccionDelInspector icono={MessageSquare} titulo="Detalle del puntero" resumen={elegidos.join(", ")} abierta={false}>
      {r && celda ? (
        <div className="tablero-insp-detalle-muestra">
          <span className="tablero-insp-detalle-rot">Vista previa</span>
          <DetallePuntero
            enLinea
            contenido={contenidoDelDetalle(celda, campos, { resultado: r, conFiltro: r.corte.length > 0, minimo: tablero.minimo_casos, mostrarCasos: tablero.mostrar_casos })}
          />
        </div>
      ) : null}
      {CAMPOS_DEL_DETALLE.map(([k, nombre, ayuda]) => (
        <PulsoSwitch
          key={k}
          size="sm"
          label={nombre}
          description={k === "valor" ? ayudaDelValor(tablero.mostrar_casos) : ayuda}
          checked={campos[k]}
          onCheckedChange={(on) => parcharBloque(bloque.id, { aspecto: conDetalle(bloque.aspecto, k, on) })}
        />
      ))}
    </SeccionDelInspector>
  );
}

/**
 * Qué puede hacer el lector con el bloque: sus permisos (`permisosDelLector.ts`). Si responde a los filtros y si
 * compara con el total se decide en la pestaña Filtros.
 */
function Lector({ bloque }: InteraccionProps) {
  const permisos = leerPermisos(bloque.interaccion);
  const apagados = PERMISOS_DEL_LECTOR.filter(([k]) => !permisos[k]).length;
  return (
    <SeccionDelInspector icono={Eye} titulo="Lector" resumen={apagados ? `${apagados} ${apagados === 1 ? "opción apagada" : "opciones apagadas"}` : "Todo activo"}>
      {PERMISOS_DEL_LECTOR.map(([k, nombre, ayuda]) => (
        <PulsoSwitch
          key={k}
          size="sm"
          label={nombre}
          description={k === "pantalla" ? undefined : ayuda}
          checked={permisos[k]}
          onCheckedChange={(on) => parcharBloque(bloque.id, { interaccion: conPermiso(bloque.interaccion, k, on) })}
        />
      ))}
    </SeccionDelInspector>
  );
}

export function Interaccion(props: InteraccionProps) {
  if (!props.bloque.consulta) return <Lector {...props} />;
  return (
    <>
      <Lector {...props} />
      <DetalleDelPuntero {...props} />
    </>
  );
}
