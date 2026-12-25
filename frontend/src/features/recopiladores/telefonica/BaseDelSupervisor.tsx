// Supervisión › Base del supervisor (prototipo v42, `telefonica.supervision.columnas`): dónde va la base y
// los dos enlaces de la hoja Links, el dibujo de la hoja que abre el supervisor y la elección de columnas
// (ColumnasSupervision de la supervisión de antes, sin cambiar su comportamiento).
//
// Las columnas del supervisor van al final, fijas y con este nombre (Monitoreo las lee); las demás van
// protegidas. La hoja es un dibujo (role="img"): sus celdas no son superficies y van exentas del runner.
//
// Contrato de Superficie: los tres paneles son miembros del grupo de la pestaña (intrinsic, lo declara el
// shell); las tarjetas de columnas son `material-campo/telefonica/supervision/columnas/eleccion` (intrinsic).

import { useEffect, useState, type CSSProperties } from "react";

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import type { FilaDelLibro } from "../../../api/materialTelefonicaCasos";
import type { DondeVaLaBase } from "../../../api/materialTelefonicaSupervision";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { Panel } from "../../../components/Panel";
import { PulsoInput } from "../../../components/PulsoInput";
import { FileSpreadsheet, ListChecks, Lock, Table2 } from "../../../vendor/lucide-react";
import { ColumnasSupervision } from "../supervision/SeccionesSupervision";
import type { useColumnasSupervision } from "../supervision/useColumnasSupervision";
import {
  columnasDeLaBase,
  ROTULO_DE_GRUPO_DE_LA_BASE,
  type GrupoDeLaBase,
} from "./modeloCortes";
import type { DatosDeLaSupervision } from "./SupervisionTelefonica";
import "./libro.css";

const DONDE: ReadonlyArray<readonly [DondeVaLaBase, string]> = [
  ["dentro", "Dentro del libro de la ronda"],
  ["aparte", "En un libro aparte"],
];

const NOTA_DE_DONDE: Readonly<Record<DondeVaLaBase, string>> = {
  dentro: "Las hojas Barrido, Supervisión y Links van en un solo libro: el Sheets del barrido.",
  aparte: "Un libro de supervisión por corte, separado del barrido.",
};

const GRUPOS: readonly GrupoDeLaBase[] = ["cliente", "barrido", "plataforma", "supervisor"];

// Ancho del relleno de una celda: varía por fila y columna para que se lea como datos, sin inventar valores.
const RELLENOS = [62, 78, 48, 70, 56, 84, 66];
const FILAS_DE_MUESTRA = 3;

// Lo que ya se sabe del caso antes del corte. La fecha, el Status y las respuestas los pone la llamada: quedan en blanco.
function valorDeEjemplo(fila: FilaDelLibro | undefined, col: { nombre: string; grupo: GrupoDeLaBase }): string {
  if (!fila) return "";
  return col.nombre === "Enumerador" ? fila.Responsable ?? "" : col.grupo === "cliente" ? fila[col.nombre] ?? "" : "";
}

type Props = {
  primeras?: readonly FilaDelLibro[];
  sup: DatosDeLaSupervision;
  columnas: ReturnType<typeof useColumnasSupervision>;
  config: ConfigTelefonica | null;
};

