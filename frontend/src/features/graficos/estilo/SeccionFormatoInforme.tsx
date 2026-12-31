// Formato del informe en Identidad (fase 3 del frente de formato, 2026-12-06): línea del pie, separador de sección y
// portada del PowerPoint. Cada control parte en "Del formato" (no se guarda nada y manda el formato elegido); lo que se
// cambia se guarda en `estilo_cliente.formato_informe` y viaja con "Guardar como formato". Modelo: modeloFormatoInforme.ts.

import type { EstiloCliente } from "../../../api/graficosEstilo";
import { Switch } from "../../../components/Switch";
import { PulsoButton } from "../../../components/PulsoButton";
import { RotateCcw } from "../../../vendor/lucide-react";
import { RadioSegmentado, type OpcionSegmentada } from "../subpestanas/RadioSegmentado";
import { MarcaModificado } from "./SelloProcedencia";
import { AjusteAntetitulo } from "./SeccionAntetitulo";
import {
  COLORES_FORMATO, conFormatoInforme, formatoInformeModificado, leerFormatoInforme, OPCIONES_FORMATO, sinFormatoInforme,
  type ClaveFormatoInforme,
} from "./modeloFormatoInforme";
import { ColorDelInforme, type MuestraDeColor } from "./ColorDelInforme";
import { ColorTituloLamina } from "./ColorTituloLamina";
import { CombinacionesInforme } from "./CombinacionesInforme";
import "./formatoInforme.css";

type Cambiar = (f: (e: EstiloCliente) => EstiloCliente) => void;

export const DEL_FORMATO = "formato";

export function Opciones({ id, rotulo, clave, opciones, estilo, onCambiar }: {
  id: string; rotulo: string; clave: ClaveFormatoInforme; opciones: readonly { clave: string; rotulo: string }[];
  estilo: EstiloCliente; onCambiar: Cambiar;
}) {
  const valor = leerFormatoInforme(estilo)[clave] ?? DEL_FORMATO;
  const todas: OpcionSegmentada<string>[] = [{ clave: DEL_FORMATO, rotulo: "Del formato" }, ...opciones];
  return (
    // 2026-12-22 (Gonzalo: "le falta mucho pulido"): fila de formulario, el nombre a la izquierda y el control a la derecha,
    // igual que los colores; antes el control iba apilado debajo del nombre.
    <div className="pulso-f6-fi-fila">
      <span id={id} className="pulso-f6-fi-fila-rotulo">{rotulo}</span>
      <RadioSegmentado etiqueta={rotulo} valor={valor} opciones={todas}
        onCambiar={(k) => onCambiar((e) => conFormatoInforme(e, clave, k === DEL_FORMATO ? undefined : k))} />
    </div>
  );
}

export function Color({ clave, estilo, onCambiar, muestras }: {
  clave: ClaveFormatoInforme; estilo: EstiloCliente; onCambiar: Cambiar; muestras?: readonly MuestraDeColor[];
}) {
  const def = COLORES_FORMATO.find((c) => c.clave === clave);
  if (!def) return null;
  const leidos = leerFormatoInforme(estilo);
  const elegido = leidos[clave];
  // El filete sin color propio sigue al antetítulo, como en el motor.
  const heredado = clave === "portada_filete" ? leidos.portada_acento : undefined;
  return (
    <ColorDelInforme rotulo={def.rotulo} valor={elegido ?? heredado ?? def.defecto} propio={!!elegido} muestras={muestras}
      onElegir={(hex) => onCambiar((e) => conFormatoInforme(e, clave, hex))}
      onDelFormato={() => onCambiar((e) => conFormatoInforme(e, clave, undefined))} />
  );
}

