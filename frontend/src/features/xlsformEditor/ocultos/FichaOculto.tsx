// Ficha de un campo oculto (2026-12-02): qué guarda, quién lo llena y dónde se usa. El rol lo elige el analista
// (ocultos/modeloOcultos.ts); hasta entonces es un "Campo oculto" sin más. Lo que depende del rol: el aviso si el
// enlace no llega al campo, los valores que el formulario espera de un público y el valor de un campo fijo.

import { useId, useMemo } from "react";
import { PulsoSelect, type PulsoSelectOption } from "../../../components/PulsoSelect";
import { Link } from "react-router-dom";
import { ArrowUpRight, TriangleAlert } from "../../../vendor/lucide-react";
import { TypeIcon } from "../kit";
import { TituloLegible, corto } from "../kit/CuerpoPanelMarca";
import { DONDE_SE_USA, usosDeVariable } from "../logic/usos";
import { rowToRecord } from "../parsing/sheetUtils";
import { AvisosFicha } from "../canvas/ficha/AvisosFicha";
import { CabeceraDesdeDatos, dondeEsta } from "../canvas/ficha/CabeceraFicha";
import { CampoCodigo } from "../canvas/ficha/CampoCodigo";
import { BloqueFicha, CampoTexto } from "../canvas/ficha/piezasFicha";
import type { DatosFicha } from "../canvas/ficha/tiposFicha";
import { COLUMNA_OCULTO, ROLES_OCULTO, definicionRol, estaEnSeccion, rolDeFila, valoresUsados } from "./modeloOcultos";
import "./ocultos.css";

const SIN_ROL = "__sin_rol";
/** Nombre del campo que el enlace personal de Material de campo usa si la campaña no dice otro (modeloContactos.validarVariable). */
const CODIGO_ENLACE_POR_DEFECTO = "t";

export function FichaOculto({ datos }: { datos: DatosFicha }) {
  const { node, structure, survey, catalogs, avisos, acciones } = datos;
  const idRol = useId();
  const record = survey ? rowToRecord(survey, node.rowIndex) : {};
  const rol = rolDeFila(record);
  const def = rol ? definicionRol(rol) : null;
  const enSeccion = estaEnSeccion(node, structure);
  const usos = useMemo(() => usosDeVariable(node.name, structure, catalogs), [node.name, structure, catalogs]);
  const valores = useMemo(() => (rol === "publico" ? valoresUsados(node.name, structure?.outline ?? []) : []), [rol, node.name, structure]);
  const opciones: PulsoSelectOption[] = [
    { value: SIN_ROL, label: "Sin definir" },
    ...ROLES_OCULTO.map((r) => ({ value: r.rol, label: r.nombre })),
  ];

  return (
    <section className="xfh-caja" data-qa-geometry-group="xlsform/ficha-bloques" data-qa-geometry-contract="intrinsic">
      <CabeceraDesdeDatos datos={datos} posicion={`No lo ve el encuestado, ${dondeEsta(node, structure)}`} conTipo />
      <AvisosFicha avisos={avisos} onIrALista={(lista) => acciones.irPestana("opciones", lista)} />
      <BloqueFicha titulo="Contenido">
        <div className="xfo-rol">
          <div className="xfh-campo">
            <label htmlFor={idRol}>Tipo de campo oculto</label>
            <PulsoSelect id={idRol} value={rol ?? SIN_ROL} options={opciones} onValueChange={(v) => acciones.campo(COLUMNA_OCULTO, v === SIN_ROL ? "" : v)} />
          </div>
          <p className="xfo-explicacion">
            {def ? def.explicacion : "Elige qué guarda este campo para ver quién lo llena y qué revisar."}
          </p>
        </div>
        {def?.desdeEnlace && enSeccion ? (
          <div className="xfh-aviso is-warn xfo-aviso" role="status">
            <TriangleAlert size={15} aria-hidden="true" />
            <div>
              <b>El enlace no llega a este campo</b>
              <p>Está dentro de una sección y la dirección del campo cambia. Debe ir en el nivel principal del formulario.</p>
              <button type="button" className="xfh-boton xfo-aviso__accion" onClick={() => acciones.moverASeccion(null)}>Sacar de la sección</button>
            </div>
          </div>
        ) : null}
        {rol === "fijo" ? (
          <CampoTexto etiqueta="Valor" valor={record.default ?? ""} onCambio={(v) => acciones.campo("default", v)} placeholder="Por ejemplo 2026-II o ola 2" />
        ) : null}
        {rol === "publico" && valores.length ? (
            <ul className="xfo-valores" aria-label="Valores que usa el formulario" data-qa-geometry-group="xlsform/oculto-valores" data-qa-geometry-contract="intrinsic">
              {valores.map((v) => (
                <li key={v.valor} data-qa-geometry-member="">
                  <code>{v.valor || "(vacío)"}</code>
                  <span>{v.usos.length} {v.usos.length === 1 ? "pieza lo usa" : "piezas lo usan"}</span>
                </li>
              ))}
            </ul>
        ) : null}
      </BloqueFicha>
      {def?.loEscribe ? (
        <BloqueFicha titulo="Quién lo llena">
          <p className="xfo-lo-escribe">
            {def.loEscribe.texto}{" "}
            <Link to={def.loEscribe.ruta} className="xfo-lo-escribe__enlace">Abrir {def.loEscribe.modulo} <ArrowUpRight size={12} aria-hidden="true" /></Link>
          </p>
          {rol === "token" && node.name && node.name !== CODIGO_ENLACE_POR_DEFECTO ? (
            <p className="xfo-lo-escribe xfo-lo-escribe--nota" data-qa="oculto-token-codigo">
              El enlace personal escribe por defecto en un campo llamado <code>{CODIGO_ENLACE_POR_DEFECTO}</code>. Con el código <code>{node.name}</code>, cada campaña de correo debe usar ese mismo nombre en Contactos, Enlace personal.
            </p>
          ) : null}
        </BloqueFicha>
      ) : null}
      <BloqueFicha titulo="Dónde se usa">
        {usos.length ? (
          <ul className="xfh-usos" aria-label="Dónde se usa" data-qa-geometry-group="xlsform/ficha-usos" data-qa-geometry-contract="intrinsic">
            {usos.map((u, i) => (
              <li key={`${u.node.rowIndex}-${u.columna}-${i}`} data-qa-geometry-member="">
                <button type="button" onClick={() => acciones.seleccionarFila(u.node.rowIndex)}>
                  <TypeIcon baseType={u.node.typeInfo.base} size={12} />
                  <span className="xfh-usos__txt">{u.node.label ? <TituloLegible texto={u.node.label} /> : u.node.name}</span>
                  <span className="xfh-usos__donde">{u.columna === "opcion" && u.opcion ? `en la opción "${corto(u.opcion.etiqueta, 24)}"` : DONDE_SE_USA[u.columna]}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="xfh-aviso-suave">Ninguna pieza usa este valor. Se guarda igual en la base.</p>
        )}
      </BloqueFicha>
      <BloqueFicha titulo="Código">
        <CampoCodigo valor={node.name} survey={survey} onCambio={(v) => acciones.campo("name", v)} />
      </BloqueFicha>
    </section>
  );
}
