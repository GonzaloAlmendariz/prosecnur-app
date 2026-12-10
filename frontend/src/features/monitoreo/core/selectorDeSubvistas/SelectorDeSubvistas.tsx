import { GlidingTabList } from "../../../../components/GlidingTabList";

/**
 * Selector de las vistas que una pestaña absorbe mientras no tiene contenido
 * propio. Cada opción tiene dirección (`panel`): el selector escribe la misma
 * URL que un enlace, no es una navegación aparte.
 *
 * Es el segmentado del kit (`pulso-segmentado`), el mismo que el conmutador de
 * subvistas de Territorial y los selectores dentro de las tarjetas: antes este
 * tenía su propio relieve y los cuatro modos mostraban dos selectores distintos
 * en la misma cabecera.
 */
export function SelectorDeSubvistas<T>({
  opciones,
  esActiva,
  onElegir,
}: {
  opciones: ReadonlyArray<{ clave: string; etiqueta: string; valor: T }>;
  esActiva: (valor: T) => boolean;
  onElegir: (valor: T) => void;
}) {
  if (opciones.length < 2) return null;
  const activa = opciones.find((opcion) => esActiva(opcion.valor));
  return (
    <GlidingTabList
      activeKey={activa?.clave ?? null}
      mode="tabs"
      className="pulso-segmentado is-compacto mon-subvistas"
      role="radiogroup"
      aria-label="Vista de la pestaña"
      onRovingKeyChange={(clave) => {
        const opcion = opciones.find((item) => item.clave === clave);
        if (opcion && !esActiva(opcion.valor)) onElegir(opcion.valor);
      }}
    >
      {opciones.map((opcion) => {
        const elegida = esActiva(opcion.valor);
        return (
          <button
            key={opcion.clave}
            type="button"
            role="radio"
            aria-checked={elegida}
            data-gliding-key={opcion.clave}
            data-subvista={opcion.clave}
            onClick={() => {
              if (!elegida) onElegir(opcion.valor);
            }}
          >
            {opcion.etiqueta}
          </button>
        );
      })}
    </GlidingTabList>
  );
}
