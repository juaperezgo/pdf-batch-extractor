# PDF Batch Extractor — v0.4.1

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
