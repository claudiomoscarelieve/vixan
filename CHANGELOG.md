# Cambios de Vixan

Cada versión nueva va arriba. El número sigue el formato MAYOR.MENOR.ARREGLO:
cambia el MENOR cuando se agregan funciones y el ARREGLO cuando solo se corrigen errores.
La versión instalada se ve en **Panel Vixan → Servidor**.

## 1.22.0 — 23/12/2026
**Seguridad según la guía de Mercado Libre para integradores**
- **Verificación en dos pasos (TOTP)** con Google Authenticator, Microsoft Authenticator o Authy: menú 🔐 *Verificación en dos pasos*, 8 códigos de recuperación de un solo uso y nuevo paso "Código de verificación" al ingresar. Un código no se puede usar dos veces. **Obligatoria para el superadmin** (se puede apagar con `VIXAN_2FA_SUPERADMIN=0`) y opcional para cada cuenta en *Configuración → 🔐 Seguridad → Exigirla a todos*. Un administrador puede resetearla a un usuario que perdió el celular.
- **Bloqueo por intentos**: 5 intentos fallidos por cuenta (antes 20) o 10 por IP bloquean 15 minutos y queda registrado.
- **Límite de solicitudes por IP**: 100 por minuto sin sesión, 600 con sesión y 1000 para las notificaciones de Mercado Libre, Woo y Mercado Pago.
- **Secretos cifrados con AES-256-GCM**: tokens de Mercado Libre y Mercado Pago, claves de WooCommerce, SMTP, FTP y la clave privada de ARCA. Los datos que ya estaban guardados se cifran al arrancar. La llave va en `VIXAN_CLAVE_CIFRADO` del `.env`, que `actualizar.sh` crea la primera vez.
- **Mercado Libre**: el `state` de OAuth es aleatorio, de un solo uso, vence en 10 min y ya no expone la clave interna del cliente; PKCE opcional (`ML_PKCE=1`); solo un administrador conecta; botón *Desconectar*; una cuenta de ML no puede quedar en dos clientes; las notificaciones se aceptan solo si son de nuestra app (`application_id`), se ignoran repetidas y la orden se vuelve a consultar a la API verificando que sea del vendedor conectado; si ML rechaza el token se borra y se avisa.
- **Logs sin secretos**: los eventos y la consola enmascaran tokens, claves y contraseñas.
- **Actividad de seguridad** (Configuración → 🔐 Seguridad): ingresos con IP y país, aviso de ingreso desde otro país, bloqueos, dos pasos, claves vistas y conexiones de Mercado Libre.
- Encabezados: HSTS de 1 año con subdominios, `Cache-Control: no-store` en la API y `Cross-Origin-Opener-Policy`.
- Contraseñas de usuarios nuevas de 10 caracteres como mínimo; cambiar la clave o desactivar un usuario cierra sus sesiones.
- **Plan de incidentes** en `docs/seguridad-incidentes.md` y `server/emergencia.js` para cerrar todas las sesiones, borrar los tokens de ML/MP o revocar las claves de API.

## 1.21.3 — 18/12/2026
**Cotizador de envíos desde tu ubicación**
- El cotizador (*Transporte → Cotizador de envíos*) ya no calcula todo desde CABA: usa el **CP de origen de cada cliente**. Se carga en *Configuración → Costos* (*CP de origen de tus envíos* y *Localidad*). Si no está cargado, toma el CP del domicilio de facturación cuando viene escrito como "CP 2400", en formato CPA o después de una coma; si no hay ninguno, el cotizador pide cargarlo.
- **Zonas de tu flota propia** configurables (nombre, CP desde, CP hasta y precio). Los clientes del AMBA sin zonas cargadas siguen con CABA, GBA 1 y GBA 2; los del interior arrancan con una zona *Local* para su propio CP.
- **OCA y Andreani**: la estimación depende de la distancia entre el CP de origen y el de destino (misma localidad, cercano, regional o larga distancia), también con plazos distintos. Siguen siendo estimaciones hasta conectar las APIs de los correos.
- El resultado muestra "Desde CP … a CP …" y la pantalla indica qué origen se está usando.
- Los formularios de dos columnas pasan a una sola en celulares angostos (sin scroll horizontal).

