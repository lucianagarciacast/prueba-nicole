# EGW Gestión de consultoría — PWA

Prototipo instalable y adaptable a computadora o celular para organizar citas, clientes y trabajos. No requiere dependencias externas para ejecutar la aplicación.

## Funciones incluidas

- Registro, edición, búsqueda y eliminación de clientes.
- Registro, edición, búsqueda y cancelación de citas.
- Prevención de citas que se superponen, considerando la duración elegida.
- Registro de trabajos, insumos, observaciones y estado.
- Panel con citas próximas, actividad del día, clientes y trabajos pendientes.
- Funcionamiento offline después de abrir la aplicación al menos una vez en el navegador.
- Exportación e importación manual de un archivo de respaldo JSON.
- Aviso de cita 15 minutos antes mientras la aplicación permanece abierta y el navegador permite notificaciones.

## Ejecutar en Windows

1. Descargá y extraé `consultoria-pwa.zip`.
2. Abrí la carpeta extraída en el Explorador de archivos.
3. En la barra de dirección de la carpeta, escribí `cmd` y presioná Enter.
4. Ejecutá `python -m http.server 8000`.
5. Abrí `http://localhost:8000` en Chrome o Edge.
6. Para instalarla, usá el botón de instalación que muestra el navegador en la barra de direcciones o el menú del navegador.

No abras `index.html` con doble clic para probar la instalación: los service workers de PWA requieren `localhost` o un sitio HTTPS.

## Almacenamiento y límites de esta versión

Los datos se guardan en el almacenamiento local del navegador y dispositivo. Esta versión funciona sin conexión, pero **no sincroniza automáticamente con Google ni con otro dispositivo**. Para habilitar esa función se debe seleccionar y configurar un servicio de backend o base de datos, definir permisos y credenciales, y probar los conflictos de sincronización.

Los recordatorios del navegador funcionan mientras la aplicación está abierta. Para recibir notificaciones con la aplicación cerrada se necesita un servicio push con servidor.

No incluye inicio de sesión ni múltiples usuarios. Está preparada como prototipo individual de gestión local.

## Respaldo

Desde **Datos y respaldo** descargá un archivo JSON. Conservá una copia fuera del dispositivo. Al importar, la aplicación reemplaza los datos locales actuales con los del archivo seleccionado.

## Alcance

Esta versión cubre el proceso de consultoría: clientes, citas y registro de trabajos e insumos. No incluye compras de mercaderías, control de stock, facturación fiscal ni generación de informes formales.
