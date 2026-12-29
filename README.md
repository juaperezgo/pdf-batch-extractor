# PDF Batch Extractor — v0.7.0

Aplicación web estática, en español. No envía PDF a un servidor. Los documentos se procesan en el navegador. La versión inicial usa PDF.js 4.10.38 desde jsDelivr si no se instala localmente; JSZip viene incluido. No contiene datos de los proyectos originales.

## Probar en Windows
1. Extrae todo el ZIP en una carpeta.
2. Si tienes Python 3, ejecuta `iniciar.bat` (o abre una terminal en la carpeta y ejecuta `py -m http.server 8765 --bind 127.0.0.1`).
3. Abre http://localhost:8765 en Chrome o Edge. Si abre antes de arrancar el servidor, recarga.
4. Mantén la terminal abierta. Para detenerla, Ctrl+C.

No abras index.html directamente con doble clic: los módulos y workers necesitan un servidor HTTP. Python solo sirve archivos estáticos; no procesa los PDF. Una vez publicada, el usuario final no necesita Python ni Node.js.

## Novedades v0.2
- Tema azul oscuro, botones con bordes neón y panel de vista previa debajo del visor.
- El recorte, los campos de texto y el nombre se actualizan al mover regiones, cambiar de página o modificar el patrón. La miniatura utiliza el render de referencia; la exportación conserva la resolución seleccionada.
- Para actualizar v0.1, reemplaza index.html, style.css y app.js (conserva vendor/ si existe). Recarga el navegador con Ctrl+F5.

## Uso
- Carga varios PDF; elige el documento y la página de referencia.
- Selecciona Área de recorte (rojo), ajusta con ratón o porcentajes. Arrastra desde fuera del rectángulo para dibujar uno nuevo; desde dentro para mover; desde esquinas para redimensionar.
- Selecciona Texto 1 y Texto 2 y ajusta los recuadros a las palabras o filas deseadas del cajetín. Añade o elimina campos según el documento. Los valores iniciales son orientativos, no una plantilla validada.
- Configura el patrón `{pdf} - {texto1} - {texto2}`. Puedes usar `{pagina}` o texto literal. Para documentos sin texto seleccionable, usa `{pdf} - {pagina}`. No incluye OCR.
- Pulsa Revisar nombres y recortes. Comprueba todos los resultados; edita los nombres en las cajas si es necesario (sin extensión). Cambiar regiones, formato o patrón invalida esa revisión.
- Elige resolución y formato y pulsa Exportar ZIP. Nombres duplicados reciben sufijos. Si cancelas, puede generarse un ZIP parcial.

## Instalar dependencias locales (opcional, recomendado antes de publicación corporativa)
Con Node.js y conexión a internet: `npm install`, luego `npm run setup`. Esto copia PDF.js, el worker, mapas y fuentes estándar a vendor/. Conserva estos archivos junto a la aplicación. Se puede ejecutar desde el servidor local sin conexión cuando los recursos estén instalados. Conserva el archivo package-lock.json para reproducir la instalación. No subas node_modules a tu repositorio. La versión CDN requiere internet y confía en un tercero para servir código; no utilizar documentos confidenciales hasta revisar y aprobar las dependencias locales y las políticas de la empresa.

## Archivos
- index.html: estructura
- style.css: estilos
- app.js: regiones, extracción de texto, renderizado, exportación
- jszip.min.js: biblioteca ZIP
- package.json y setup.mjs: instalación opcional de PDF.js local
- iniciar.bat: prueba local Windows

## Limitaciones / pruebas pendientes
- Las coordenadas relativas se aplican a toda la corrida; páginas con diferente layout, orientación o márgenes requieren validación. El aviso de dimensiones no detecta desplazamientos de cajetín. Los PDF B-B' de ejemplo tienen variaciones de posición entre páginas.
- La extracción de texto estima la posición de cada palabra dentro de los bloques PDF.js y selecciona por su centro y los ordena por filas: revisar especialmente textos rotados, fragmentados o escaneados.
- DPI define la cantidad de píxeles renderizados respecto al tamaño físico del PDF; el navegador puede guardar metadatos de 96 DPI. No se garantiza el valor de metadatos.
- El ZIP se arma en RAM; lotes grandes o resoluciones de 600 DPI pueden requerir dividir la corrida. No hay límite universal de cantidad de archivos.
- PDF cifrados o dañados pueden no abrirse; se notifican los errores.
- Esta versión no está validada de extremo a extremo con PDF.js: el entorno de desarrollo no pudo descargar la dependencia. Se comprobó la sintaxis JS. Antes de usar en producción, ejecutar una prueba con B-B' y luego con varios perfiles, verificar 12 resultados, nombres, ejes y ZIP.