## 1.21.2 — 16/12/2026
**Catálogo: exportar con todas las columnas**
- En *Catálogo y precios → Catálogo*, **Excel** y el nuevo botón **CSV** exportan todas las columnas del producto, no solo las de la tabla: SKU, nombre, fabricante, marca, categoría, subcategoría, precio, precio anterior, bulto, novedad, stock, costo, stock mínimo, EAN, SKU del proveedor, peso, medidas, litros, descripción y fotos, más tipo de ítem, si está en la tienda o en WooCommerce y una columna por cada lista de precios. El PDF sigue llevando las columnas que se ven.
- La **plantilla de importación** tiene exactamente las mismas columnas, así que un archivo exportado se puede editar y volver a importar. Las columnas de solo lectura (tipo, tienda, Woo y listas) se ignoran al importar. La importación ahora también reconoce stock mínimo, SKU del proveedor, medidas y litros.
- Los botones **CSV** aparecen también en el resto de las listas de Vixan (con las columnas de la tabla).

## 1.21.1 — 15/12/2026
**Seguridad** (revisión contra una lista de 20 puntos comunes):
- **Encabezados de seguridad** en todas las respuestas: política de contenido (solo scripts propios), no adivinar tipos de archivo, no abrir Vixan dentro de otros sitios, referrer y permisos acotados, y HTTPS estricto en producción. Los botones de imprimir y exportar a PDF siguen funcionando.
- **Dependencias actualizadas**: `basic-ftp` (publicación de la tienda por FTP) y `node-forge` (firma de ARCA). `npm audit` queda en 0 vulnerabilidades.
- **Errores**: si algo falla por dentro, el usuario ve un mensaje genérico; el detalle queda solo en el registro del servidor.
- **WooCommerce**: el webhook ahora exige el secreto (Integraciones → WooCommerce). Sin secreto, Vixan lo rechaza. Los pedidos se siguen trayendo igual cada 5 minutos por la sincronización.
- **Ingreso**: bloqueo temporal por cuenta tras 20 intentos fallidos (además del límite por IP) y la IP que informa Cloudflare solo se acepta si tiene forma de IP.

## 1.21.0 — 15/12/2026
**Privacidad** (Ecommerce → Privacidad, la tienda y el ingreso a Vixan):
- **Política de privacidad y términos** de tu tienda, con plantilla lista para adaptar (la revisión legal es tuya). Se editan en *Ecommerce → Privacidad*, se publican solos en `/privacidad` y `/terminos` y se enlazan desde el pie de la tienda. Cada cambio genera una versión nueva.
- **Registro de compradores**: casilla obligatoria para aceptar términos y privacidad, y casilla aparte y opcional para recibir novedades. Queda constancia de quién aceptó, cuándo y qué versión. Las cuentas anteriores ven un aviso para aceptar la próxima vez que entran.
- **Mi cuenta → Mis datos y privacidad**: el comprador puede descargar sus datos, activar o desactivar las novedades y borrar su cuenta (con contraseña). Se borran el acceso y los datos de contacto; los pedidos y facturas se conservan con nombre o razón social y CUIT por la normativa fiscal. No se puede borrar con pedidos en curso o pagos pendientes.
- **Novedades solo con permiso**: *Mails masivos → Autorizados* lista únicamente a quienes aceptaron, con su enlace de baja personal (página `/baja` en la tienda) y descarga en CSV. Vixan todavía no envía campañas por sí mismo.
- **Ingreso a Vixan**: la primera vez (y cada vez que cambien los términos) hay que aceptar los términos y la política de privacidad de Vixan, con constancia. Se pueden leer desde la pantalla de ingreso.
- *Ecommerce → Privacidad* muestra la versión vigente, cuántos aceptan novedades y la tabla "quién aceptó y cuándo".

## 1.20.0 — 15/12/2026
**Cobranzas y conciliación** (Finanzas → Cobranzas, y Contabilidad → Bancos):
- **Deudores por antigüedad**: lo que te deben los clientes, agrupado por cliente, con tramos (al día, 1 a 30, 31 a 60, 61 a 90 y más de 90 días de atraso), totales y filtros. Cuenta como deuda un pedido sin pagar que no es de Mercado Libre, Mercado Pago ni contra entrega. Vence según el **plazo de pago** del cliente (campo nuevo en su ficha) o el general (7 días, configurable).
- **Recibos de cobro**: un cobro se aplica a uno o varios pedidos del mismo cliente (paga primero los más viejos y se puede ajustar), acepta cobros parciales, forma de pago, cuenta y referencia, y se imprime en A4. El pedido pasa a Pagado cuando se completa. Los recibos se pueden anular (si no están conciliados con el banco) y los pedidos vuelven a figurar con deuda.
- **Recordatorios por email**: a uno o a varios clientes con el detalle de lo que deben, tus datos para pagar y un texto opcional. Muestra la vista previa, avisa quiénes no tienen email y no vuelve a avisar antes de 3 días salvo que lo fuerces.
- **Conciliación**: los recibos aparecen como coincidencias en Bancos (un depósito puede cubrir varios pedidos). En Mercado Pago, si el neto acreditado es hasta 30 % menor que la venta, se propone como "venta menos comisión" y al conciliar la comisión queda registrada como gasto (se borra si deshacés la conciliación). Un mismo cobro ya no se puede conciliar dos veces.
- Se ve bien en celular. Los datos de demostración incluyen deudores para probar.

