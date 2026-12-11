import { Plus, Trash2 } from "../../../../../vendor/lucide-react";
import { CampoFecha } from "../../../../../components/CampoFecha";
import { ChipSeleccion } from "../../../../../components/ChipSeleccion";
import type { MonitoreoFieldExtension } from "../../../../../api/monitoreo";
import { fechaCorta } from "../avance/graficosDeAvance";

/** El día siguiente a una fecha ISO; vacío si no hay fecha. */
function diaSiguiente(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const fecha = new Date(`${iso}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + 1);
  return fecha.toISOString().slice(0, 10);
}

/**
 * Modelo › Ventana de campo › Plan de campo: los públicos que siguen en campo
 * después del fin del plan (cierre previsto) y hasta cuándo. El cierre previsto
 * no cambia; el reporte de avance lo marca y declara la extensión.
 */
export function ExtensionDelCampo({
  extensiones,
  publicos,
  finDelPlan,
  disabled,
  onChange,
}: {
  extensiones: readonly MonitoreoFieldExtension[];
  publicos: readonly string[];
  finDelPlan: string;
  disabled?: boolean;
  onChange: (siguiente: MonitoreoFieldExtension[]) => void;
}) {
  const minimo = diaSiguiente(finDelPlan);
  const cambiar = (indice: number, parche: Partial<MonitoreoFieldExtension>) =>
    onChange(extensiones.map((extension, i) => (i === indice ? { ...extension, ...parche } : extension)));
  const alternar = (indice: number, publico: string, activo: boolean) => {
    const actuales = extensiones[indice]?.actors ?? [];
    cambiar(indice, { actors: activo ? [...actuales, publico] : actuales.filter((actor) => actor !== publico) });
  };
  // Un público guardado que ya no está entre los del reporte se sigue viendo, para poder quitarlo.
  const opciones = (extension: MonitoreoFieldExtension) => [
    ...publicos,
    ...extension.actors.filter((actor) => !publicos.includes(actor)),
  ];

  return (
    <div className="acr-plan-extension" role="group" aria-label="Extensión del campo">
      <div className="acr-plan-extension-cabecera">
        <h4>Extensión del campo</h4>
        <button
          type="button"
          className="acr-av-boton"
          disabled={disabled || !finDelPlan}
          title={finDelPlan ? undefined : "Primero se declara el fin del campo"}
          onClick={() => onChange([...extensiones, { actors: [], end_date: minimo }])}
        >
          <Plus size={13} aria-hidden="true" />
          Agregar extensión
        </button>
      </div>
      {extensiones.length === 0 ? (
        <p className="acr-plan-extension-vacio">
          {finDelPlan ? `Todos los públicos cierran el ${fechaCorta(finDelPlan)}.` : "Sin fin del campo declarado."}
        </p>
      ) : (
        <ul className="acr-plan-extension-lista">
          {extensiones.map((extension, indice) => (
            <li key={indice} className="acr-plan-extension-fila">
              <label className="acr-plan-extension-fecha">
                <span>Nuevo cierre</span>
                <CampoFecha
                  min={minimo || undefined}
                  value={extension.end_date}
                  disabled={disabled}
                  onChange={(valor) => cambiar(indice, { end_date: valor })}
                />
              </label>
              <div className="acr-plan-extension-publicos" role="group" aria-label="Públicos que siguen en campo">
                <span>Públicos que siguen</span>
                <div className="acr-plan-extension-chips">
                  {opciones(extension).map((publico) => (
                    <ChipSeleccion
                      key={publico}
                      etiqueta={publico}
                      activo={extension.actors.includes(publico)}
                      disabled={disabled}
                      onAlternar={(activo) => alternar(indice, publico, activo)}
                    />
                  ))}
                </div>
              </div>
              <button
                type="button"
                className="acr-av-boton acr-plan-extension-quitar"
                disabled={disabled}
                aria-label="Quitar extensión"
                onClick={() => onChange(extensiones.filter((_, i) => i !== indice))}
              >
                <Trash2 size={13} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