export function SeccionFormatoInforme({ estilo, onCambiar }: { estilo: EstiloCliente; onCambiar: Cambiar }) {
  const modificado = formatoInformeModificado(estilo);
  return (
    <section className="pulso-f6-estilo-seccion" aria-labelledby="f6-estilo-formato-informe-titulo" data-qa-geometry-member>
      <header className="pulso-f6-estilo-seccion-cabecera">
        <h3 id="f6-estilo-formato-informe-titulo">Portada, títulos, sección y pie</h3>
        <MarcaModificado visible={modificado} />
        {modificado ? (
          <PulsoButton variant="ghost" size="sm" onClick={() => onCambiar(sinFormatoInforme)} aria-label="Volver a la portada, la sección y el pie del formato">
            <RotateCcw size={14} aria-hidden="true" />
            Restablecer
          </PulsoButton>
        ) : null}
      </header>
      <p className="pulso-f6-estilo-ayuda">Solo en el PowerPoint. Una plantilla de cliente trae su propia portada y banda de sección.</p>

      <CombinacionesInforme estilo={estilo} onCambiar={onCambiar} />
      {/* 2026-12-22: dos columnas parejas de filas. A la izquierda títulos, pie y separador (seis filas); a la derecha la
          portada (seis filas). */}
      <div className="pulso-f6-fi-grupos" data-qa-geometry-group="graficos/f6-formato-informe" data-qa-geometry-contract="intrinsic">
        <div className="pulso-f6-fi-columna">
          <div className="pulso-f6-fi-grupo" role="group" aria-labelledby="f6-fi-titulos">
            <h4 id="f6-fi-titulos" className="pulso-f6-fi-grupo-titulo">Títulos de las láminas</h4>
            <ColorTituloLamina />
            <AjusteAntetitulo estilo={estilo} onCambiar={onCambiar} />
            <p className="pulso-f6-fi-nota">La portada y los separadores sin color propio también toman el color del título.</p>
          </div>
          <div className="pulso-f6-fi-grupo" role="group" aria-labelledby="f6-fi-pie">
            <h4 id="f6-fi-pie" className="pulso-f6-fi-grupo-titulo">Pie de las láminas</h4>
            <Opciones id="f6-fi-pie-linea" rotulo="Línea sobre la base" clave="pie_linea"
              opciones={[{ clave: "si", rotulo: "Con línea" }, { clave: "no", rotulo: "Sin línea" }]} estilo={estilo} onCambiar={onCambiar} />
            <Color clave="pie_linea_color" estilo={estilo} onCambiar={onCambiar} />
            {/* Gonzalo, 2026-12-29: opcional y apagado (lamina_pie_capitulo.R). */}
            <div className="pulso-f6-fi-fila">
              <label htmlFor="f6-fi-capitulo-pie" className="pulso-f6-fi-fila-rotulo">Capítulo junto al número</label>
              <Switch id="f6-fi-capitulo-pie" checked={leerFormatoInforme(estilo).capitulo_pie === "si"} ariaLabel="Nombre del capítulo junto al número de lámina"
                onToggle={() => onCambiar((e) => conFormatoInforme(e, "capitulo_pie", leerFormatoInforme(e).capitulo_pie === "si" ? undefined : "si"))} />
            </div>
          </div>
          <div className="pulso-f6-fi-grupo" role="group" aria-labelledby="f6-fi-seccion">
            <h4 id="f6-fi-seccion" className="pulso-f6-fi-grupo-titulo">Separador de sección</h4>
            <Opciones id="f6-fi-seccion-estilo" rotulo="Estilo" clave="seccion_estilo" opciones={OPCIONES_FORMATO.seccion_estilo}
              estilo={estilo} onCambiar={onCambiar} />
            <Color clave="seccion_color" estilo={estilo} onCambiar={onCambiar} />
          </div>
        </div>
        <div className="pulso-f6-fi-columna">
          <div className="pulso-f6-fi-grupo" role="group" aria-labelledby="f6-fi-portada">
            <h4 id="f6-fi-portada" className="pulso-f6-fi-grupo-titulo">Portada</h4>
            <Color clave="portada_fondo" estilo={estilo} onCambiar={onCambiar} />
            <Color clave="portada_titulo_color" estilo={estilo} onCambiar={onCambiar} />
            <Opciones id="f6-fi-portada-mayus" rotulo="Título en mayúsculas" clave="portada_mayusculas"
              opciones={[{ clave: "si", rotulo: "Sí" }, { clave: "no", rotulo: "No" }]} estilo={estilo} onCambiar={onCambiar} />
            <Color clave="portada_acento" estilo={estilo} onCambiar={onCambiar} />
            <Color clave="portada_filete" estilo={estilo} onCambiar={onCambiar} />
            <Opciones id="f6-fi-portada-logos" rotulo="Logos" clave="portada_logos" opciones={OPCIONES_FORMATO.portada_logos}
              estilo={estilo} onCambiar={onCambiar} />
          </div>
        </div>
      </div>
    </section>
  );
}
