# Historial móvil y tarjetas individuales

## Instalación y ejecución

El frontend usa npm, Angular 22.2.5, Ionic 9.0.11, Capacitor 8.6.2 y TypeScript 6.0.3. Android es la plataforma nativa configurada. En esta versión web se conserva la consulta HTTP existente.

Desde el backend, preparar una **base de pruebas** con el esquema operativo de energía y gas. Comprobar primero que existen recibo, consumo, recibogas y consumogas y que ambas cabeceras incluyen borrado. El volcado antiguo de Documentación carece de esta columna para gas. Pausar las escrituras durante la instalación inicial del registro de cambios. La migración se aplica una sola vez y requiere tablas InnoDB y permisos para crear tablas y leer, insertar y actualizar filas.

```sh
npm ci
mysql -h "$DB_HOST" -u "$DB_USER" -p "$DB_NAME" < sql/historial.sql
node index.js
```

Configurar en el entorno del backend DB_HOST, DB_USER, DB_PASS, DB_NAME y APP_API_KEY. En el frontend configurar API_URL con la URL accesible desde el dispositivo, incluido /api, y API_KEY con la clave correspondiente. Usar HTTPS en el dispositivo. Desde el frontend ejecutar:

```sh
npm ci
npm start
```

Para Android, desde el frontend y con SDK Android 36 y JDK 21:

```sh
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
./gradlew installDebug
```

Desde el frontend se ejecutan `npm test -- --watch=false` y `npm run lint`. Desde el backend, `bash test/historial.sh` prueba el registro incremental y HTTP con MariaDB local temporal sin conexión a una base del proyecto. Requiere el cliente, el daemon y mariadb-install-db.

## Captura

El detalle histórico habilita una acción en cada tarjeta del componente de resultados. El botón amplía su área de pulsación sobre la tarjeta y queda excluido de la captura. El servicio importa html2canvas al pulsar, espera las fuentes y limita el resultado a cuatro millones de píxeles, 4096 píxeles por lado y escala máxima de dos. Comparte el PNG desde la caché privada mediante Filesystem y Share. Los archivos de más de 24 horas se limpian en operaciones posteriores. Web usa Web Share con archivos cuando existe activación del usuario o descarga el PNG. La compartición depende exclusivamente de los datos ya renderizados.

## Persistencia y sincronización

La base SQLite versión 1 se identifica por una huella SHA-256 del origen configurado y la clave de la aplicación. La autenticación existente es por clave compartida y carece de sesiones individuales. El almacenamiento privado utiliza SQLite sin cifrado adicional. Evaluar el cifrado con custodia de claves antes de distribuir la aplicación en dispositivos compartidos. El proyecto Android local permite copias de seguridad del sistema.

La clave primaria compuesta de servicio e identificador distingue un recibo de gas y uno de energía con el mismo número. Solo se leen fecha, identificador y total al abrir un listado. El JSON de detalle conserva la respuesta existente, incluidas las cantidades y totales proporcionados por el backend. La primera descarga guarda el detalle de todos los recibos en lotes. La consulta web sigue funcionando sin inicializar plugins nativos.

El endpoint protegido GET /api/historial/cambios?cursor=0 devuelve cambios ordenados con tipo, recibo, eliminado y cursor decimal en texto, y el indicador mas. La revisión se asigna bajo el bloqueo de una fila InnoDB en la misma transacción de origen. Cada recibo conserva su última revisión incluso después de la baja. El cursor es exclusivo, abarca ambos servicios y es válido para esa instalación del registro de cambios. Conservar las tablas de seguimiento junto con los datos en respaldos y restauraciones. Una restauración divergente o la recreación del registro requiere una reconciliación controlada antes de reanudar clientes existentes.

Cada página contiene hasta 50 recibos modificados. El móvil obtiene sus detalles con los endpoints existentes, con un máximo de dos lecturas HTTP de detalle simultáneas. La transacción SQLite incluye altas, modificaciones, bajas y cursor. Una descarga incompleta conserva el último lote confirmado. Las vistas reciben una notificación después de la confirmación. La frescura es de cinco minutos. Entrada a la vista y regreso a primer plano comprueban la frescura. Reconexión, actualización manual y guardado confirmado pueden forzarla. Los fallos se pueden reintentar desde la pantalla.

Las etiquetas históricas proceden de los JOIN existentes. La copia local conserva el nombre descargado hasta que el recibo cambia. El servidor puede devolver nombres actuales al descargar un recibo por primera vez o tras su modificación. Los controladores registran el cambio dentro de la transacción de cada recibo.

## Verificación manual en una base de pruebas

1. Preparar un recibo de cada servicio con dos apartamentos, importes distinguibles y un nombre largo. Guardar una referencia de los valores mostrados por el backend.
2. Abrir el historial con conexión, esperar a que termine la actualización y comprobar listados, detalles, totales y orden. Abrir varias veces durante cinco minutos y comprobar que no se repite la descarga.
3. Presionar cada tarjeta de ambos servicios, escoger un visor o destino local y comparar el PNG con la tarjeta seleccionada. Verificar que el resumen, las otras tarjetas y el botón quedan fuera. Cancelar una vez y repetir con pulsaciones rápidas.
4. Cerrar completamente la aplicación, activar modo avión y volver a abrirla. Consultar ambos listados y detalles. Compartir una tarjeta desde el detalle offline y comprobar el archivo recibido.
5. Desde otro cliente conectado a la base de pruebas crear un recibo con la API existente. Recuperar la conexión en el dispositivo, actualizar y verificar una sola aparición. Repetir con una edición y una baja. Interrumpir una descarga y comprobar que siguen disponibles los datos confirmados.
6. En una instalación de prueba vacía iniciar sin conexión y comprobar el aviso de datos pendientes. Probar una clave de prueba distinta y verificar el aislamiento de archivos de base de datos.
7. Para la limpieza de PNG, utilizar archivos de prueba de más de 24 horas en cache/tarjetas y compartir de nuevo. Comprobar que solo se eliminan los vencidos. Revisar menús, cálculos y administración de apartamentos e inquilinos con los mismos datos de referencia.