## 1.19.0 — 15/12/2026
**Etiquetas de transportistas y seguimiento manual** (Transporte y Pedidos):
- **Transportistas configurables** (Transporte → Transportistas): Correo Argentino, Andreani, OCA y tu flota propia vienen cargados; podés agregar otros. Cada uno puede tener un enlace de seguimiento con `{guia}`.
- **Despachar** uno o varios pedidos: elegís transportista y servicio (a domicilio / a sucursal), cargás la guía, los bultos y el peso. Con "Marcar como Enviado" descuenta el stock y avisa al comprador de la tienda (ahora el email incluye el enlace de seguimiento).
- **Etiqueta de 10 x 15 cm por bulto** con código de barras Code 128 real (de la guía, o del pedido si todavía no la tenés), destinatario, remitente, "Bulto 1/3", peso y valor declarado.
- **Planilla de entrega** por transportista (A4, con totales y firmas) para que el correo te la firme cuando retira.
- **Cargar guías desde un archivo**: pegás o subís un CSV (pedido + guía), lo revisás antes de aplicar y se cargan todas juntas. No permite repetir una guía del mismo transportista.
- **Seguimiento manual** con historial por pedido (Despachado, En camino, En sucursal, No se pudo entregar, Devuelto, Entregado), filtros "Sin guía", "En sucursal", "Con problemas" y "Más de 5 días".
- Nueva pestaña **Transporte → Guías y etiquetas**; los botones también están en Pedidos y en la ficha de cada pedido. Se ve bien en celular.
- Pendiente para más adelante: conectar las APIs de los correos (etiquetas oficiales y seguimiento automático).

## 1.18.1 — 03/12/2026
- ARCA, facturación de empresas: un certificado de otro CUIT (por ejemplo, el de la persona que lo crea en WSASS) ya no se marca como error en "Verificar la conexión". Se confirma que ese certificado está autorizado a representar al CUIT que factura, y si no lo está, dice dónde arreglarlo.

## 1.18.0 — 03/12/2026
**Conexión con ARCA**:
- **Asistente paso a paso** en Configuración → Facturación electrónica (ARCA), con una tarjeta por ambiente (prueba y producción), barra de avance e instrucciones para cada paso.
- **Un certificado por ambiente**: prueba y producción se guardan por separado y se pasa de uno al otro sin rehacer nada. Los datos de antes se migran solos.
- Vixan avisa si un certificado es del ambiente equivocado.
- **Verificar la conexión**: diagnóstico que revisa datos, certificado (vigencia y CUIT), servidores, autorización para facturar, punto de venta habilitado para Web Services (FEParamGetPtosVenta), numeración y padrón, y dice qué hacer en cada punto.
- **Completar con los datos de ARCA**: trae razón social, condición y domicilio fiscal de la constancia de inscripción propia.
- **Aviso de vencimiento del certificado**, 30 días antes, en Facturación.

**Padrón de ARCA (Constancia de Inscripción, ws_sr_constancia_inscripcion)**:
- **Buscar en ARCA** en la ficha del cliente y en la factura manual.
- **Clientes → Datos de clientes**: columna ARCA con el estado, filtros, verificación por cliente con "Usar los datos de ARCA" y verificación en lote de a 100.
- **Al facturar**: la condición del receptor se confirma en el padrón. Si no coincide, se usa la de ARCA y se corrige la ficha. No se factura a un CUIT inactivo. Se puede apagar.
- Consultas guardadas 30 días. Sin el servicio autorizado, se factura igual.

