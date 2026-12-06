// Columnas de la pregunta que antes solo se editaban en Hojas (D6, 2026-12-06): respuesta inicial (`default`), solo
// lectura (`read_only`), guía para el encuestador (`guidance_hint`), imagen (`media::image`) y la pregunta que vuelve
// a calcularla (`trigger`). Un `read_only` o un `default` escrito como expresión se muestra tal cual y se edita igual.

import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import type { LogicVariable } from "../../logic/builderTypes";
import type { BuilderNode } from "../../types";
import { CampoTexto } from "./piezasFicha";

const SI = ["yes", "true", "true()", "1"];

/** `read_only` como interruptor si es sí o no; una condición escrita queda como texto. */
export function soloLecturaEsFija(raw: string | undefined): boolean {
  const v = (raw ?? "").trim().toLowerCase();
  return !v || SI.includes(v) || ["no", "false", "false()", "0"].includes(v);
}

/** El nombre dentro de `${nombre}` de un `trigger`, o vacío. */
export function nombreDeDisparador(raw: string | undefined): string {
  return /^\$\{([A-Za-z_][\w.-]*)\}$/.exec((raw ?? "").trim())?.[1] ?? "";
}

export function OtrasColumnasFicha({ node, variables, onCampo }: {
  node: BuilderNode;
  /** Preguntas que se pueden elegir como disparador (las anteriores). */
  variables: LogicVariable[];
  onCampo: (columna: string, valor: string) => void;
}) {
  const fija = soloLecturaEsFija(node.read_only);
  const disparador = nombreDeDisparador(node.trigger);
  // `trigger` sirve en una pregunta con `calculation`: la vuelve a calcular solo cuando cambia la pregunta elegida.
  const conDisparador = Boolean(node.calculation) || Boolean(node.trigger);
  return (
    <>
      <div className="xfh-dos-campos">
        <CampoTexto etiqueta="Respuesta inicial" valor={node.default ?? ""} placeholder="Vacía"
          onCambio={(v) => onCampo("default", v)} ayuda={node.typeInfo.base === "date" ? "today() pone la fecha del día." : undefined} />
        {fija ? (
          <div className="xfh-campo">
            <PulsoSwitch label="Solo lectura" checked={SI.includes((node.read_only ?? "").trim().toLowerCase())}
              onCheckedChange={(si) => onCampo("read_only", si ? "yes" : "")}
              description="Se muestra con su respuesta y no se puede cambiar." />
          </div>
        ) : (
          <CampoTexto etiqueta="Solo lectura cuando" valor={node.read_only ?? ""} onCambio={(v) => onCampo("read_only", v)} />
        )}
      </div>
      <CampoTexto etiqueta="Guía para el encuestador" valor={node.guidanceHint ?? ""} placeholder="Opcional"
        onCambio={(v) => onCampo("guidance_hint", v)} multilinea />
      <div className="xfh-dos-campos">
        <CampoTexto etiqueta="Imagen" valor={node.mediaImage ?? ""} placeholder="archivo.png"
          onCambio={(v) => onCampo("media::image", v)} ayuda="El archivo se sube junto con el formulario." />
        {conDisparador ? (
          <div className="xfh-campo">
            <label htmlFor={`disparador-${node.rowIndex}`}>Recalcular solo cuando cambia</label>
            <select id={`disparador-${node.rowIndex}`} className="xfh-texto" value={disparador}
              onChange={(e) => onCampo("trigger", e.target.value ? `\${${e.target.value}}` : "")}>
              <option value="">Siempre que cambie lo que usa</option>
              {variables.filter((v) => v.name !== node.name).map((v) => (
                <option key={v.name} value={v.name}>{v.label ? `${v.name}: ${v.label}` : v.name}</option>
              ))}
              {disparador && !variables.some((v) => v.name === disparador) ? <option value={disparador}>{disparador}</option> : null}
            </select>
          </div>
        ) : null}
      </div>
    </>
  );
}