## Criterios de aceptación

El estado móvil requiere evidencia de ejecución en Android. La compilación del APK y las pruebas con dobles cubren solo una parte de ese flujo.

| Criterio | Estado |
|---|---|
| Es posible compartir individualmente una tarjeta de consumo de gas. | Pendiente de verificación |
| Es posible compartir individualmente una tarjeta de consumo de energía. | Pendiente de verificación |
| La imagen contiene exclusivamente la tarjeta seleccionada. | Cumplido |
| Los datos y valores coinciden con la información original. | Pendiente de verificación |
| La imagen conserva una apariencia legible y consistente. | Pendiente de verificación |
| El menú nativo recibe un archivo PNG válido. | Pendiente de verificación |
| La generación funciona sin conexión a internet. | Pendiente de verificación |
| html2canvas se carga únicamente cuando se necesita. | Cumplido |
| No se ejecutan capturas simultáneas innecesarias. | Cumplido |
| Los archivos temporales se gestionan correctamente. | Pendiente de verificación |
| Los errores y cancelaciones no afectan la estabilidad de la aplicación. | Pendiente de verificación |
| No se modifica innecesariamente el diseño existente. | Pendiente de verificación |
| Los historiales de gas se almacenan en SQLite. | Pendiente de verificación |
| Los historiales de energía se almacenan en SQLite. | Pendiente de verificación |
| Los detalles de los registros descargados están disponibles offline. | Pendiente de verificación |
| Los datos persisten después de cerrar la aplicación. | Pendiente de verificación |
| Los historiales locales se muestran sin esperar al backend. | Cumplido |
| Los registros nuevos se descargan durante la siguiente sincronización aplicable. | Pendiente de verificación |
| Los registros modificados se actualizan correctamente. | Pendiente de verificación |
| Las eliminaciones del servidor se reflejan cuando corresponda. | Pendiente de verificación |
| No se generan registros duplicados. | Cumplido |
| Las sincronizaciones posteriores descargan únicamente los cambios necesarios, salvo recuperaciones justificadas. | Cumplido |
| Los errores de red no eliminan información local válida. | Cumplido |
| La interfaz se actualiza después de una sincronización exitosa. | Pendiente de verificación |
| La actualización manual funciona correctamente. | Pendiente de verificación |
| No se realizan peticiones constantes e innecesarias. | Cumplido |
| Los cursores y datos locales permanecen consistentes ante fallos. | Pendiente de verificación |
| No se exponen registros de otras cuentas. | Pendiente de verificación |
| Las funcionalidades existentes conservan su comportamiento. | Pendiente de verificación |
| No se modifican las fórmulas de cálculo. | Cumplido |
| No se alteran los valores históricos. | Cumplido |
| No se introducen cambios incompatibles en el backend. | Cumplido |
| No se introducen nuevos errores de compilación. | Cumplido |
| No se introducen nuevas regresiones detectables en las pruebas. | Cumplido |
| Las dependencias añadidas son compatibles con el proyecto. | Cumplido |
| La arquitectura existente se respeta. | Cumplido |
| Los cambios realizados se encuentran documentados. | Cumplido |

## Resultados de verificación

| Verificación | Resultado observado |
|---|---|
| Angular y Vitest | Compilación correcta. Cinco pruebas iniciales y nueve pruebas finales aprobadas. |
| Lint | 56 errores en la línea base y 56 al finalizar. |
| Chrome headless con dos recibos sintéticos | Cuatro PNG decodificados. Gas 696 × 554 px y energía 696 × 894 px. Se verificaron los textos dibujados, los totales y la exclusión del otro apartamento y del control de compartir. |
| SQLite en disco con el SQL del servicio | Inicialización repetida, reapertura, actualización, baja y rollback preservando el cursor verificados. |
| MariaDB temporal y Express | Carga inicial, modificaciones y baja lógica, rollback, autenticación 401, cursor inválido 400, 66 cambios en dos páginas y consulta sin cambios verificados. |
| Capacitor y Android | Plugins sincronizados y APK debug compilado con JDK 21. El emulador terminó con señal 11 en dos intentos antes de la prueba de interfaz. La recepción en otra app, el modo avión y la reapertura en Android requieren verificación manual. |
| Tamaño inicial en compilaciones comparables | 636,90 kB antes y 640,92 kB después. html2canvas se entrega en un fragmento diferido de 201,15 kB. Los tiempos de captura y el uso de memoria en Android quedan pendientes de medición. |

### Primera descarga con un backend anterior

Si la ruta de cambios devuelve HTTP 404 o 503 antes de la primera sincronización, el cliente intenta descargar los listados y detalles con los endpoints existentes. Los lotes confirmados se pueden consultar offline. El cursor permanece en cero y la aplicación indica que el servidor tiene pendiente la sincronización incremental. Al habilitarse el endpoint, el móvil reconcilia los recibos importados con el primer recorrido completo del registro de cambios. La aplicación conserva el manejo de errores de red y de acceso para las respuestas 0, 401 y 403.