## Publicación futura
Los archivos estáticos pueden desplegarse en un alojamiento compatible con módulos JavaScript y workers. Para una prueba personal, GitHub Pages es una posibilidad; revisar las condiciones y la política corporativa antes de publicar. No se necesita base de datos ni API. Mantener versiones fijadas y actualizar tras probar.

## v0.3
Se elimina el subtítulo superior y se añade el crédito de autor. El motor de extracción no cambia.

## v0.4.1
- Exportación por carpetas (predeterminada) o directamente en la raíz del ZIP; ambas exportan todas las páginas. Para planos de una página, usa sin subcarpetas y patrón `{pdf}`.
- Límite de nombre de 40–240 caracteres incluyendo extensión (120 por defecto). Si se excede, conserva inicio y final con identificador intermedio. Los duplicados respetan el límite, incluso entre PDF en modo plano. Las carpetas se limitan a 80 caracteres. No garantiza rutas válidas en destinos profundos.
- Selección parcial por palabras estimadas: no es OCR ni garantiza precisión para fuentes especiales o texto rotado.
- Actualización: sustituye index.html, app.js y style.css de tu repositorio; conserva vendor/ y las librerías existentes.
- Prueba antes de publicar: dos PDF de una página con mismo nombre generado, un PDF multipágina, límite corto y selección parcial del rótulo.

## v0.5 — exportación en segundo plano

- Exportar ZIP utiliza un Worker de módulo con OffscreenCanvas, PDF.js local y JSZip. Puede seguir trabajando al cambiar de pestaña, sujeto a suspensión del navegador. No cerrar la pestaña ni suspender el equipo.
- El ZIP queda disponible mediante Descargar ZIP generado incluso si se termina en otra pestaña. Notificaciones opcionales, sujetas a permisos. El título muestra el porcentaje y el panel estima el tiempo restante.
- Modo compatible: conserva el motor anterior para PDF con filtros SVG especiales o navegadores no compatibles; puede requerir mantener visible la pestaña. En caso de errores se muestra el detalle y se conservan los recortes exitosos.
- La detección parcial por palabras usa el mismo módulo text-regions.js para ambas rutas y para la vista previa. Las posiciones dentro de un bloque son estimaciones tipográficas; no es OCR ni selección exacta de caracteres.
- Publicación: sustituir index.html, app.js, style.css y añadir text-regions.js y export.worker.js en la raíz. La carpeta vendor incluida está preparada con PDF.js 4.10.38. No publicar node_modules ni PDF de prueba.
- No se ha podido validar el renderizado en navegador en el entorno de desarrollo (política bloquea localhost). Validar con PDF de prueba y otra pestaña antes de desplegar en producción.

## v0.5.1 — actualización visual
- Interruptor de notificaciones alineado, botones jerarquizados y menú de herramientas animado.
- El botón del compilador FS abre una descripción del futuro módulo; aún no reconoce FS ni exporta tablas.
- El motor PDF, el reconocimiento de texto parcial y los dos modos de exportación no cambian.
- Si actualizas desde v0.5, sustituye index.html, style.css y añade interface.js en la raíz. Actualiza opcionalmente README.md, package.json y package-lock.json.


## v0.6.0 — piloto del compilador de FS

