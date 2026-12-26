// La Ficha del estudio (ADR 0124): el nombre con que la app y los entregables
// nombran el estudio, y su tipo, que fija el modo de Cálculo de muestra y de
// Monitoreo. Un estudio tiene un solo tipo; las poblaciones y los canales de
// acreditación son de Monitoreo y de Material, no de aquí.

import { Alert } from "../../components/Alert";
import { useEffect, useMemo, useState } from "react";

import { Dialog } from "../../components/Dialog";
import { PulsoButton } from "../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../components/PulsoField";
import { PulsoInput } from "../../components/PulsoInput";
import { PulsoSelect } from "../../components/PulsoSelect";
import { PulsoSwitch } from "../../components/PulsoSwitch";
import { FileText } from "../../vendor/lucide-react";
import {
  DISENO_EN_CALCULO,
  OPCIONES_TIPO,
  MARCO_DE_ALUMNOS,
  disenoEnCalculoInicial,
  opcionDelPerfil,
  perfilDeOpcion,
  textoOrigen,
  tieneInterruptorDiseno,
  type OpcionTipo,
} from "./copiaDelEstudio";
import { PANEL_ESTUDIO } from "./panelEstudio";
import { SelectorColorProyecto } from "./SelectorColorProyecto";
import { useEstudioDeclarado } from "./useEstudioDeclarado";
import { useProteccionDiseno } from "../proteccionDiseno/store";
import type { PlannerSeccion } from "../../api/planner";
import "./estudio.css";

const VACIO = { nombre: "", codigo: "", cliente: "", objetivo: "", color: "marino" };

