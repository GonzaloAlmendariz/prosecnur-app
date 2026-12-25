// El código personal de cada contacto, de punta a punta (pedido de Gonzalo, 2026-12-10, tras la capacitación: "la
// columna token, quién la crea, cómo se llama, cuándo se crea, cómo se utiliza después; no está claro"). Un solo
// nombre en toda la app, "código personal", y su recorrido dicho donde nace: aquí, junto a "Generar enlaces".
//
// Es el único lugar de Contactos que nombra "token": lo hace para decir que es el mismo código, porque así aparece
// en Mailchimp, en bases viejas y en exportaciones (ContactosVista.test.tsx lo permite solo en este archivo).

import { Link } from "react-router-dom";

import type { PlataformaDelEnlace } from "../../../../api/mailContactos";
import { serializarDireccion } from "../../../../lib/navegacion/direccion";
import { CircleHelp } from "../../../../vendor/lucide-react";

const A_MONITOREO_CORREO = serializarDireccion({ modulo: "monitoreo", modo: "acreditacion", seccion: "control", pestana: "correo" });

type Props = {
  plataforma: PlataformaDelEnlace;
  /** El nombre con que la encuesta guarda el código (`t` si no se cambió). */
  variable: string;
  /** Un código real de la lista, si ya se generaron; sin él, el ejemplo dice que es un ejemplo. */
  ejemplo: string | null;
};

const CODIGO_DE_EJEMPLO = "Xk3p9QaT2m";

export function RecorridoDelCodigo({ plataforma, variable, ejemplo }: Props) {
  const nombre = variable.trim() || "t";
  const codigo = ejemplo ?? CODIGO_DE_EJEMPLO;
  const kobo = plataforma === "kobo";
  return (
    <details className="rec-contactos-codigo-recorrido" data-testid="contactos-recorrido-codigo">
      <summary className="rec-contactos-codigo-titulo"><CircleHelp size={14} aria-hidden /> Código personal</summary>
      <ol className="rec-contactos-codigo-pasos">
        <li>
          <b>Se crea aquí.</b>{" "}
          Al pulsar "Generar enlaces", la app le da a cada contacto un código de 10 letras y números, distinto para cada
          persona. Se guarda en el proyecto y no cambia: volver a importar la lista o generar de nuevo conserva el de quien
          ya lo tenía. Se ve en la columna "Código personal" de la lista.
        </li>
        <li>
          <b>Va al final de su enlace.</b>{" "}
          {kobo ? (
            <>El enlace de cada persona lleva <code>d[/…/{nombre}]={codigo}</code>.</>
          ) : (
            <>El enlace de cada persona termina en <code>?{nombre}={codigo}</code>.</>
          )}{" "}
          A Mailchimp sube completo en el campo "Enlace a la encuesta".
        </li>
        <li>
          <b>La encuesta lo guarda.</b>{" "}
          {kobo
            ? <>Kobo lo guarda en el campo oculto <code>{nombre}</code> de cada respuesta.</>
            : <>SurveyMonkey lo guarda en la variable personalizada <code>{nombre}</code> de cada respuesta.</>}
        </li>
        <li>
          <b>Con él se sabe quién respondió.</b>{" "}
          El paso "Quién respondió" busca el código de cada respuesta en esta lista y marca a esa persona en Mailchimp, así
          deja de recibir recordatorios. <Link to={A_MONITOREO_CORREO}>Monitoreo › Control › Correo</Link> cruza el mismo
          código para contar quién respondió en cada público.
        </li>
      </ol>
      <p className="rec-contactos-codigo-alias">
        En Mailchimp, en bases anteriores y en exportaciones, este mismo código puede aparecer como token, "{nombre}" o
        variable personalizada (CV).{ejemplo ? "" : ` El código ${CODIGO_DE_EJEMPLO} es un ejemplo.`}
      </p>
    </details>
  );
}
