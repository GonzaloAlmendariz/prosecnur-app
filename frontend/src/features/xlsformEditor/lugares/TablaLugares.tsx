// Las opciones de una pregunta de lugar con su código del INEI y su zona. El código se confirma al salir del campo: un
// código a medio escribir no se marca como inexistente mientras se teclea.

import { PulsoInput } from "../../../components/PulsoInput";
import type { NivelLugar, OpcionLugar } from "./modeloLugar";
import { DIGITOS } from "./modeloLugar";

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function TablaLugares({
  opciones,
  nivel,
  cargando,
  error,
  sugerencias,
  nombreDe,
  onUbigeo,
  onZona,
  onCompletar,
  onReintentar,
}: {
  opciones: readonly OpcionLugar[];
  nivel: NivelLugar;
  cargando: boolean;
  error: string | null;
  sugerencias: ReadonlyMap<number, string>;
  /** Nombre del lugar en el catálogo, para confirmar la sugerencia por su nombre y no por su código. */
  nombreDe: (ubigeo: string) => string | null;
  onUbigeo: (fila: number, valor: string) => void;
  onZona: (fila: number, valor: string) => void;
  onCompletar: () => void;
  onReintentar: () => void;
}) {
  const conArea = opciones.filter((o) => o.estado === "con_area").length;
  const faltan = opciones.length - conArea;
  return (
    <div className="xfl-tabla" data-qa-geometry-group="xlsform/lugar" data-qa-geometry-contract="intrinsic">
      <div className="xfl-resumen">
        <span className="xfl-resumen__cifra">
          {conArea} de {plural(opciones.length, "opción", "opciones")} con código del INEI
        </span>
        {sugerencias.size ? (
          <button type="button" className="xfh-boton" onClick={onCompletar}>
            Completar {plural(sugerencias.size, "código", "códigos")} por nombre
          </button>
        ) : null}
      </div>
      {error ? (
        <div className="xfl-aviso" role="status">
          <span>No se pudo leer el catálogo de ubigeos: {error}</span>
          <button type="button" className="xfh-boton" onClick={onReintentar}>Reintentar</button>
        </div>
      ) : null}
      {cargando ? <p className="xfl-nota" role="status">Leyendo el catálogo de ubigeos para sugerir los códigos por nombre.</p> : null}
      {faltan && !sugerencias.size && !cargando && !error ? (
        <p className="xfl-nota">
          Las opciones sin código no se dibujan en los mapas; se nombran al pie con sus casos.
        </p>
      ) : null}
      <div className="xfl-filas" role="list" aria-label="Códigos del INEI de las opciones">
        <div className="xfl-fila is-cabecera" aria-hidden="true">
          <span>Opción</span>
          <span>Código del INEI</span>
          <span>Zona</span>
        </div>
        {opciones.map((o) => {
          const sugerido = sugerencias.get(o.fila);
          return (
            <div key={o.fila} className="xfl-fila" role="listitem">
              <span className="xfl-opcion">
                <span className="xfl-opcion__etiqueta">{o.etiqueta}</span>
                <span className="xfh-code">{o.codigo}</span>
              </span>
              <span className="xfl-ubigeo">
                <PulsoInput
                  key={`${o.fila}:${o.ubigeoEscrito}`}
                  size="sm"
                  inputMode="numeric"
                  aria-label={`Código del INEI de ${o.etiqueta}`}
                  defaultValue={o.ubigeoEscrito}
                  placeholder={o.delCodigo ? o.codigo : sugerido ?? `${DIGITOS[nivel]} dígitos`}
                  aria-invalid={o.estado === "no_existe" || undefined}
                  onBlur={(e) => { if (e.currentTarget.value.trim() !== o.ubigeoEscrito) onUbigeo(o.fila, e.currentTarget.value); }}
                />
                <small className={o.estado === "no_existe" ? "xfl-estado is-error" : o.estado === "sin_ubigeo" ? "xfl-estado is-falta" : "xfl-estado"}>
                  {o.estado === "no_existe"
                    ? `No es un ${nivel} del catálogo`
                    : o.estado === "sin_ubigeo"
                      ? sugerido ? `Sugerido: ${nombreDe(sugerido) ?? sugerido}` : "Sin código"
                      : o.delCodigo ? `${o.lugar ?? ""} (el código de la opción)` : o.lugar ?? ""}
                </small>
              </span>
              <span>
                <PulsoInput
                  key={`${o.fila}:z:${o.zona}`}
                  size="sm"
                  aria-label={`Zona de ${o.etiqueta}`}
                  defaultValue={o.zona}
                  placeholder="Opcional"
                  maxLength={60}
                  onBlur={(e) => { if (e.currentTarget.value.trim() !== o.zona) onZona(o.fila, e.currentTarget.value); }}
                />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