## 1.17.0 — 02/12/2026
**Contabilidad completa como OnBox**:
- **Menú nuevo**: grupo **Contabilidad** (Libro diario, Mayor y saldos, Balance, Bienes de uso, Libros de IVA con Resumen, Posición mensual, Libros IVA Compras y Ventas, Provincias y Tipos de impuesto, y Plan de cuentas) y grupo **Flujo de caja** (Caja y movimientos, Bancos, Cheques, Préstamos).
- **Libro diario y mayor**: filtro **Ver: Todo / En blanco / Por fuera**; **Cambiar cuenta** de un renglón sólo en ese asiento (corrección guardada, marcada y que se puede deshacer); "Sólo con avisos"; exportación TXT en todas las pantallas.
- **Cobros**: un cobro de pedido entra al diario cuando se le elige la contra cuenta (**Cobros del período**) o por **Cobros de tienda** (Bancos: a qué cuenta entra la plata de cada canal). Los pedidos guardan la fecha de cobro.
- **Pagos de facturas de compra**: un gasto de Flujo de caja por el mismo total y mes que una factura del Libro IVA Compras se reconoce como pago a proveedor y no se cuenta dos veces.
- **En blanco / por fuera** en los movimientos de Caja y en los asientos manuales; los bienes de uso por fuera no entran al diario.
- **Balance "foto de hoy"**: caja (desde la apertura en Flujo de caja), cobros a rendir, clientes, mercadería a costo (avisa productos sin costo), cheques en cartera, bienes de uso; proveedores, préstamos y cheques emitidos; lo que todavía no está; resultado del período en blanco y por fuera. El balance contable sigue en un botón.
- **Resumen de impuestos**: plata perdida (IVA de facturas B de compras; sobretasa de IIBB queda "sin dato" hasta conectar Mercado Pago) y plata parada (créditos de IIBB, Ganancias, saldo de IVA a favor).
- **Bienes de uso**: dar de baja los tildados y lista de bienes anulados.
- **Cheques**: tarjetas a cobrar y a pagar con vencidos, esta semana y este mes.

## 1.16.0 — 30/11/2026
**Vixan se instala como app** en Android (y en la computadora con Chrome o Edge), sin Google Play:
- Ícono de Vixan, pantalla completa sin barra del navegador, color de la marca y accesos directos a Pedidos, Catálogo, Inventario y Ecommerce al mantener apretado el ícono.
- Botón **📲 Instalar app** en el menú cuando el navegador lo permite.
- Las pantallas se piden siempre al servidor primero (después de actualizar ya no hace falta Ctrl + F5); sin conexión, la app abre con la última copia y avisa **Sin conexión**. Los datos nunca se guardan en el teléfono.
- Mensaje claro cuando una acción falla por falta de conexión.
- Ajustes para celular: pestañas que se deslizan de costado, indicadores en dos columnas (Facturación) y respeto del borde superior del teléfono.

## 1.15.0 + Vixan Tienda 0.7.0 — 30/11/2026
**Diseño de la tienda editable desde Vixan** (Ecommerce → Diseño):
- **Portada** con dos formatos: carrusel de 1 a 3 imágenes que pasan solas (cada 4 a 12 segundos; se frena con el mouse encima, se desliza con el dedo, respeta "reducir movimiento") o dos banners al mismo tiempo. Cada imagen con título, texto y enlace opcionales.
- **Imagen principal de los bloques** "Ofertas para tu negocio" y "Lo más pedido", con su título, bajada y enlace.
- **Textos de la ficha de producto** (pagos, envíos, devolución, enlaces, modalidad, stock disponible) y de la **página Mayoristas**.
- Vista previa de la portada, imágenes achicadas en el navegador y guardadas en la base (entran en las copias); las que dejan de usarse se borran. Al publicar se copian al hosting junto con las fotos de productos. "Volver al diseño original" restaura el config.json.

## 1.14.0 — 30/11/2026
**Nueva pantalla de Integraciones**:
- Indicadores arriba (cuentas conectadas, para revisar, sin conectar, canales sin usar), lista de canales a la izquierda y, a la derecha, las cuentas del canal elegido con publicaciones o productos, ventas de 7 días, última sincronización, errores y estado.
- Cada cuenta tiene interruptores de **Stock** y **Precio**, y elige **Lista** de precios y **Recargo** %. Se guarda al cambiar.
- **WooCommerce ahora puede recibir precios**: lista elegida + recargo, como precio normal, solo los que cambian. Corre con la sincronización automática y al activar o cambiar la lista o el recargo.
- Mercado Libre guarda lista y recargo (el envío de stock y precio llega cuando se complete esa integración). Ecommerce aparece como canal con su estado de publicación.
- La configuración de WooCommerce y las herramientas de Mercado Libre siguen disponibles en el desplegable de cada canal.