- Abrir desde el menú de herramientas o al final del extractor. Reutilizar los PDF seleccionados en el extractor o cargar otros directamente.
- Por defecto se analiza la página completa; opcionalmente limitar al marco cuando se reutilizan los PDF del extractor.
- El motor renderiza la página y contrasta cada texto numérico decimal seleccionable con los píxeles de su posición: tinta verde, fondo claro y evidencia de bordes oscuros. Se elige exclusivamente el menor candidato verde en recuadro; los recuadros negros o rojos no se usan.
- Cada página se presenta con una figura de respaldo y una ampliación del candidato. Se identifican perfil, zona, condición, escenario y año a partir de rótulos habituales de Slide. Los campos y el FS se pueden editar.
- Confirmar cada fila después de la revisión. La confirmación masiva (con aviso) solo incluye detecciones únicas que no hayan sido editadas. Las páginas sin detección, con detecciones múltiples o con valores corregidos requieren confirmación individual.
- La tabla por escenarios agrupa perfil/tramo, zona y año; permite ordenar por condición o escenario y mover cada columna con flechas. Coincidencias repetidas para la misma celda se muestran como conflicto: no se consolidan automáticamente.
- Exporta un Excel .xlsx con dos hojas: Por escenarios y Resultados confirmados. Los FS individuales se guardan como números. Las filas pendientes se excluyen; los conflictos se muestran textualmente.
- No se envían PDFs ni imágenes a servidores; usa PDF.js local y JSZip. No utiliza API de IA ni dependencias nuevas. El OCR de PDFs escaneados o imágenes sin texto seleccionable aún no está incluido; se deja el campo vacío para revisión manual. El algoritmo es heurístico y debe validarse visualmente antes de utilizar los datos en análisis técnicos.
- Pruebas de reconocimiento: 14 páginas reales de dos PDF de Slide, comparadas con el color y texto original; 14 coincidencias. Caso sintético: dos verdes en recuadro, números negros/rojos y un verde sin recuadro, se eligió el menor verde válido; otra página sin verde produjo ningún candidato. Se comprobó la estructura de salida XLSX con un lector de Excel. Falta validación de extremo a extremo en Chrome/Edge; probar localmente antes de publicar.
- Publicación: actualiza index.html, style.css, interface.js, app.js y añade fs-core.js, fs-ui.js y fs-xlsx.js; conserva export.worker.js, text-regions.js, JSZip y vendor/ de v0.5.1. No se incluyen los PDF de las pruebas.


## v0.7.0 — tabla dinámica y compilación automática

- Se elimina la confirmación individual. Cada página detectada se incorpora automáticamente. Las páginas halladas sin FS se incluyen con un campo vacío; los errores de archivo se registran como un resultado sin página.
- El área principal es ahora la tabla dinámica; los resultados individuales y la figura se consultan opcionalmente en un panel plegable. La evidencia se renderiza bajo demanda para ahorrar memoria en lotes grandes.
- Arrastra los cinco campos entre Filas, Columnas y Sin agrupar; cambia la prioridad por orden vertical. También se puede usar el selector Mover y las flechas de prioridad con ratón, teclado o pantalla táctil. Restablecer recupera la disposición inicial.
- Predeterminado: Filas = Perfil/tramo, Zona, Año; Columnas = Condición, Escenario. Solo se crean hojas de encabezado para combinaciones observadas, no un producto cartesiano de escenarios. Los encabezados y etiquetas de fila se combinan por jerarquía.
- Las celdas que agrupan varias páginas usan el mínimo FS disponible y muestran el número de análisis. El color azul indica agrupación; el ámbar indica alguna página sin detección. Una combinación sin resultados se representa con un guion. Si todos los FS de una celda faltan, se deja vacía en Excel.
- Excel incluye Por escenarios con los mismos encabezados combinados y Resultados individuales con todas las páginas. Las fórmulas de la primera hoja enlazan con los FS de la segunda, de modo que editar un FS numérico en el detalle recalcula su mínimo. Cambiar los campos de agrupación de un registro en Excel no reorganiza la tabla, y para grupos excepcionalmente grandes con fórmulas superiores al límite de Excel se exporta un valor estático. No es una tabla dinámica nativa de Excel; la configuración dinámica está en la aplicación.
- Reconocimiento original sin cambios: PDF vectoriales, no OCR de imágenes rasterizadas. Los valores sin detección deben completarse manualmente.
- Actualización: conserva vendor/, JSZip, text-regions.js y export.worker.js; reemplaza index.html, style.css, fs-ui.js, fs-xlsx.js, añade fs-pivot.js. app.js y interface.js se incluyen sin cambios funcionales. No se incluyen documentos de prueba. 
- Pruebas: lógica de agrupación de dos y tres niveles, inversión de jerarquía, omisión de campos, total, faltantes y mínimos; apertura del Excel con lector OOXML y comprobación de encabezados combinados, fórmulas, valores y estilos. No se ha comprobado la interfaz en un navegador real en este entorno.

## v0.8.0 — campos configurables en el compilador de FS
- Las etiquetas fijas se reemplazan por campos definidos por el usuario (nombre y recuadro), hasta 12. Se pueden copiar las regiones de texto del extractor. PDF y Página están siempre disponibles para agrupar.
- Cambiar campos vuelve a leer el texto guardado sin repetir la detección de FS; las correcciones manuales se conservan.
- Publicación: actualiza index.html, style.css, app.js, fs-ui.js, fs-pivot.js y añade fs-fields.js. Pendiente de prueba en navegador.
