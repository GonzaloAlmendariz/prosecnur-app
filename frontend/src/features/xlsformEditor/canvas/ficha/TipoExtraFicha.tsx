// Variantes del tipo que antes solo se escribían en Hojas (D7, 2026-12-06): la opción "Otro" con su especifique
// (`or_other`) en una selección con lista, y el archivo de una selección desde archivo (`select_one_from_file`).

import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { buildType } from "../../parsing/parseType";
import type { BuilderNode } from "../../types";
import { esSeleccion } from "./modeloFicha";
import { CampoTexto } from "./piezasFicha";

export const esDesdeArchivo = (base: string) => base === "select_one_from_file" || base === "select_multiple_from_file";

/** El `type` con el archivo de opciones: `select_one_from_file lugares.csv`. */
export function tipoDesdeArchivo(base: string, archivo: string): string {
  const a = archivo.trim();
  return a ? `${base} ${a}` : base;
}

export function TipoExtraFicha({ node, onTipo, listaConOtro = false }: {
  node: BuilderNode;
  onTipo: (type: string) => void;
  /** La lista ya trae su opción "Otro…": `or_other` agregaría otra (se ofrece el especifique de EspecifiqueOtro). */
  listaConOtro?: boolean;
}) {
  const { base, listName, orOther } = node.typeInfo;
  if (esDesdeArchivo(base)) {
    return (
      <CampoTexto etiqueta="Archivo de opciones" valor={listName} placeholder="lugares.csv"
        onCambio={(v) => onTipo(tipoDesdeArchivo(base, v))}
        ayuda="CSV o XML con columnas name y label; se sube junto con el formulario." />
    );
  }
  if (!esSeleccion(base) || !listName || listName.startsWith("${")) return null;
  if (listaConOtro && !orOther) return null;
  return (
    <PulsoSwitch label="Opción Otro con especifique" checked={Boolean(orOther)}
      onCheckedChange={(si) => onTipo(buildType(base, listName, si))}
      description={<>Agrega "Otro" a la lista y <span title={`Código: ${node.name}_other`}>una pregunta para escribirlo</span>.</>} />
  );
}
