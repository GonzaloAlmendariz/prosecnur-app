import { Sideover } from "../../../components/Sideover";
import { InspectorUnidad, type InspectorUnidadProps } from "./InspectorUnidad";
import { encabezadoDeUnidad } from "./modeloUnidades";

/**
 * El detalle de la unidad elegida. Con ancho, el inspector ocupa su columna de la mesa. Con ventana angosta
 * (bajo 1100 px) la mesa deja solo la lista, que es la única que se desplaza, y el detalle se abre en el
 * lateral del kit al elegir una fila con el puntero o con Intro; moverse con las flechas no lo abre.
 */
export function DetalleUnidad({ angosta, abierto, onCerrar, ...inspector }: InspectorUnidadProps & {
  angosta: boolean;
  abierto: boolean;
  onCerrar: () => void;
}) {
  if (!angosta) return <InspectorUnidad {...inspector} />;
  const { unidad } = inspector;
  if (!unidad) return null;
  const encabezado = encabezadoDeUnidad(unidad);
  return (
    <Sideover
      open={abierto}
      onOpenChange={(siguiente) => {
        if (!siguiente) onCerrar();
      }}
      title={encabezado.titulo}
      subtitle={encabezado.clase}
      closeLabel="Cerrar el detalle de la pregunta"
      className="pulso-preg-lateral"
      flush
    >
      <InspectorUnidad {...inspector} enLateral />
    </Sideover>
  );
}
