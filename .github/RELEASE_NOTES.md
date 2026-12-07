# Prosecnur 0.11.3 (los bloques y los flujos de Formularios)

- Formularios: Restricciones y Cálculos se arman con bloques. "Con bloques" es la forma con la que abren, y "Armado" ofrece además la regla o el cálculo guiado y la expresión XLSForm. Los bloques se arrastran y se sueltan en su hueco, y suman "unir textos", "el promedio entre vueltas" y "uno al azar entre varios valores".
- Formularios: el "+" de la Estructura trae bloques listos: departamento, provincia y distrito; provincia y distrito de Lima; región y país; el listado de personas del hogar y una sección por cada persona con su nombre y edad. Una repetición puede dar una vuelta por cada opción de una lista o solo por las filas del listado que cumplen una condición.
- Formularios: "Probar esta pregunta" lleva a Probar en esa pregunta; una sección se abre con un clic; los filtros dejan fuera las opciones ya marcadas o filtran por el inicio del código, y Probar recorre repeticiones anidadas y evalúa más funciones.
- Monitoreo: la duración de cada encuesta de Kobo se mide con su registro de auditoría, por encuestador y por sección. Avance rotula "Por recalcular" un corte con cambios sin recalcular, y el PDF de avance de aulas mide el avance contra lo cubierto de la cuota.
- Material de campo: el correo tiene "Siempre reciben" y grupo de control con su propio sorteo, y la hoja de conteo territorial funciona por zona o sede.
- Gráficos e Indicadores: la cifra destacada se elige de un indicador, el margen de error usa el n efectivo de Kish y la plantilla ACNUR incluye las selecciones múltiples del grupo que se repite, con los ceros a escala.
- Instalación en macOS: Prosecnur usa su propio R 4.5 junto al R que ya esté instalado, sin cambiar la versión por defecto. El primer arranque ya no se detiene en una Mac con R 4.6 o sin XQuartz.

Los instalables salen sin firma de distribución: SmartScreen advierte en Windows. En macOS la app lleva firma ad-hoc, Gatekeeper dice que no pudo verificarla y se abre desde Ajustes del Sistema, Privacidad y seguridad, "Abrir de todos modos". Windows conserva su actualizador automático; macOS se actualiza descargando el DMG.