export default function FichaDelEstudio() {
  const { estado, cargando, guardando, error, declarar } = useEstudioDeclarado();
  // ADR 0162: con el diseño protegido el tipo se ve pero no se cambia.
  const tipoProtegido = useProteccionDiseno().estado.bloqueada;
  const base = estado?.planner.estudio ?? VACIO;
  const perfilPrevio = estado?.planner.perfiles[0];
  const [form, setForm] = useState(VACIO);
  const [opcion, setOpcion] = useState<OpcionTipo | "">("");
  // ADR 0125 §3: el marco de alumnos es un atributo; se guarda en `seleccion`.
  const [conMarco, setConMarco] = useState(false);
  // Hallazgo H1 (2026-11-14): en Telefónico y Acreditación, si la muestra se diseña en Cálculo de muestra.
  const [enCalculo, setEnCalculo] = useState(false);

  useEffect(() => {
    if (!estado) return;
    setForm(estado.planner.estudio);
    setOpcion(opcionDelPerfil(estado.planner.perfiles[0]));
    setConMarco(estado.planner.perfiles[0]?.seleccion === "marco");
    setEnCalculo(disenoEnCalculoInicial(opcionDelPerfil(estado.planner.perfiles[0]), estado.planner.perfiles[0]));
  }, [estado]);

  const cambioTexto = form.nombre !== base.nombre || form.codigo !== base.codigo
    || form.cliente !== base.cliente || form.objetivo !== base.objetivo;
  const cambioEstudio = cambioTexto || form.color !== base.color;
  const opcionPrevia = opcionDelPerfil(perfilPrevio);
  const cambioTipo = opcion !== "" && (opcion !== opcionPrevia
    || (opcion === "aulas" && conMarco !== (perfilPrevio?.seleccion === "marco"))
    || (tieneInterruptorDiseno(opcion) && enCalculo !== disenoEnCalculoInicial(opcion, perfilPrevio)));
  const detalleTipo = OPCIONES_TIPO.find((o) => o.valor === opcion)?.diseno;

  const pasos = useMemo(() => {
    const lista: Array<readonly [PlannerSeccion, unknown]> = [];
    if (cambioEstudio) lista.push(["estudio", form]);
    if (cambioTipo && opcion) lista.push(["perfiles", [perfilDeOpcion(opcion, conMarco, perfilPrevio, tieneInterruptorDiseno(opcion) ? enCalculo : undefined)]]);
    return lista;
  }, [cambioEstudio, cambioTipo, form, opcion, conMarco, enCalculo, perfilPrevio]);

  // Elegir sólo el color no obliga a escribir el nombre: el aviso de arriba ya dice que falta.
  const nombreFalta = cambioTexto && !form.nombre.trim();
  // Un cambio por dato: así lo cuenta el pie al cerrar.
  const cambiosEstudio = (Object.keys(VACIO) as Array<keyof typeof VACIO>).filter((k) => form[k] !== base[k]).length;
  const origen = estado
    ? estado.origen.perfiles === "declarado"
      ? textoOrigen("declarado", estado.declaradoEn.perfiles)
      : textoOrigen(estado.origen.estudio, estado.declaradoEn.estudio)
    : null;

  return (
    <Dialog
      panel={PANEL_ESTUDIO}
      size="md"
      title="Ficha del estudio"
      subtitle="El nombre y el tipo con que los módulos y los entregables reconocen este estudio."
      icon={<FileText size={16} aria-hidden="true" />}
      dismissible={!guardando}
      cambiosSinGuardar={{
        cantidad: estado ? cambiosEstudio + (cambioTipo ? 1 : 0) : 0,
        guardar: () => declarar(pasos),
        puedeGuardar: !nombreFalta,
      }}
      footerStatus={origen}
      footer={(
        <PulsoButton
          variant="primary"
          disabled={!estado || guardando || !pasos.length || nombreFalta}
          onClick={() => void declarar(pasos)}
        >
          {guardando ? "Guardando…" : "Guardar"}
        </PulsoButton>
      )}
    >
      <div className="estudio-ficha" data-audit-ready={cargando ? "false" : "ficha-del-estudio"}>
        {error ? <p className="estudio-ficha__error" role="alert">{error}</p> : null}
        {/* 6 nov 2026 (Gonzalo: "¿y el aviso no puede estar dentro del popup?"): el lunar amarillo del botón
            "Ficha del estudio" trae aquí, donde se resuelve. Sólo mientras el nombre declarado esté vacío. */}
        {estado && !base.nombre.trim() ? (
          <Alert kind="warn">
            <p className="estudio-ficha__aviso-nombre">
              <strong>Falta el nombre oficial del estudio.</strong> Mientras tanto, el Home y los entregables usan el
              nombre del archivo.
            </p>
          </Alert>
        ) : null}

        <fieldset className="estudio-ficha__grupo" disabled={!estado || guardando}>
          <legend className="estudio-ficha__titulo">Identificación</legend>
          {/* M1: Nombre y Objetivo son largos y ocupan la fila completa; Código y Cliente comparten fila. */}
          <PulsoFieldRow className="estudio-ficha__campos" geometryGroup="estudio/nombre">
            <PulsoField label="Nombre" error={nombreFalta ? "El nombre es obligatorio." : undefined}>
              <PulsoInput value={form.nombre} maxLength={160} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
            </PulsoField>
          </PulsoFieldRow>
          <PulsoFieldRow className="estudio-ficha__campos" geometryGroup="estudio/codigo-cliente">
            <PulsoField label="Código" labelDetail="opcional">
              <PulsoInput value={form.codigo} maxLength={40} onChange={(e) => setForm({ ...form, codigo: e.target.value })} />
            </PulsoField>
            <PulsoField label="Cliente" labelDetail="opcional">
              <PulsoInput value={form.cliente} maxLength={160} onChange={(e) => setForm({ ...form, cliente: e.target.value })} />
            </PulsoField>
          </PulsoFieldRow>
          <PulsoFieldRow className="estudio-ficha__campos" geometryGroup="estudio/objetivo">
            <PulsoField label="Objetivo, en una línea" labelDetail="opcional, no se publica">
              <PulsoInput value={form.objetivo} maxLength={240} onChange={(e) => setForm({ ...form, objetivo: e.target.value })} />
            </PulsoField>
          </PulsoFieldRow>
        </fieldset>

        <fieldset className="estudio-ficha__grupo" disabled={!estado || guardando}>
          <legend className="estudio-ficha__titulo">Color del proyecto</legend>
          <SelectorColorProyecto
            valor={form.color}
            deshabilitado={!estado || guardando}
            onCambiar={(color) => setForm({ ...form, color })}
          />
        </fieldset>

        <fieldset className="estudio-ficha__grupo" disabled={!estado || guardando || tipoProtegido}>
          <legend className="estudio-ficha__titulo">Tipo de estudio</legend>
          <PulsoFieldRow className="estudio-ficha__campos" geometryGroup="estudio/tipo">
            <PulsoField label="Tipo" hint={tipoProtegido ? "Protegido con la clave del diseño. Se desbloquea en Ajustes, Proyecto." : detalleTipo ?? "Fija el modo en que abren Cálculo de muestra, Hojas de ruta, Material de campo y Monitoreo."}>
              <PulsoSelect
                value={opcion || undefined}
                placeholder="Sin declarar"
                onValueChange={(v) => {
                  setOpcion(v as OpcionTipo);
                  setEnCalculo(disenoEnCalculoInicial(v as OpcionTipo, perfilPrevio));
                }}
                options={OPCIONES_TIPO.map((o) => ({ value: o.valor, label: o.rotulo }))}
              />
            </PulsoField>
          </PulsoFieldRow>
          {opcion === "aulas" ? (
            <PulsoSwitch
              checked={conMarco}
              onCheckedChange={setConMarco}
              label={MARCO_DE_ALUMNOS.rotulo}
              description={conMarco ? MARCO_DE_ALUMNOS.con : MARCO_DE_ALUMNOS.sin}
            />
          ) : null}
          {tieneInterruptorDiseno(opcion) ? (
            <PulsoSwitch
              checked={enCalculo}
              onCheckedChange={setEnCalculo}
              label={DISENO_EN_CALCULO.rotulo}
              description={(enCalculo ? DISENO_EN_CALCULO.encendido : DISENO_EN_CALCULO.apagado)[opcion]}
            />
          ) : null}
          {/* Los tipos territoriales no tienen interruptor y el diálogo se encogía 43 px al elegirlos: todo el
              contenido saltaba (auditoría T19). La reserva ocupa el alto de un interruptor y no se ve ni se lee. */}
          {opcion !== "aulas" && !tieneInterruptorDiseno(opcion) ? (
            <div className="estudio-ficha__reserva" aria-hidden="true">
              <PulsoSwitch checked={false} onCheckedChange={() => undefined} label={MARCO_DE_ALUMNOS.rotulo} description={MARCO_DE_ALUMNOS.sin} />
            </div>
          ) : null}
        </fieldset>
      </div>
    </Dialog>
  );
}