export function BaseDelSupervisor({ primeras = [], sup, columnas, config }: Props) {
  const { datos, guardando, error, guardar } = sup;
  const sinBackend = datos?.causa ?? null;
  const bloqueado = !datos || Boolean(sinBackend) || guardando;
  const [formulario, setFormulario] = useState("");
  const [encuesta, setEncuesta] = useState("");
  useEffect(() => { setFormulario(datos?.formulario ?? ""); }, [datos?.formulario]);
  useEffect(() => { setEncuesta(datos?.encuesta ?? ""); }, [datos?.encuesta]);

  const libro: DondeVaLaBase = datos?.libro ?? "aparte";
  const guardarEnlace = (campo: "formulario" | "encuesta", valor: string) => {
    const limpio = valor.trim();
    if (!datos || limpio === datos[campo]) return;
    void guardar({ [campo]: limpio });
  };

  const c = columnas.columnas;
  const grupoDe = new Map((config?.columnas ?? []).map((x) => [x.nombre, x.grupo]));
  const etiquetaDe = new Map((c?.disponibles.resultados ?? []).map((v) => [v.nombre, v.etiqueta || v.nombre]));
  const hoja = columnasDeLaBase(
    c?.llave || config?.llave || "Código",
    c?.elegidas.barrido ?? [],
    (c?.elegidas.resultados ?? []).map((n) => etiquetaDe.get(n) ?? n),
    (col) => grupoDe.get(col) === "base",
  );
  const presentes = GRUPOS.filter((g) => hoja.some((x) => x.grupo === g));

  return (
    <>
      <Panel
        className="rec-tel-tarjeta rec-sup-panel"
        data-entra="sube"
        data-qa-geometry-member
        title={<><FileSpreadsheet size={16} aria-hidden /> Destino de la base</>}
      >
        <p className="rec-terr-nota">
          La hoja Links del libro guarda estos dos enlaces. Cada corte toma las encuestas de sus fechas y solo los casos con
          "¿Entra en supervisión?" en Sí.
        </p>
        {sinBackend ? <p className="rec-terr-nota" role="status">{sinBackend}</p> : null}
        <div className="rec-sup-donde">
          <GlidingRadioGroup
            value={libro}
            options={DONDE}
            getOptionValue={(o) => o[0]}
            onValueChange={(v) => { if (v !== libro) void guardar({ libro: v }); }}
            className="rec-terr-opciones"
            aria-label="Destino de la base"
            getOptionProps={() => ({ disabled: bloqueado })}
          >
            {(o) => <span>{o[1]}</span>}
          </GlidingRadioGroup>
          <span className="rec-terr-nota">{NOTA_DE_DONDE[libro]}</span>
        </div>
        <div className="rec-sup-enlaces">
          <label className="rec-sup-campo">
            <span>Formulario del supervisor</span>
            <PulsoInput
              size="sm"
              placeholder="Enlace del formulario de supervisión"
              value={formulario}
              disabled={bloqueado}
              onChange={(e) => setFormulario(e.target.value)}
              onBlur={() => guardarEnlace("formulario", formulario)}
              onKeyDown={(e) => { if (e.key === "Enter") guardarEnlace("formulario", formulario); }}
            />
          </label>
          <label className="rec-sup-campo">
            <span>Encuesta</span>
            <PulsoInput
              size="sm"
              placeholder="Enlace de la encuesta en la plataforma"
              value={encuesta}
              disabled={bloqueado}
              onChange={(e) => setEncuesta(e.target.value)}
              onBlur={() => guardarEnlace("encuesta", encuesta)}
              onKeyDown={(e) => { if (e.key === "Enter") guardarEnlace("encuesta", encuesta); }}
            />
          </label>
        </div>
        {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
      </Panel>

      <Panel
        className="rec-tel-tarjeta rec-sup-panel rec-sup-base"
        data-entra="sube"
        data-qa-geometry-member
        title={<><Table2 size={16} aria-hidden /> Vista previa de la base</>}
      >
        <p className="rec-terr-nota">
          {primeras.length ? "Ejemplo con los primeros casos de la campaña; cada corte lleva los suyos. " : ""}El Status de la supervisión usa la
          misma lista del barrido. Monitoreo lee el Status final.
        </p>
        <figure className="rec-tel-libro-figura">
          <div
            className="rec-tel-libro-hoja-vista"
            role="img"
            aria-label={`Vista previa de la base del supervisor: ${hoja.length.toLocaleString("es-PE")} columnas, de ${hoja[0]?.nombre ?? ""} a ${hoja[hoja.length - 1]?.nombre ?? ""}`}
            style={{ "--rec-tel-libro-cols": hoja.length } as CSSProperties}
            data-qa-geometry-exento="dibujo de la base del supervisor"
            tabIndex={0}
          >
            {hoja.map((col) => (
              <span key={col.nombre} className="rec-tel-libro-cabeza" data-grupo-sup={col.grupo} title={col.nombre}>
                {col.protegida ? <Lock size={11} aria-hidden className="rec-tel-libro-candado" /> : null}
                {col.nombre}
              </span>
            ))}
            {Array.from({ length: FILAS_DE_MUESTRA }, (_, i) => hoja.map((col, j) => (
              <span key={`${i}-${col.nombre}`} className={`rec-tel-libro-celda${col.protegida ? " is-protegida" : ""}`}>
                {col.grupo === "supervisor"
                  ? (col.nombre === "¿Entra en supervisión?" ? "Sí" : "")
                  : primeras.length ? valorDeEjemplo(primeras[i], col)
                  : <i className="rec-tel-libro-relleno" style={{ width: `${RELLENOS[(i * 3 + j) % RELLENOS.length]}%` }} />}
              </span>
            )))}
          </div>
        </figure>
        <ul className="rec-tel-libro-leyenda" aria-label="Grupos de columnas" data-qa-geometry-group="material-campo/telefonica/supervision/leyenda" data-qa-geometry-contract="intrinsic">
          {presentes.map((g) => (
            <li key={g}><span className="rec-tel-libro-muestra" data-grupo-sup={g} aria-hidden />{ROTULO_DE_GRUPO_DE_LA_BASE[g]}</li>
          ))}
        </ul>
      </Panel>

      <Panel
        className="rec-tel-tarjeta rec-sup-panel"
        data-entra="sube"
        data-qa-geometry-member
        title={<><ListChecks size={16} aria-hidden /> Columnas</>}
      >
        {c ? (
          <div className="rec-terr-tarjetas rec-sup-eleccion" data-qa-geometry-group="material-campo/telefonica/supervision/columnas/eleccion" data-qa-geometry-contract="intrinsic">
            <ColumnasSupervision columnas={c} guardando={columnas.guardando} onGuardar={(e) => void columnas.guardar(e)}
              esDelCaso={(col) => grupoDe.get(col) === "base"} />
          </div>
        ) : columnas.cargando ? (
          <p className="rec-terr-nota" role="status">Leyendo las columnas</p>
        ) : (
          <div className="rec-sup-vacio">
            <EstadoVacio tamano="compacto" icono={<ListChecks size={20} />} titulo="Sin columnas de la supervisión" descripcion={columnas.error || "El backend no devolvió las columnas."} />
          </div>
        )}
        {c && columnas.error ? <p className="rec-terr-error" role="alert">{columnas.error}</p> : null}
      </Panel>
    </>
  );
}