## 1.13.0 + Vixan Tienda 0.6.3 — 30/11/2026
- **Ojo en los campos de contraseña**: todos los campos de contraseña de Vixan y de la tienda tienen un botón para ver lo escrito. En las claves ya guardadas (correo, FTP de la tienda, Access Token de Mercado Pago, claves de WooCommerce) el ojo trae la clave guardada; solo para administradores y queda registrado en eventos. Los campos de contraseña nuevos lo reciben solos.
- **Vixan Market pasa a llamarse Ecommerce**: menú, textos, emails y guías. Los pedidos de la tienda se guardan con plataforma "Ecommerce" y los anteriores se renombraron solos al actualizar.

## 1.12.0 + Vixan Tienda 0.6.2 — 30/11/2026
**Fotos de productos y avisos de estado al comprador**:
- **📷 Fotos** en Catálogo (en cada producto y en Detalles): subir varias a la vez desde la computadora o el celular, achicadas en el navegador (lado mayor 1600 px, JPG), ordenar, elegir la principal y borrar; hasta 12 por producto. Se guardan en la base de Vixan, así entran en las copias de seguridad.
- La tienda las recibe con el catálogo y, al publicarse, las copia al hosting (carpeta `/fotos`): no depende del servidor de Vixan para mostrarlas. Cambiar una foto dispara la publicación automática. Solo se sirven fotos de productos publicados.
- **Avisos por email al comprador** de los pedidos de la tienda: en preparación, listo para retirar, despachado (con transporte y seguimiento), entregado y cancelado (con el motivo si fue por falta de pago). Funcionan con cualquier forma de cambiar el estado. Se activan o desactivan en Cobros y envíos.
- El envío sigue a coordinar (decisión del 30/11).

## 1.11.0 + Vixan Tienda 0.6.1 — 30/11/2026
**Publicación automática de la tienda desde Vixan**:
- **Mi tienda → Publicación automática**: diseño de la tienda (carpeta de `tienda/clientes/`), servidor, usuario, contraseña y carpeta del FTP, conexión segura. La contraseña se guarda en Vixan y no viaja en la configuración general.
- Cada 3 minutos Vixan revisa si cambió algo que se ve en la tienda (catálogo publicado, precios, stock, configuración de Mi tienda, diseño o código de la tienda) y, si cambió, la publica subiendo solo los archivos que cambiaron. Sin cambios, no hace nada.
- **Probar conexión** (con mensajes claros para usuario/contraseña, carpeta inexistente, servidor no encontrado y FTPS), **Publicar ahora**, **Publicar reemplazando lo que hay** para la primera vez, estado de la última publicación, aviso de cambios sin publicar, reintento cada 15 minutos después de un error y registro en eventos.
- Ya no hacen falta el archivo de claves ni el script del servidor (siguen funcionando como alternativa; no usar los dos a la vez).
- Tienda: `publicar.js` y la fuente de datos aceptan la configuración y el catálogo desde Vixan (sin pedirlo por internet).

## 1.10.1 — 27/11/2026
- Emails: si no se cargó "Nombre del remitente" en Correo para avisos, se usa el nombre de la tienda (antes el correo mostraba solo la parte del email antes de la @).

## 1.10.0 + Vixan Tienda 0.6.0 — 27/11/2026
**Compra online en la tienda (carrito, checkout y Mercado Pago)**:
- **Finalizar compra** para clientes con cuenta: entrega (retiro en depósito o envío a coordinar con dirección), forma de pago (Mercado Pago, transferencia o a coordinar), notas y resumen. Precios, descuento por volumen, IVA y stock se calculan en Vixan con la lista del cliente; si algo cambió (sin stock, sin precio, múltiplo) se muestra y "Ajustar mi pedido" lo corrige.
- El pedido entra a Vixan Market → Pedidos como **VT-…**, pendiente, **reserva stock**, con CUIT y condición de IVA para facturar, y renglones a precio final.
- **Mercado Pago (Checkout Pro)**: preferencia con vencimiento, vuelta a la tienda, notificaciones verificadas consultando el pago en Mercado Pago, pedido Pagado → Para armar automático, reintento de pago desde el detalle y cancelación automática de los impagos (48 h por defecto) que libera el stock.
- **Mis pedidos** y detalle del pedido en Mi cuenta, con datos para transferir o de retiro.
- Emails: pedido recibido (cliente y vendedor) y pago acreditado.
- **Mi tienda → Cobros y envíos**: formas de pago, Access Token de Mercado Pago (se valida al guardar y no viaja en la configuración general), datos de transferencia, retiro y condiciones de compra (mínimo, descuento, IVA) que se publican con el catálogo.
- Tienda: "Finalizar compra" en Mi pedido (WhatsApp queda como consulta), vuelta automática al checkout después de ingresar.

