****# Funcionalidades

## Recuperar la contraseña

En el ingreso de participantes o del equipo, elegí **¿Olvidaste tu contraseña?** e ingresá el email con el que iniciás sesión. El correo contiene un código de 8 dígitos que vence a los 15 minutos y se puede usar una sola vez. Ingresá el código y una nueva contraseña para volver a iniciar sesión. El cambio invalida las sesiones anteriores.

La recuperación usa la misma configuración de Resend que los [correos de inscripción](#enviar-correos-de-inscripción). En cada deployment de Convex, configurá `SITE_URL` con la URL del sitio y usá un remitente verificado en `EMAIL_FROM`, una clave de envío en `RESEND_API_KEY` y `EMAIL_TEST_MODE=false` para que lleguen correos a direcciones reales. La demo local no envía correos.

## Verificar el email de la cuenta

Al crear una cuenta de participante enviamos un enlace a su email. Al abrirlo, la cuenta queda **verificada**. El enlace funciona sin iniciar sesión, vence a las 24 horas y se puede usar una sola vez. Cada correo nuevo invalida los enlaces anteriores. La recuperación de contraseña también verifica la dirección, porque el código llega a ese email.

- **Mi cuenta** indica si el email está verificado. Mientras no lo esté, permite **reenviar el correo**: uno por minuto y hasta cinco por hora por cuenta, contando el de la creación.
- Un enlace vencido, ya usado o reemplazado muestra el motivo y permite pedir otro correo. Sin sesión, indica que hay que ingresar para pedirlo.
- **Mis datos → Email de la cuenta** permite cambiar el email con el que se ingresa. Pide la contraseña actual y envía un enlace a la nueva dirección. Hasta que se abre, la cuenta sigue ingresando con el email anterior; el cambio se puede reenviar o cancelar. Si otra cuenta empezó a usar esa dirección, el cambio no se aplica.
- En `/admin`, el detalle de una inscripción hecha con cuenta muestra el email de la cuenta y si está verificado.

El email de la cuenta es también el de contacto: las inscripciones hechas con la cuenta usan siempre ese email (el formulario lo muestra sin poder editarlo) y los correos de inscripción llegan ahí. Las inscripciones anteriores conservan el email con el que se enviaron.

**Qué requiere un email verificado:** solo el cambio de email de la cuenta, que se aplica recién al verificar la nueva dirección. La verificación no bloquea el ingreso, las inscripciones, los datos personales ni los barrios: cualquiera puede inscribirse sin cuenta, así que exigirla para inscribirse no agregaría seguridad. Una cuenta verificada tampoco reclama inscripciones hechas sin cuenta con su email.

Usa la misma configuración que la [recuperación de contraseña](#recuperar-la-contraseña): `SITE_URL` arma el enlace (`/account/verify`). Sin esa configuración la cuenta se crea igual, sin enviar el correo. Solo se guarda un hash SHA-256 de cada enlace, en la tabla `emailVerifications`. La demo local no envía correos ni muestra la verificación.

## Barrios

Cada ciclo de ediciones (por ejemplo, 2025–2027) trabaja en un grupo de barrios. La plataforma lo modela así:

- **Edición**: lleva el año del Manos a la Obra de enero. Las visitas diagnóstico de agosto a diciembre preparan el enero siguiente, así que pertenecen a la edición siguiente (las visitas de octubre de 2026 son de la edición 2027). La regla está en `editionOf` (`src/zones.ts`).
- **Ciclo**: un rango de ediciones con su propio grupo de barrios. No está fijo en tres años ni en tres barrios.
- **Asignación**: el barrio de una persona en un ciclo, desde una edición en adelante. La persona puede elegir un barrio la primera vez en el ciclo; queda **pendiente** hasta que el equipo la confirma o asigna otro. Si no elige, el equipo le asigna uno. Después de la confirmación sigue en el mismo barrio durante todo el ciclo, aunque no participe un año.
- **Cambios**: el equipo puede mover a alguien desde una edición; las ediciones anteriores conservan el barrio al que fue.
- **Historial por edición**: se arma con las ediciones en las que la cuenta tiene inscripciones y el barrio vigente en cada una. Un año sin inscripciones no aparece. Para ediciones anteriores a la plataforma, cada persona puede agregar el año y el barrio; el equipo los ve como «informados por la persona».

El equipo confirma, asigna o cambia barrios desde el detalle de cada inscripción en `/admin`. Todavía no hay un panel para cargar ciclos ni para repartir a muchas personas a la vez; se usarán las mismas tablas y la misma acción `zones:assign`. Mientras tanto, cargá cada ciclo con acceso de desarrollador:

```bash
npx convex run zones:createCycle '{"startYear":2025,"endYear":2027,"zones":["Barrio A","Barrio B","Barrio C"]}'
```

Usá `--prod` para producción y reemplazá los nombres por los barrios reales. Los ciclos no pueden superponerse. Sin un ciclo cargado para la edición actual, la cuenta indica que los barrios todavía no están disponibles.

### Barrios para el historial

En **Mi cuenta → Mis datos → Barrio**, elegí **Agregar una edición anterior**. El selector muestra los barrios registrados para ese año agrupados por su ciclo. **Otro barrio** permite cargar un nombre que no figure en el catálogo.

| Ciclo     | Barrios                                                                                                    |
| --------- | ---------------------------------------------------------------------------------------------------------- |
| 2011–2013 | La Ribera, Villa Gobernador Gálvez                                                                         |
| 2013–2015 | Carmen del Sauce                                                                                           |
| 2014–2016 | 9 de Julio, Villa Constitución                                                                             |
| 2016–2018 | La Costa, Fighiera                                                                                         |
| 2017–2018 | Unión, Villa Constitución                                                                                  |
| 2019–2022 | Camino Muerto y Espinillo, Granadero Baigorria. Batallán, Capitán Bermúdez. Granaderos, Fray Luis Beltrán. |
| 2023–2025 | San José, La Usina y 2 de Abril, Cañada de Gómez                                                           |
| 2026–2028 | Tablada, Tío Rolo y Triángulo, Rosario                                                                     |

Los rangos del catálogo pueden superponerse porque hubo ciclos que avanzaron en paralelo. Las fichas rosarinas confirman el inicio en 2026 y la continuidad en 2027. El cierre en 2028 corresponde al ciclo configurado en desarrollo. [Índice de barrios del sitio anterior](https://www.morosario.com.ar/index.php?action=portal/showSection&id_section=143&mnuId_parent=2) · [Ficha de Tablada](https://www.morosario.com.ar/contenidos/2025/09/23/Editorial_2947.php).

Para cargar el catálogo en una base vacía, importá `src/historicalZoneCycles.json` en la tabla `historicalZoneCycles`.

```bash
npx convex import --table historicalZoneCycles src/historicalZoneCycles.json
```

La función de inventarios agrega la tabla `inventories` y las operaciones privadas `inventories:listAdmin`, `inventories:save` e `inventories:remove`. Desplegá también estos cambios de backend antes de publicar el frontend. No requiere migrar actividades ni inscripciones existentes. La demo conserva sus datos anteriores y empieza con una lista de inventarios vacía.

## Ficha de participante

Cada inscripción pide una **ficha** con los datos que se repiten en todas las actividades. Así, quien tiene cuenta no vuelve a completarlos y el equipo no tiene que agregarlos como preguntas. El formulario se divide en pasos:

1. **Tus datos**:
   - Obligatorios: nombre, email, teléfono, DNI, fecha de nacimiento (`dd/mm/aaaa`) y contacto de emergencia (nombre, vínculo y teléfono).
   - Opcionales: restricción alimentaria, estado académico (estudiante, recibido/a o no estudio), carrera o profesión, facultad o institución y cómo conoció el Manos.
   - Solo para quien no tiene cuenta: si participó en un Manos a la Obra anterior y, en ese caso, la última edición y el barrio.
2. **La actividad**: las preguntas propias de la actividad. Este paso no aparece si la actividad no tiene preguntas.
3. **Confirmar**: muestra el resumen de la ficha y pide los documentos opcionales y la autorización para guardar los datos.

Cada paso se valida antes de avanzar, y volver atrás conserva lo completado.

**Con cuenta.** La ficha se completa con los datos de la cuenta. Si está completa, el formulario empieza en el resumen; **Editar** vuelve a mostrar los datos. Lo que se envía reemplaza la ficha de la cuenta, incluidos los campos opcionales que se dejen vacíos. Un reintento para la misma actividad no crea otra inscripción, pero sí actualiza la ficha.

**Sin cuenta.** Nunca se completan datos a partir del email, porque no está verificado.

En el último paso, la persona puede marcar **Guardar mis datos en una cuenta** y elegir **Crear una cuenta** o **Ya tengo una cuenta**, en los dos casos con el email de su ficha y una contraseña. Primero se inicia la sesión y después se envía la inscripción, que queda vinculada a la cuenta. La ficha se guarda en la cuenta, y la edición anterior informada se suma al historial de barrios como «informada por la persona». En la próxima actividad, esa persona solo revisa su ficha. Si la inscripción falla después de crear la cuenta, la sesión queda iniciada y el reintento solo envía la inscripción.

**Copia de la ficha.** Cada inscripción guarda una copia de la ficha tal como se envió. Si la persona cambia su ficha después, sus inscripciones anteriores no se modifican. Las inscripciones anteriores a la ficha no tienen copia: si se hicieron con cuenta, el panel muestra los datos actuales de esa cuenta.

El correo de inscripción no incluye la ficha. Solo usa el nombre, el email, el teléfono, las respuestas y los documentos.

### Ver la ficha en el panel

En **Ver inscripciones → Ver respuestas**, el detalle muestra la ficha de esa inscripción, con la edad que la persona tiene el día de la actividad. **Exportar CSV** suma estas columnas:

- DNI;
- fecha de nacimiento y edad;
- restricción alimentaria;
- contacto de emergencia;
- estado académico;
- carrera;
- facultad;
- cómo conoció el Manos;
- participación anterior informada por la persona.

El buscador también encuentra inscripciones por DNI, con o sin puntos.

**Otras inscripciones** lista las de la misma cuenta, el mismo DNI o el mismo email, y muestra la coincidencia más fuerte en ese orden. Solo la cuenta identifica con certeza a la persona: el DNI y el email los escribe cada uno y no se verifican, por lo que esas coincidencias son orientativas. Las coincidencias por DNI nunca bloquean una inscripción. Los duplicados dentro de una misma actividad se siguen controlando por email.

Al crear o editar una actividad, **El formulario** muestra los datos que ya pide la ficha. Si una pregunta parece repetir alguno (por ejemplo, «¿Sos celíaco/a?»), aparece un aviso debajo. El aviso no impide guardarla.

### Desplegar la ficha

Desplegá el backend antes del frontend. Los cambios no requieren migración:

- `registrations` agrega el campo opcional `participant` (la copia de la ficha) y el índice `by_dni`.
- `profiles` agrega los campos de la ficha.
- Los perfiles que tienen el campo anterior `graduated` se leen como estado académico: recibido/a o estudiante.

Al desplegar, tené en cuenta lo siguiente:

- **Formularios abiertos antes del despliegue.** Envían la inscripción sin ficha, y el servidor la rechaza con «El formulario cambió. Volvé a abrirlo.». La persona tiene que recargar la página y completar de nuevo.
- **Actividades que ya recibieron inscripciones.** Sus preguntas quedan fijas. Si alguna pregunta datos que ahora están en la ficha (DNI, alimentación, contacto de emergencia), no se puede quitar, así que las nuevas inscripciones los responden dos veces hasta que la actividad cierre. En las actividades nuevas no agregues esas preguntas.

## Aprobar inscripciones

Al crear o editar una actividad, activá **Requerir aprobación manual** para que las nuevas solicitudes queden pendientes. Tanto las pendientes como las aceptadas reservan cupo; aceptar una solicitud no consume un segundo lugar. Eliminar una inscripción libera su lugar. Cambiar la opción afecta solo a las nuevas solicitudes: las pendientes anteriores necesitan aceptación manual y las aceptadas conservan su estado. Las inscripciones anteriores a esta función se consideran aceptadas.

En **Ver inscripciones**, usá **Estado de inscripción** para filtrar pendientes o aceptadas. Abrí el detalle de una pendiente y elegí **Aceptar inscripción**. La operación está protegida en el servidor y se puede repetir sin afectar el cupo. La confirmación pública explica cuándo se necesita aprobación y conserva el mensaje de que un reintento no reemplaza la inscripción original. Por privacidad, los reintentos informan la política actual de la actividad y no revelan el estado de una inscripción previa para ese email.

Desplegá el backend antes del frontend. Los campos nuevos de configuración y estado son opcionales para conservar actividades e inscripciones existentes; no requieren migración.

## Enviar correos de inscripción

El correo se programa al guardar una inscripción nueva a una actividad, con o sin cuenta y con o sin documentos. Incluye los datos de la actividad y de la inscripción. Si la actividad requiere aprobación manual, al inscribirse llega solo un aviso breve de que la inscripción se recibió y debe ser aceptada; el correo completo, con los datos del formulario, el pago y los contactos, se envía cuando un administrador acepta la inscripción y usa los datos de la actividad y la configuración vigentes en ese momento. Crear una cuenta no genera un correo de bienvenida ni de verificación.

### Editar pagos y contactos

En **Administración → Correos**, elegí la edición y el tipo de actividad. Las visitas de agosto a diciembre usan la edición del Manos a la Obra del enero siguiente. Cada tipo tiene su propia configuración de importes, cuotas, fechas, cuenta bancaria, envío de comprobantes y contactos por WhatsApp o email. Si los campos de pago están vacíos, el correo omite esa sección. El aviso de inscripción recibida no incluye pago ni contactos.

La **Vista previa** muestra la plantilla con los cambios que estés editando. Podés elegir una actividad y ver el correo de inscripción aceptada o el aviso de inscripción recibida. Al guardar, la configuración se aplica a los correos que se encolen desde entonces para el tipo y la edición seleccionados, incluidas las inscripciones pendientes que se acepten después. Los correos ya encolados conservan los datos que tenían al registrarse.

### Configurar el envío

Convex aloja la cola, los reintentos y el webhook mediante el [componente de Resend](https://github.com/get-convex/resend). Configurá estas variables en **Settings → Environment Variables** de cada deployment de Convex.

| Variable                | Uso                                                                                                                                                |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RESEND_API_KEY`        | Clave de Resend con permiso de envío desde el dominio elegido.                                                                                     |
| `EMAIL_FROM`            | Dirección de un dominio verificado para envío en Resend. Acepta `inscripciones@tu-dominio.org` o `Manos a la Obra <inscripciones@tu-dominio.org>`. |
| `EMAIL_REPLY_TO`        | Dirección opcional para recibir respuestas.                                                                                                        |
| `EMAIL_TEST_MODE`       | Usá `false` para enviar a direcciones reales. Cualquier otro valor, incluso si falta, limita los envíos a las direcciones de prueba de Resend.     |
| `RESEND_WEBHOOK_SECRET` | Secreto de firma del webhook de Resend de ese deployment.                                                                                          |

Verificá en Resend el dominio exacto que figura en `EMAIL_FROM` antes de habilitar el envío real. Con el modo de prueba activo podés usar `onboarding@resend.dev` como remitente y `delivered@resend.dev` para simular una entrega. [Dominios de Resend](https://resend.com/docs/dashboard/domains/introduction) · [Pruebas de envío](https://resend.com/docs/dashboard/emails/send-test-emails).

Desplegá el backend antes del frontend. En Resend, suscribí el webhook a los eventos `email.*` y apuntalo al deployment correspondiente, desarrollo en `https://animated-lemming-207.convex.site/resend-webhook` y producción en `https://oceanic-crab-449.convex.site/resend-webhook`. Copiá el secreto de firma a Convex. [Webhooks de Resend](https://resend.com/docs/dashboard/webhooks/introduction).

### Verificar entregas y reintentar

Enviá una inscripción nueva a una actividad de prueba. Con el modo de prueba activo, usá `delivered@resend.dev` como email de la inscripción. Con el envío real habilitado, usá una dirección que controles. En **Ver inscripciones → Ver respuestas → Correo de inscripción**, el webhook actualiza el estado a **Entregado** cuando Resend confirma la entrega. En **Convex → Data → resend**, las tablas `emails` y `deliveryEvents` muestran el estado y los eventos del proveedor. La demostración local no envía correos.

Un fallo de correo conserva la inscripción y el cupo. La cola reintenta fallos transitorios. El administrador puede elegir **Reintentar correo** cuando se conoce que el envío no se realizó. Los reintentos conservan el contenido original y enviar de nuevo el formulario para la misma actividad y email no genera otro correo. Las inscripciones anteriores al despliegue no se envían retroactivamente. Aceptar una inscripción pendiente envía el correo completo una sola vez; en **Correo de inscripción** se ven por separado el aviso de recepción y el correo de aceptación, cada uno con su estado y reintento.

## Adjuntar documentos

El formulario de inscripción permite adjuntar documentos **opcionales en todas las actividades**; no hay requisitos de documentación configurables por actividad. Se aceptan hasta **3 archivos PDF, JPEG o PNG**, de **5 MB por archivo**. Los límites, las extensiones, el tipo declarado y la firma del formato se validan en el servidor. Si falla el envío, el formulario conserva los datos y los archivos para volver a intentar. Un reintento con el mismo email conserva los documentos de la inscripción original.

En **Ver inscripciones**, abrí el detalle y elegí **Descargar** junto a un documento. Cada descarga verifica la sesión y el rol administrativo; no se publican enlaces de almacenamiento ni identificadores de archivos en las consultas. Eliminar una inscripción borra también sus archivos. Los envíos rechazados y los reintentos duplicados limpian los archivos nuevos que llegaron a almacenarse.

Los archivos usan el almacenamiento de Convex. El frontend deriva la URL HTTP `https://<deployment>.convex.site` de `VITE_CONVEX_URL`; para un dominio o backend propio, configurá `VITE_CONVEX_SITE_URL` con la URL HTTP correspondiente. Las rutas `/inscriptions` y `/inscription-document` admiten CORS y descargas autenticadas mediante el token de la sesión. Desplegá el backend antes de publicar el frontend. Referencia: [archivos mediante acciones HTTP de Convex](https://docs.convex.dev/file-storage/serve-files).

En la demo, los documentos se guardan en IndexedDB y sobreviven a una recarga del navegador; las actividades e inscripciones siguen en localStorage. Para reiniciar también los archivos de prueba, eliminá la base IndexedDB `manos-demo-documents`. Usá documentos ficticios.

## Registrar inventarios

En `/admin`, elegí **Inventarios → Nuevo inventario**. Completá la fecha y una etiqueta (por ejemplo, «Depósito antes de la jornada») y agregá los elementos relevados. Cada elemento requiere nombre y cantidad; la cantidad admite cero y decimales. La unidad es libre, con sugerencias como unidades, litros o kg. Los comentarios permiten anotar el estado, la ubicación o detalles del material.

Cada inventario representa el relevamiento de una fecha; no calcula movimientos de stock entre registros. Podés guardar varias etiquetas en una misma fecha. La lista muestra primero los más recientes y permite buscar por etiqueta o fecha en formato `AAAA-MM-DD`. **Ver inventario** muestra sus elementos y ofrece **Exportar CSV**, que descarga fecha, etiqueta, nombre, cantidad, unidad y comentarios en un archivo `inventario-AAAA-MM-DD.csv`, con protección contra fórmulas de planillas. El botón de edición permite corregir los elementos, agregar o quitarlos. Eliminar requiere confirmación y borra el inventario completo. Solo los administradores pueden acceder a estas operaciones.

Se admiten hasta 500 elementos por inventario, etiquetas y nombres de hasta 120 caracteres, unidades de hasta 40 y comentarios de hasta 2000. Las reglas se validan tanto en Convex como en la demo.

### Importar un inventario

Elegí **Inventarios → Importar inventario**. El menú incluye instrucciones y una tabla de ejemplo. Se admiten archivos CSV en UTF-8 separados por coma o punto y coma, y Excel `.xlsx` o `.xls` (primera hoja). La primera fila debe contener **Nombre** y **Cantidad**; **Unidad** y **Comentarios** son opcionales. Se reconoce cualquier orden de columnas, sin distinguir mayúsculas o tildes. Otras columnas se ignoran.

Cada fila representa un elemento con nombre y cantidad mayor o igual a cero. Se aceptan decimales con punto o coma, sin separadores de miles. En un CSV separado por coma, los decimales con coma y los textos que incluyan comas o saltos de línea deben ir entre comillas dobles. En Excel se requieren valores, sin fórmulas, errores ni celdas combinadas. Los archivos pueden pesar hasta 5 MB; la tabla admite hasta 500 filas después del encabezado.

Podés incluir **Fecha** y **Etiqueta**, repitiendo el mismo valor para todos los elementos, o completar esos datos en el menú. Las fechas se leen como `AAAA-MM-DD` o como celdas de fecha de Excel. El CSV generado por **Exportar CSV** se puede volver a importar. El archivo se procesa en el navegador y se valida completo antes de habilitar el guardado. Revisá la vista previa y presioná **Guardar inventario** para crear un registro nuevo; los inventarios anteriores se conservan. Si una fila es inválida, se muestra un error y no se guarda ningún elemento del archivo.

## Nosotros y donaciones

La página `/nosotros` muestra textos de ejemplo hasta que el equipo guarda los propios. En `/admin`, la pestaña **Nosotros** permite:

- **Editar textos**: título, presentación, secciones (agregar, quitar y reordenar), el texto de Donaciones y el recuadro «Cómo donar». Es texto simple: una línea en blanco separa párrafos, y las direcciones web y los emails se convierten en enlaces. Si «Cómo donar» queda vacío, el recuadro no se muestra.
- **Nuevo donante**: nombre, tipo (persona, o empresa u organización), años en los que donó y, opcionalmente, un detalle corto y un sitio web al que enlaza el nombre.
- **Agregar varios**: pegar una lista de nombres de un mismo año, uno por línea. Quien ya está en la lista solo suma el año; no se duplica.

Cada donante aparece bajo todos los años en que donó, del más reciente al más antiguo. Los nombres son públicos: cargá solo los de quienes aceptaron figurar. No se guardan montos ni logos.

La función agrega las tablas `about` (un único documento) y `donors`, y el módulo `convex/about.ts`. Desplegá el backend antes del frontend; no requiere migración. En la demo local, la lista empieza con donantes inventados.
