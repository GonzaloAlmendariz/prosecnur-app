// El nombre de la sección sobre el título de cada lámina (Gonzalo, 2026-10-28): opción global del informe, apagada por
// defecto. Contrato con el motor: `estilo_cliente.antetitulo_seccion` (api/R/lamina_antetitulo_seccion.R); apagada no se
// guarda.

import type { EstiloCliente } from "../../../api/graficosEstilo";
import { Switch } from "../../../components/Switch";

export function leerAntetituloSeccion(e: EstiloCliente): boolean {
  const v = Array.isArray(e.antetitulo_seccion) ? e.antetitulo_seccion[0] : e.antetitulo_seccion;
  return v === true;
}

export function conAntetituloSeccion(e: EstiloCliente, activo: boolean): EstiloCliente {
  const out: EstiloCliente = { ...e };
  if (activo) out.antetitulo_seccion = true; else delete out.antetitulo_seccion;
  return out;
}

/** Gonzalo, 2026-12-22 (Formato con menos información): la opción va en una fila dentro de "Títulos de las láminas", en
 *  Portada, títulos, sección y pie, y no como sección propia bajo la letra. */
export function AjusteAntetitulo({ estilo, onCambiar }: { estilo: EstiloCliente; onCambiar: (f: (e: EstiloCliente) => EstiloCliente) => void }) {
  const activo = leerAntetituloSeccion(estilo);
  return (
    <div className="pulso-f6-fi-fila">
      <label htmlFor="f6-estilo-antetitulo-seccion" className="pulso-f6-fi-fila-rotulo">Nombre de la sección encima</label>
      <Switch id="f6-estilo-antetitulo-seccion" checked={activo} ariaLabel="Nombre de la sección sobre el título de cada lámina"
        onToggle={() => onCambiar((e) => conAntetituloSeccion(e, !leerAntetituloSeccion(e)))} />
    </div>
  );
}
