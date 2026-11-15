/**
 * Excluir una lista de cursos-horario pegando sus códigos (antes "Apagar una
 * lista": el rótulo no decía qué hacía con los códigos que no existen).
 *
 * Vive AQUÍ, sobre el selector de facultad, y no dentro de `AulasFinalesCard`,
 * porque una lista real cruza facultades: en el segundo sorteo de HSVG 2026 la
 * DAA se llevó 120 cursos-horario repartidos por todo el marco. La tarjeta por
 * facultad sigue siendo la puerta para apagar uno mirándolo; ésta es la puerta
 * para traer una decisión que ya se tomó fuera.
 *
 * Lo que el pegado no reconoce se enseña, nunca se descarta en silencio: una
 * lista sacada de un Excel trae encabezados, filas en blanco y códigos de otro
 * semestre, y creer que se excluyeron 120 habiendo excluido 96 es justo el
 * defecto que esta pantalla existe para evitar.
 *
 * 5.12: es el tercer panel de la fila de la radiografía, junto a Facultades
 * que participan y Salud de los criterios. Sin marco, contiene su vacío.
 */
import { useState } from "react";
import { ClipboardList } from "../../../../vendor/lucide-react";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { Panel } from "../../../../components/Panel";
import type { CriteriosSeleccionMarco } from "../../../../api/client";
import { excluirEnBloque, type ExclusionEnBloque } from "../criterios/aulasFinalesModel";
import "./excluirEnBloque.css";
import { fmtInt } from "../../sharedCore";

export function ExcluirEnBloqueCard({
  seleccion,
  clavesDelMarco,
  onExcluir,
}: {
  seleccion: CriteriosSeleccionMarco;
  /** `classroom_id` de todo el marco, en crudo o en text_key. */
  clavesDelMarco: readonly string[];
  onExcluir: (siguiente: CriteriosSeleccionMarco) => void;
}) {
  const [texto, setTexto] = useState("");
  const [resultado, setResultado] = useState<ExclusionEnBloque | null>(null);

  function aplicar() {
    const r = excluirEnBloque(seleccion, texto, clavesDelMarco);
    setResultado(r);
    if (r.excluidas.length) {
      onExcluir(r.seleccion);
      setTexto("");
    }
  }

  return (
    <Panel
      className="cmv2-exbloque"
      aria-labelledby="cmv2-exbloque-titulo"
      title={<span id="cmv2-exbloque-titulo">Excluir por código</span>}
      hint="Pega una lista de códigos de curso-horario. Los que existen en el marco quedan excluidos al confirmar; los que no existen se nombran aparte."
      data-qa-geometry-member
    >
      {clavesDelMarco.length === 0 ? (
        <EstadoVacio
          icono={<ClipboardList size={16} aria-hidden="true" />}
          titulo="El marco todavía no tiene cursos-horario"
          descripcion="Construye el marco para excluir cursos-horario por código."
        />
      ) : (
        <>
          <textarea
            className="cmv2-exbloque-area"
            value={texto}
            onChange={(e) => setTexto(e.currentTarget.value)}
            rows={3}
            spellCheck={false}
            aria-label="Códigos de curso-horario a excluir"
            placeholder={"1inf46_1081\n1inf26_0881\n…"}
          />
          <div className="cmv2-exbloque-pie">
            <button type="button" className="cmv2-btn" onClick={aplicar} disabled={!texto.trim()}>
              Excluir los códigos pegados
            </button>
            <small>
              Uno por línea, o separados por coma, tabulador o punto y coma. Los cursos-horario
              que no estén en la lista siguen como estaban.
            </small>
          </div>
          {resultado && (
            <p className="cmv2-exbloque-saldo" role="status">
              {resultado.excluidas.length > 0 && (
                <span data-parte="ok">
                  <b>{fmtInt(resultado.excluidas.length)}</b> {resultado.excluidas.length === 1 ? "excluido" : "excluidos"}
                </span>
              )}
              {resultado.yaEstaban.length > 0 && (
                <span data-parte="repe">
                  <b>{fmtInt(resultado.yaEstaban.length)}</b> ya {resultado.yaEstaban.length === 1 ? "estaba excluido" : "estaban excluidos"}
                </span>
              )}
              {resultado.desconocidas.length > 0 && (
                <span data-parte="ojo">
                  <b>{fmtInt(resultado.desconocidas.length)}</b> sin correspondencia en el marco, no se excluyen:{" "}
                  {resultado.desconocidas.slice(0, 4).join(", ")}
                  {resultado.desconocidas.length > 4 && ` y ${resultado.desconocidas.length - 4} más`}
                </span>
              )}
              {resultado.excluidas.length === 0
                && resultado.yaEstaban.length === 0
                && resultado.desconocidas.length === 0 && <span>La lista no trae códigos.</span>}
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
