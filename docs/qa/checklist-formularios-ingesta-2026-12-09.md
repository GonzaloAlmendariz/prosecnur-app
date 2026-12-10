# Checklist: Formularios como herramienta de ingesta (2026-12-09)

Autoridad: Pedido de Gonzalo (2026-12-09); solo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-09

Alcance aprobado por Gonzalo el 2026-12-09: uso registro, avisos de estandarización, libro de códigos y bloque
"Ubicar la encuesta"; más el ir y volver desde Monitoreo para armar el formulario de control. Decisión en el
ADR 0160.

| # | Ítem | Dónde vive | Estado | Cómo se comprobó |
|---|------|------------|--------|------------------|
| 1 | Uso "registro" con unidad, fecha y quién registra exigidos | `api/R/xlsform_registro_contrato.R`, `XLSFORM_USOS` | Hecho | `test-xlsform-registro-uso.R` (21 expectativas) |
| 2 | Publicar en Kobo se bloquea si el contrato del uso no se cumple | `xlsform_kobo_publicar()` en `xlsform_kobo_vinculo.R` | Hecho | `test-formularios-conexion.R` |
| 3 | Formulario por uso: crea o abre el de control o de registro | `api/R/xlsform_formulario_por_uso.R`, `POST /forms/por-uso` | Hecho | `test-xlsform-registro-uso.R`; recorrido en la app (territorial) |
| 4 | "Registro de datos" en el diálogo Uso y Kobo y en la franja de la biblioteca | `features/formulariosConexion/` | Hecho | vitest `formulariosConexion.test.ts`; typecheck |
| 5 | Aviso de nombres publicados que cambian (sugiere el nombre nuevo) | `api/R/xlsform_nombres_estables.R`, revisiones y `/validate` | Hecho | `test-xlsform-nombres-estables.R` |
| 6 | Aviso de texto libre donde el banco de listas tiene la lista | `shell/avisoListaDelBanco.ts` | Hecho | vitest `avisoListaDelBanco.test.ts` |
| 7 | Libro de códigos en Excel y Word desde Exportar | `api/R/xlsform_libro_codigos.R`, `shell/ExportMenu.tsx` | Hecho | `test-xlsform-libro-codigos.R`; descargados desde la app y abiertos (Word renderizado a PDF, 4 páginas leídas; títulos sin numeración) |
| 8 | Bloque "Ubicar la encuesta": código, punto GPS con enlace al mapa, respuestas de solo lectura, "¿Encontró el lugar?" y observaciones | `state/ubicarEncuesta.ts`, `shell/UbicarEncuestaDialog.tsx`, `state/insertarBloque.ts` | Hecho | vitest `ubicarEncuesta.test.ts`; XLSForm exportado desde la app convertido con pyxform 5 y ODK Validate sin errores |
| 9 | Enlace de los dos proyectos en Kobo al publicar (compartir datos + datos vinculados) | `api/R/kobo_api_datos_vinculados.R`, `api/R/xlsform_datos_vinculados.R` | Hecho con simulaciones | `test-xlsform-datos-vinculados.R`; falta prueba con cuenta real de Kobo |
| 10 | Entrada `/editor-xlsform?panel=nuevo-control&volver=` y botón "Volver a Monitoreo" | `shell/formularioPorUsoDireccion.ts`, `shell/useFormularioPorUso.ts`, `EditorCommandBar.tsx` | Hecho | vitest `formularioPorUsoDireccion.test.ts`; recorrido en la app: Conectar fuente, armar, editor, volver |
| 11 | "Uso y Kobo" en la barra del editor, para publicar sin salir del formulario | `EditorCommandBar.tsx`, `XlsformEditorPage.tsx` | Hecho | Recorrido en la app: abre el diálogo con el contrato completo; antes sube el último cambio (`flushAndSync`) |
| 12 | Prueba con Kobo real: datos vinculados, mapa del `geopoint` de solo lectura en Kobo web y enlace del mapa | Kobo | Bloqueado | Necesita una cuenta de Kobo con dos proyectos; en la nube no hay credenciales |
| 13 | Ingesta continua desde Kobo con validación al entrar | (fase 2) | Bloqueado | Fuera del alcance aprobado; necesita su propio ADR |