## Vixan Tienda 0.5.1 — 27/11/2026
- Los estilos y el comportamiento de la tienda llevan su versión en la dirección: después de publicar, el navegador y Cloudflare toman los archivos nuevos sin tener que apretar Ctrl + F5.

## 1.9.0 + Vixan Tienda 0.5.0 — 27/11/2026
**Cuentas de compradores en la tienda**:
- **Registro con aprobación**: el comercio se registra en la tienda con razón social, CUIT (se valida el dígito verificador), condición de IVA, contacto y dirección. Queda pendiente y se vincula con el cliente existente (por CUIT o email) o crea uno nuevo con la etiqueta Tienda.
- **Vixan Market → Compradores**: aprobar eligiendo la lista de precios, cambiar la lista, rechazar, bloquear, generar contraseña nueva y borrar la cuenta.
- **Precio según la lista del cliente**: al ingresar, la tienda reemplaza los precios de todas las páginas, la ficha, la búsqueda y el pedido guardado por los de su lista; lo que no tiene precio en su lista aparece como "Consultar precio". El pedido por WhatsApp incluye la razón social y el CUIT.
- **Mi cuenta** en la tienda: ingresar, crear cuenta, recuperar contraseña por email (enlace de 1 hora), cambiar contraseña y salir.
- **Correo para avisos** (Mi tienda): envío de emails por SMTP con la casilla de la cuenta (SSL 465 o STARTTLS 587), sin dependencias nuevas, con email de prueba. Avisa de cuentas nuevas, confirma la aprobación y envía los enlaces de contraseña. La contraseña del correo no viaja en la configuración general.
- Seguridad: la tienda habla con Vixan desde el navegador con un ID público y solo desde la dirección cargada en Mi tienda (CORS); sesión por token de 30 días; límite de intentos por IP; la recuperación no revela qué emails tienen cuenta.

## 1.8.0 — 27/11/2026
**Configuración**:
- **Logo como archivo** (Datos de facturación → Subir logo): se achica solo y sale en facturas, notas de crédito/débito y remitos. El remito usa la razón social de la cuenta.
- **Email CC** (copias al cliente) en Datos de facturación.
- Pestaña nueva **Percepción y deuda**:
  - **Percepción de IVA** (Tributo Id 6) en facturas A: alícuota general y reducida para lo gravado al 10,5 %, mínimo de percepción, mínimo de venta (sobre neto o total), desde una fecha, sólo a Responsables Inscriptos, excluir Mercado Libre, sólo productos comestibles. En la factura manual se tilda sola y se puede destildar. Las notas de crédito devuelven la percepción en proporción. Entra al Libro IVA Ventas, al archivo de IVA Simple, al diario ("Percepciones de IVA a depositar") y a la posición mensual.
  - **Aviso de deuda** al cargar un pedido, con los canales que cuentan (Mercado Libre nunca).
  - **Nota de crédito automática** al cancelar una venta facturada.
- Guardar Datos de facturación ya no borra otras opciones del mismo grupo.

## 1.7.1 — 27/11/2026
- Vista previa del enlace (WhatsApp, redes, buscadores): título "Vixan — Plataforma integral para e-commerce", descripción e imagen del logo.

## 1.7.0 — 27/11/2026
**Facturación** (Finanzas → Facturación):
- Panel por período con seis tarjetas (sin facturar, facturado, facturable, notas de crédito, cancelados y emitido según ARCA), filtros y "Facturar seleccionadas / Facturar todo".
- Factura manual con renglones a precio neto, varias alícuotas (21, 10,5, 27, 5, 2,5 y 0 %) e impuestos internos; notas de débito y notas de crédito manuales con comprobante asociado.
- Notas de crédito parciales (repartidas por alícuota) y "NC (resto)"; la factura queda anulada cuando se cubre el total.
- Comprobantes faltantes (huecos y autorizados en ARCA que no están en Vixan) y "Traer de ARCA" (FECompConsultar).
- Pedidos cancelados con factura: NC en lote y NC automática al cancelar.
- Exportar facturas: resumen por comprobante (netos e IVA por alícuota) o detalle por producto, en Excel, PDF o texto.
- Una factura B a un Responsable Inscripto o Monotributista se rechaza antes de ir a ARCA.

