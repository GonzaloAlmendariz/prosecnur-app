// Ficha de un cálculo (C24, S17): no es una pregunta que vea el encuestado. Muestra la fórmula leída por el motor y
// dónde se usa el valor. Desde 2026-12-07 la fórmula se arma aquí con el armador por intención; la pestaña Cálculos
// queda para escribirla a mano y probarla con respuestas.

import { useEffect, useMemo, useState } from "react";
import { ArmadorCalculo } from "../../pestanas/armadorCalculo/ArmadorCalculo";
import { aplicarArmado } from "../../pestanas/armadorCalculo/aplicarArmado";
import { deFormula } from "../../pestanas/armadorCalculo/modeloCalculo";
import { repeticionDirecta } from "../../logic/repeticiones";
import { TypeIcon } from "../../kit";
import { TituloLegible, corto } from "../../kit/CuerpoPanelMarca";
import { DONDE_SE_USA, usosDeVariable } from "../../logic/usos";
import { leerRegla } from "../../reglas/leerRegla";
import { AvisosFicha } from "./AvisosFicha";
import { CabeceraDesdeDatos, dondeEsta } from "./CabeceraFicha";
import { CampoCodigo } from "./CampoCodigo";
import { etiquetaEscrita } from "./modeloFicha";
import { BloqueFicha, BotonIr, CampoTexto, CodigoXlsform, Lectura } from "./piezasFicha";
import { ReglasFicha } from "./ReglasFicha";
import type { DatosFicha } from "./tiposFicha";

/** El armador avisa cada borrador; en la ficha no se prueba en vivo, así que no se guarda. */
const sinBorrador = () => {};

export function FichaCalculo({ datos }: { datos: DatosFicha }) {
  const { node, structure, survey, scope, requiredRaw, catalogs, avisos, acciones } = datos;
  const formula = node.calculation.trim();
  const lectura = formula ? leerRegla("calculation", formula, node, scope) : null;
  const usos = useMemo(() => usosDeVariable(node.name, structure, catalogs), [node.name, structure, catalogs]);
  const irCalculos = () => acciones.irPestana("calculos", node.name || null);
  const intencion = useMemo(() => (formula ? deFormula(formula) : null), [formula]);
  const [armando, setArmando] = useState(false);
  useEffect(() => setArmando(false), [node.rowIndex]);
  return (
    <section className="xfh-caja" data-qa-geometry-group="xlsform/ficha-bloques" data-qa-geometry-contract="intrinsic">
      <CabeceraDesdeDatos datos={datos} posicion={`No lo ve el encuestado, ${dondeEsta(node, structure)}`} conTipo />
      <AvisosFicha avisos={avisos} />
      <BloqueFicha titulo="Etiqueta y código">
        <div className="xfh-dos-campos">
          <CampoTexto etiqueta="Etiqueta" valor={etiquetaEscrita(survey, node)} onCambio={(v) => acciones.campo("label", v)} placeholder="Opcional" />
          <CampoCodigo valor={node.name} survey={survey} onCambio={(v) => acciones.campo("name", v)} />
        </div>
      </BloqueFicha>
      <BloqueFicha titulo="Fórmula">
        {lectura && !armando ? (
          <>
            <p className="xfh-lectura is-grande"><Lectura lectura={lectura} /></p>
            {lectura.tecnica && lectura.depende.length ? (
              <p className="xfh-det__sub">Depende de {lectura.depende.map((d, i) => <span key={d.name}>{i ? ", " : ""}"{corto(d.etiqueta || d.name, 36)}"</span>)}.</p>
            ) : null}
            <div className="xfh-det__pie">
              {intencion ? <button type="button" className="xfh-boton" onClick={() => setArmando(true)}>Cambiar la fórmula</button> : null}
              <BotonIr onClick={irCalculos}>Editar en Cálculos</BotonIr>
              <CodigoXlsform lineas={[{ columna: "calculation", raw: formula }]} />
            </div>
          </>
        ) : (
          // Flujos 2026-12-07: el cálculo se arma aquí, eligiendo qué se quiere calcular, sin ir a la pestaña Cálculos.
          <div className="xfh-calculo" data-testid="calculo-ficha">
            <ArmadorCalculo
              key={`${node.rowIndex}-${formula}`}
              scope={scope}
              nombre={node.name}
              vueltaPropia={repeticionDirecta(node, structure)}
              inicial={armando ? intencion : null}
              onBorrador={sinBorrador}
              onAplicar={(f, aux) => {
                let motivo: string | null = null;
                acciones.editarFormulario((d) => { const r = aplicarArmado(d, node.rowIndex, f, aux); if (!r.ok) motivo = r.motivo; });
                if (!motivo) setArmando(false);
                return motivo;
              }}
            />
            <div className="xfh-det__pie">
              {armando ? <button type="button" className="xfh-boton" onClick={() => setArmando(false)}>Cancelar</button> : null}
              <BotonIr onClick={irCalculos}>{lectura ? "Editar en Cálculos" : "Escribir la fórmula en Cálculos"}</BotonIr>
            </div>
          </div>
        )}
      </BloqueFicha>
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
          <p className="xfh-aviso-suave">Ninguna pregunta usa este valor todavía. Se guarda igual en la base.</p>
        )}
      </BloqueFicha>
      <BloqueFicha titulo="Reglas">
        <ReglasFicha
          node={node}
          structure={structure}
          scope={scope}
          requiredRaw={requiredRaw}
          filas={["cond", "repite"]}
          onIr={acciones.irPestana}
          onSeleccionarFila={acciones.seleccionarFila}
        />
      </BloqueFicha>
    </section>
  );
}
