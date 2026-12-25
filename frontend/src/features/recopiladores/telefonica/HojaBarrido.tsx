// Libro de barrido › hoja Barrido: las opciones de la hoja y su vista previa con el orden real de
// columnas. La vista previa es un dibujo de la hoja (role="img"): lo que dice en texto está en el panel
// "Columnas del barrido". Con los casos de la campaña muestra sus primeras filas; sin ellos, las celdas de la base
// del cliente se pintan como relleno, sin inventar valores.
//
// Contrato de Superficie: opciones `material-campo/telefonica/libro/opciones` (intrinsic); la leyenda,
// `material-campo/telefonica/libro/leyenda` (intrinsic). La hoja es un dibujo dueño de su desplazamiento
// horizontal; sus celdas no son superficies y van exentas del runner (`data-qa-geometry-exento`), como la
// miniatura de una lámina en Gráficos.

import type { CSSProperties } from "react";

import type { ColumnaDelBarrido, ConfigTelefonica, OpcionesDelLibro } from "../../../api/materialTelefonica";
import type { FilaDelLibro } from "../../../api/materialTelefonicaCasos";
import { COD_PULSO } from "../../../api/materialTelefonica";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { ChevronDown, Lock } from "../../../vendor/lucide-react";
import type { GuardarLibro } from "./LibroDeBarrido";
import { filasDeVistaPrevia, gruposPresentes, opcionesDeOrden, ROTULO_DE_GRUPO } from "./modeloLibro";

type Props = { config: ConfigTelefonica; primeras?: readonly FilaDelLibro[]; guardar: GuardarLibro };

type OpcionBooleana = Exclude<keyof OpcionesDelLibro, "ordenar_por">;

// Las opciones del libro en tres grupos rotulados (auditoría M19): antes eran cinco interruptores sueltos en una fila.
const SWITCH = (clave: OpcionBooleana, rotulo: string) => ({ clave, rotulo });

// Ancho del relleno de una celda de la base del cliente: varía por fila y columna para que se lea como datos.
const RELLENOS = [62, 78, 48, 70, 56, 84, 66];

export function HojaBarrido({ config, primeras = [], guardar }: Props) {
  const { opciones } = config;
  const opcion = (cambio: Partial<OpcionesDelLibro>) => guardar({ opciones: { ...opciones, ...cambio } });
  const ordenes = opcionesDeOrden(config.estratos, config.sensibles);
  const visibles = config.columnas.filter((c) => c.incluida);
  const filas = filasDeVistaPrevia(config, primeras);
  const grupos = gruposPresentes(config.columnas);
  const ultima = visibles[visibles.length - 1]?.nombre ?? COD_PULSO;

  return (
    <div className="rec-tel-libro-hoja-cuerpo">
      <div className="rec-tel-libro-opciones" data-qa-geometry-group="material-campo/telefonica/libro/opciones" data-qa-geometry-contract="intrinsic">
        <fieldset className="rec-tel-libro-grupo">
          <legend>Orden y filtro</legend>
          {/* El rótulo del grupo ya nombra el orden; el selector conserva "Ordenar por" como nombre accesible. */}
          <span className="rec-tel-libro-orden">
            <PulsoSelect
              size="sm"
              ariaLabel="Ordenar por"
              value={opciones.ordenar_por}
              options={ordenes}
              onValueChange={(v) => { if (v !== opciones.ordenar_por) opcion({ ordenar_por: v }); }}
            />
          </span>
          {[SWITCH("filtro", "Filtro por Responsable")].map(({ clave, rotulo }) => (
            <PulsoSwitch key={clave} size="sm" label={rotulo} checked={opciones[clave]} onCheckedChange={(v) => opcion({ [clave]: v })} />
          ))}
        </fieldset>
        <fieldset className="rec-tel-libro-grupo">
          <legend>Columnas</legend>
          <PulsoSwitch size="sm" label="Proteger columnas" checked={opciones.proteger} onCheckedChange={(v) => opcion({ proteger: v })} />
          <PulsoSwitch
            size="sm"
            label="Teléfono de la encuesta"
            checked={config.telefono_encuesta}
            onCheckedChange={(v) => guardar({ telefono_encuesta: v })}
          />
        </fieldset>
        <fieldset className="rec-tel-libro-grupo">
          <legend>Desplegables</legend>
          {[SWITCH("desplegable_status", "Status"), SWITCH("desplegable_responsable", "Responsable")].map(({ clave, rotulo }) => (
            <PulsoSwitch key={clave} size="sm" label={rotulo} ariaLabel={`Desplegable en ${rotulo}`} checked={opciones[clave]} onCheckedChange={(v) => opcion({ [clave]: v })} />
          ))}
        </fieldset>
      </div>

      <figure className="rec-tel-libro-figura">
        <div
          className="rec-tel-libro-hoja-vista"
          role="img"
          aria-label={`Vista previa de la hoja Barrido: ${visibles.length.toLocaleString("es-PE")} columnas, de ${COD_PULSO} a ${ultima}`}
          style={{ "--rec-tel-libro-cols": visibles.length } as CSSProperties}
          data-qa-geometry-exento="dibujo de la hoja Barrido"
          tabIndex={0}
        >
          {visibles.map((c) => <Encabezado key={c.nombre} columna={c} opciones={opciones} />)}
          {filas.flatMap((f, i) => visibles.map((c, j) => {
            const valor = f.valores[c.nombre] ?? "";
            const relleno = !primeras.length && !valor && c.grupo === "base";
            return (
              <span
                key={`${f.cod}-${c.nombre}`}
                className={`rec-tel-libro-celda${f.resaltada ? " is-resaltada" : ""}${c.protegida && opciones.proteger ? " is-protegida" : ""}`}
              >
                {relleno ? <i className="rec-tel-libro-relleno" style={{ width: `${RELLENOS[(i * 3 + j) % RELLENOS.length]}%` }} /> : valor}
              </span>
            );
          }))}
        </div>
      </figure>

      <ul className="rec-tel-libro-leyenda" aria-label="Grupos de columnas" data-qa-geometry-group="material-campo/telefonica/libro/leyenda" data-qa-geometry-contract="intrinsic">
        {grupos.map((g) => (
          <li key={g}><span className="rec-tel-libro-muestra" data-grupo={g} aria-hidden />{ROTULO_DE_GRUPO[g]}</li>
        ))}
      </ul>
    </div>
  );
}

function Encabezado({ columna, opciones }: { columna: ColumnaDelBarrido; opciones: OpcionesDelLibro }) {
  const candado = columna.protegida && opciones.proteger;
  const desplegable = (columna.nombre === "Status" && opciones.desplegable_status)
    || (columna.nombre === "Responsable" && opciones.desplegable_responsable);
  return (
    <span className="rec-tel-libro-cabeza" data-grupo={columna.grupo} title={columna.nombre}>
      {candado ? <Lock size={11} aria-hidden className="rec-tel-libro-candado" /> : null}
      {columna.nombre}
      {desplegable ? <ChevronDown size={12} aria-hidden className="rec-tel-libro-flecha" /> : null}
    </span>
  );
}