**Contabilidad** (Finanzas → Contabilidad), 14 pestañas:
- Resumen con tareas pendientes y reporte para el contador; posición mensual de IVA con saldo técnico y de libre disponibilidad que pasan de mes, IIBB e impuestos internos.
- Libros IVA Compras y Ventas que combinan lo de Vixan con "Mis Comprobantes" de ARCA (CSV o Excel, formato viejo y nuevo) y archivos del Libro IVA Digital (RG 4597) para IVA Simple.
- Libro diario con asientos automáticos y manuales, mayor y saldos, balance.
- Bienes de uso con cuenta propia y amortización anual o mensual; bancos con extracto y conciliación sugerida; cheques recibidos y emitidos; préstamos (francés o alemán, IVA sobre intereses).
- Ingresos Brutos por provincia (Convenio Multilateral) con alícuotas propias.
- Plan de cuentas modelo editable e imputación de los asientos automáticos por concepto, categoría de gasto y proveedor.
- Compras recibidas: nuevos datos de factura (tipo, número, CUIT, netos por alícuota, percepciones) para el Libro IVA Compras.
- Los pedidos de WooCommerce y Mercado Libre guardan la provincia.

## 1.6.0 — 24/11/2026
**Importar productos desde Excel o CSV** (Catálogo → 📥 Importar desde Excel/CSV):
- Lee .xlsx, .csv (separado por punto y coma, coma o tabulación) y la planilla .xls que exporta Vixan. Sin dependencias nuevas.
- Reconoce las columnas por su título: SKU, Nombre, Categoría, Subcategoría, Precio, Precio anterior, Se vende por bulto de, Novedad, Stock, Costo, Marca, Fabricante, Código de barras, Peso, Descripción y Fotos. Acepta precios con formato argentino.
- Primero revisa y muestra nuevos, actualizados, stock inicial, columnas ignoradas y errores por fila; recién después importa.
- Opciones: marcar para la tienda, cargar el stock inicial como lote (solo en productos nuevos) en el depósito elegido, y actualizar los productos que ya existen sin borrar datos con celdas vacías.
- Crea las categorías que falten, registra el movimiento de stock y avisa a WooCommerce si está conectado.
- Plantilla descargable.

## 1.5.0 + Vixan Tienda 0.4.0 — 24/11/2026
**Conexión de Vixan con Vixan Tienda**:
- **Clave de tienda**: se genera en **Vixan Market → Mi tienda** y solo puede leer el catálogo publicado (no ve pedidos, clientes ni el resto de la cuenta). Generar una nueva o desconectar anula la anterior.
- **Mi tienda**: lista de precios real (general o cualquiera de tus listas), dirección de la tienda, SKUs ocultos, cantidad de productos publicados, última conexión y "Ver qué publica".
- **Ficha de producto**: "Publicar en la tienda" (antes "Publicar en Vixan Market"), subcategoría, venta por bulto, precio anterior, novedad, descripción y fotos.
- Catálogo para la tienda en `GET /api/v1/tienda/catalogo` con precio de la lista elegida, stock disponible (combos, cajas y fraccionados calculados) y características.
- Las claves de API de una cuenta suspendida dejan de funcionar.
- **Vixan Tienda** lee el catálogo de Vixan (`"fuente": "vixan"`, clave en `VIXAN_TIENDA_CLAVE`), guarda una copia por si Vixan no responde, y en servidor con Node lo vuelve a leer cada 5 minutos. Categorías sin subcategorías muestran sus productos en la home.

## Vixan Tienda 0.3.1 — 24/11/2026
- Configuración por cliente en `tienda/clientes/<cliente>/` (`--config` en server, exportar y publicar) con carpeta de recursos propia (logo, favicon, banners).
- Favicon, ícono para celulares y color del navegador configurables.
- Primera tienda: **tutiendaconia.com.ar** (demostración con la identidad de Vixan, hosting DonWeb/Ferozo por FTP).

## Vixan Tienda 0.3.0 — 24/11/2026
**Versión estática para hostings compartidos (PHP, por FTP)**:
- `node exportar.js` genera toda la tienda como páginas HTML (home, categorías, productos, listados, mayoristas, 404, sitemap y `.htaccess`).
- `node publicar.js` la sube por FTP o FTPS y solo manda los archivos que cambiaron. `--probar` muestra qué haría sin tocar nada.
- Protección: si la carpeta del hosting tiene otro sitio, se detiene; nunca borra archivos que no subió la tienda.
- Búsqueda y orden de los listados en el navegador.

## Vixan Tienda 0.2.1 — 24/11/2026
- Instalador `tienda/deploy/instalar.sh` (Node 22, servicio propio, HTTPS con Caddy para el dominio y www, firewall) y `tienda/deploy/actualizar.sh`.
- Varias tiendas, y también Vixan, pueden convivir en el mismo servidor: cada tienda tiene su puerto y su archivo en `/etc/caddy/sitios/`. El instalador de Vixan ahora incluye esos archivos.

