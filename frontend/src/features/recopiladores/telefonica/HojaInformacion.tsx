// Libro de barrido › hoja Información: va junto a Barrido, protegida entera. Cuatro textos que el operador
// consulta (fecha de campo, enlace de la encuesta, contacto de ayuda y el speech de WhatsApp) y, debajo en el
// libro, cada estado con su definición. Los textos se guardan al salir del campo; uno que pasa su límite
// no se guarda y lo dice.
//
// Contrato de Superficie: `material-campo/telefonica/libro/informacion` (intrinsic) con dos miembros, los
// campos y la tabla de estados. La tabla es una lista de definiciones en grilla que contiene su propio vacío;
// sus celdas van exentas del runner (`data-qa-geometry-exento`), como las de una tabla con roles.

import { useEffect, useId, useRef, useState } from "react";

import { LIMITES_DEL_LIBRO, type CampoDeTextoDelLibro, type ConfigTelefonica } from "../../../api/materialTelefonica";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoTextarea } from "../../../components/PulsoTextarea";
import { formatoConteo } from "../../../lib/formatoNumero";
import type { GuardarLibro } from "./LibroDeBarrido";
import { avisoDeLargo, ROTULO_DE_CAMPO } from "./modeloLibro";

type Props = { config: ConfigTelefonica; guardar: GuardarLibro };

const CAMPOS: ReadonlyArray<{ campo: CampoDeTextoDelLibro; placeholder: string; multilinea?: boolean }> = [
  { campo: "fecha_campo", placeholder: "dd-mm al dd-mm" },
  { campo: "enlace_encuesta", placeholder: "Enlace del formulario en la plataforma" },
  { campo: "mas_informacion", placeholder: "Línea de ayuda o contacto que se da al encuestado" },
  { campo: "speech_whatsapp", placeholder: "Mensaje para pedir un horario de llamada por WhatsApp", multilinea: true },
];

/** Una vez sobre la tabla: repetido en cada fila no decía cuántos faltan. */
export function avisoSinDefinicion(status: ConfigTelefonica["status"]): string | null {
  const n = status.filter((s) => !s.definicion.trim()).length;
  return n ? `${formatoConteo(n)} de ${formatoConteo(status.length)} estados sin definición. Se escriben en Estados del barrido.` : null;
}

export function HojaInformacion({ config, guardar }: Props) {
  const idTitulo = useId();
  const faltan = avisoSinDefinicion(config.status);
  return (
    <div className="rec-tel-libro-hoja-cuerpo">
      <p className="rec-terr-nota rec-tel-libro-aviso">
        <span className="rec-tel-libro-chip">Protegida entera</span>
        Va junto a Barrido; el operador la consulta para el enlace, el speech y qué significa cada estado.
      </p>
      <div className="rec-tel-libro-info" data-qa-geometry-group="material-campo/telefonica/libro/informacion" data-qa-geometry-contract="intrinsic">
        <PulsoFieldRow className="rec-tel-libro-campos" geometryGroup="material-campo/telefonica/libro/campos">
          {CAMPOS.map((c) => (
            <CampoDelLibro
              key={c.campo}
              campo={c.campo}
              placeholder={c.placeholder}
              multilinea={c.multilinea}
              valor={config[c.campo]}
              onGuardar={(texto) => guardar({ [c.campo]: texto })}
            />
          ))}
        </PulsoFieldRow>
        <section className="rec-tel-libro-status" aria-labelledby={idTitulo}>
          <h4 id={idTitulo}>Estados y su definición</h4>
          {faltan ? <p className="rec-terr-nota">{faltan}</p> : null}
          <div className="rec-tel-libro-tabla">
            <div className="rec-tel-libro-tabla-cabeza" aria-hidden>
              <span>Estado</span>
              <span>Definición</span>
            </div>
            {config.status.length ? (
              <dl data-qa-geometry-exento="celdas de la tabla de estados y definiciones">
                {config.status.flatMap((s) => [
                  <dt key={`${s.codigo}-n`}>{s.status}</dt>,
                  <dd key={`${s.codigo}-d`} className={s.definicion ? undefined : "is-vacia"}>{s.definicion || <span className="pulso-sr-only">Sin definición</span>}</dd>,
                ])}
              </dl>
            ) : (
              <p className="rec-tel-libro-vacio">Sin estados en el catálogo; se agregan en Estados del barrido</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

type PropsCampo = {
  campo: CampoDeTextoDelLibro;
  placeholder: string;
  multilinea?: boolean;
  valor: string;
  onGuardar: (texto: string) => void;
};

function CampoDelLibro({ campo, placeholder, multilinea = false, valor, onGuardar }: PropsCampo) {
  const [borrador, setBorrador] = useState(valor);
  const editando = useRef(false);
  // Lo confirmado entra al campo mientras no se está escribiendo en él.
  useEffect(() => {
    if (!editando.current) setBorrador(valor);
  }, [valor]);
  const aviso = avisoDeLargo(campo, borrador);
  const max = LIMITES_DEL_LIBRO[campo];
  const largo = borrador.trim().length;
  const salir = () => {
    editando.current = false;
    const texto = borrador.trim();
    if (aviso || texto === valor) return;
    onGuardar(texto);
  };
  const comunes = {
    placeholder,
    value: borrador,
    invalid: Boolean(aviso),
    onFocus: () => { editando.current = true; },
    onBlur: salir,
  };
  return (
    <PulsoField
      label={ROTULO_DE_CAMPO[campo]}
      className={multilinea ? "rec-tel-libro-campo-alto" : undefined}
      hint={`${largo.toLocaleString("es-PE")} de ${max.toLocaleString("es-PE")}`}
      error={aviso}
    >
      {multilinea ? (
        <PulsoTextarea size="sm" lineas={8} lineasMaximas={14} {...comunes} onChange={(e) => setBorrador(e.target.value)} />
      ) : (
        <PulsoInput
          size="sm"
          {...comunes}
          onChange={(e) => setBorrador(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
        />
      )}
    </PulsoField>
  );
}