## Vixan Tienda 0.2.0 — 24/11/2026
**Página de producto** completa:
- Galería con contador, flechas, miniaturas, zoom al pasar el mouse y visor a pantalla completa.
- Código y modalidad, precio por unidad y por bulto, venta en múltiplos, stock con aviso de últimas unidades.
- Meta de compra inicial que avanza con el pedido y aviso de descuento por volumen.
- "Lo que tenés que saber", pago, envío, garantía y términos (textos editables en `config.json` → `compra`).
- Compartir en Facebook, X, LinkedIn, WhatsApp, Pinterest, email y copiar enlace.
- Descripción, tabla de características, ayuda por WhatsApp, productos relacionados y vistos recientemente.
- Opción `preciosSoloClientes` para ocultar precios a visitantes, barra fija de compra en celulares y datos para Google (schema.org).

## Vixan Tienda 0.1.0 — 24/11/2026
Primera versión de **Vixan Tienda** (carpeta `tienda/`), la vidriera que se instala en el servidor de cada cliente:
- Plantilla base con estilo neutro de Vixan, personalizable por cliente desde `config.json` (logo, colores, tipografía, avisos, banners, contacto, condiciones mayoristas).
- Home con barra de avisos, categorías con grilla de subcategorías, banners y bloques de ofertas; páginas de categoría, producto, búsqueda, ofertas, novedades, lo más pedido y mayoristas.
- Pedido con venta por bulto, compra mínima inicial, descuento por volumen e IVA, y envío por WhatsApp; favoritos; botón flotante de WhatsApp.
- Usa un catálogo de ejemplo hasta que exista la API pública de Vixan.

## 1.4.0 — 19/11/2026
**Catálogo y precios**, con las seis pestañas como en OnBox:
- **Catálogo**: filtros por fabricante, marca, categoría y tipo; ficha de cada producto con costos, margen y precio en cada lista; recalcular precios; categorías en masa; exportar por lista de precios (Excel o PDF).
- **Costos**: costo en pesos o en dólares (dólar oficial del día o cargado a mano), costos internos por producto o general, aviso de productos bajo el piso de margen.
- **Listas de precios**: precio general con precio fijo o markup; listas de precio propio y listas calculadas desde el costo, el precio general u otra lista, con redondeo.
- **Combos** y **Cajas**: se arman con otros productos, su stock se calcula con el de sus componentes y al despacharlos se descuentan los componentes. Aviso cuando el costo no coincide con la suma.
- **Fraccionados**: un producto entero que se vende también por partes, con recargo por presentación.
- Proyecciones y reposición cuentan lo vendido en combos y presentaciones como venta de sus componentes.
- Los combos y cajas de la versión anterior se pasan solos al catálogo.
- El código pasa a un repositorio de GitHub con control de versiones; las guías de ayuda viven en `docs/`.
- El servidor se actualiza con `git pull` (sin zip) y el Panel Vixan muestra la versión instalada.
- `deploy/volver.sh` vuelve el servidor a una versión anterior.
- `deploy/clave-superadmin.sh` pone una contraseña nueva al superadmin si se pierde.

## 1.3.1 — 19/11/2026
- Botón **Cambiar contraseña** abajo del menú.
- La contraseña del superadmin ya no queda escrita en el registro del servidor.
- Arreglo del **Error 524**: la sincronización con WooCommerce de tiendas grandes congelaba el sistema. Ahora 10.000 pedidos se procesan en un segundo y el sistema sigue respondiendo mientras tanto.

## 1.3.0 — 17/11/2026
- Instalación en servidor (DonWeb + Cloudflare) con `deploy/instalar.sh` y actualización con `deploy/actualizar.sh`.
- Copia de seguridad diaria en el servidor y descarga de copia desde el Panel Vixan.
- Logo definitivo de Vixan.
- Texto del ingreso: "Gestión integral para tu e-commerce".

## 1.2.0 — 15/11/2026
- Facturación electrónica con ARCA: facturas A, B y C con CAE, notas de crédito, comprobante con QR.
- Clientes de WooCommerce: importación, vinculación sin duplicados y DNI/CUIT del checkout.

## 1.1.0 — 12/11/2026
- Integración con WooCommerce: productos, pedidos, stock y sincronización automática.
- Cambio de nombre de Viciago a Vixan.

## 1.0.0 — 11/11/2026
- Primera versión: los 29 módulos, multicliente con roles.
