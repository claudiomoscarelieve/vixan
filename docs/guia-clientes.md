# Vixan — Guía para clientes

## Qué es Vixan

Vixan reúne en un solo lugar tus pedidos de Mercado Libre, WooCommerce y otros canales, y te deja despacharlos, controlar el stock, manejar compras y ver cuánto ganás. Tu cuenta es privada: nadie más ve tus datos.

Hay dos tipos de usuario en tu cuenta:

| Rol | Qué puede hacer |
| --- | --- |
| Admin | Todo: usar los módulos, crear usuarios y cambiar la configuración |
| Operador | El trabajo diario (pedidos, despachos, stock), sin tocar usuarios ni configuración |

## Ingresar

1. Abrí en Chrome o Edge el link de Vixan que te pasamos.
2. Escribí tu email y la contraseña inicial que te enviamos.
3. Tocá **Ingresar**. Ves el Inicio con el resumen de tu operación.

La sesión queda abierta 14 días en esa computadora. Para salir, tocá **Cerrar sesión** abajo a la izquierda. Si usás una computadora compartida, cerrá sesión siempre al terminar.

Para cambiar tu contraseña, tocá **Cambiar contraseña** abajo a la izquierda. Pide la actual y una nueva de al menos 10 caracteres, y cierra tus sesiones abiertas en otros equipos.

Todos los campos de contraseña tienen un **ojo** a la derecha para ver lo que escribiste. En las claves ya guardadas (correo, FTP, Mercado Pago, WooCommerce), el ojo muestra la clave guardada: solo los administradores de la cuenta pueden verla, y queda registrado.

### Vixan como app en el celular (Android)

Vixan se instala en el celular como una app más, sin pasar por Google Play:

1. En el celular, abrí el link de Vixan en **Chrome** e ingresá.
2. Tocá **📲 Instalar app** (abajo, en el menú ☰). Si no aparece, usá el menú de Chrome (⋮) → **Instalar app** o **Agregar a la pantalla principal**.
3. Confirmá. Queda el ícono de Vixan en la pantalla de inicio y en el cajón de apps.

La app abre a pantalla completa, sin la barra del navegador. Si mantenés apretado el ícono, aparecen accesos directos a Pedidos, Catálogo, Inventario y Ecommerce. Se actualiza sola: cada vez que hay una versión nueva, la ves al abrirla, sin desinstalar nada.

Necesita internet: los pedidos, el stock y los precios siempre se leen en vivo. Sin conexión, la app abre igual y avisa **Sin conexión** en vez de mostrar datos viejos. En la computadora también se puede instalar desde Chrome o Edge (ícono de instalar en la barra de direcciones).

En el celular las tablas se deslizan de costado para ver todas las columnas.

## Usuarios de tu cuenta

Si sos admin, manejás los usuarios desde **Configuración → Usuarios**.

- **Crear:** + Nuevo usuario → nombre, email, rol y contraseña inicial (mínimo 8 caracteres).
- **Cambiar la clave:** botón Cambiar clave en la fila del usuario.
- **Dar de baja:** Desactivar. El usuario no puede entrar, pero su historial queda. Activar lo devuelve.

Usá **Operador** para quien solo carga y despacha pedidos, y **Admin** para quien maneja la cuenta.

## Tareas del día a día

**Despachar pedidos**

Cada pedido pasa por estos estados: Pendiente → Para armar → Para despachar → Enviado → Entregado. Cuando un pedido pasa a Enviado, el sistema descuenta el stock solo.

1. En **Pedidos**, tocá el chip del estado que querés ver (por ejemplo, Para armar).
2. Tocá un pedido para ver su detalle y cambiarle el estado, o tildá varios y usá **→ Pasar a…** para moverlos juntos.

**Imprimir etiquetas y remitos**

1. En **Pedidos**, tildá los pedidos.
2. Elegí el formato: **A4** (remito con precios), **A4 sin precios** (para el transporte) o **Ticket 10x15** (etiqueta de envío).
3. Se abre una ventana para imprimir. Si no aparece, permití las ventanas emergentes en el navegador.

**Cargar mercadería que entra**

1. En **Inventario y lotes → Gestión de lotes**, tocá **+ Nuevo lote**.
2. Elegí el producto y completá cantidad, costo, vencimiento y depósito.

**Si se cancela un pedido ya despachado:** el stock no vuelve solo. Aparece en **Auditoría**, donde un admin aprueba el reingreso cuando la mercadería vuelve al depósito.

## Conectar tu tienda WooCommerce

Lo que une un producto de tu tienda con uno de Vixan es el **SKU**: tiene que ser idéntico en los dos lados. Revisá que cada producto, y cada variante, tenga SKU en WooCommerce.

1. En WordPress, andá a **WooCommerce → Ajustes → Avanzado → API REST → Añadir clave**. Elegí un usuario administrador y permisos **Lectura/Escritura**. Copiá la consumer key y la consumer secret: la secret se muestra una sola vez.
2. En Vixan, andá a **Integraciones**, elegí **WooCommerce** en la lista de canales y abrí **Conexión y sincronización** (o tocá **+ Conectar cuenta**). Cargá la URL de tu tienda y las dos claves, marcá las dos opciones y tocá **Guardar**.
3. **1. Productos:** tocá **Importar productos**. Si querés, Vixan toma como stock inicial la cantidad que tiene cada producto en la tienda.
4. **2. Pedidos:** tocá **Sincronizar pedidos**. La primera vez trae todo el historial.
5. **3. Clientes:** si tu checkout pide DNI/CUIT o condición de IVA (por ejemplo, con Checkout Field Editor), tocá **detectar / cambiar**, revisá que Vixan haya elegido bien esos campos y tocá **Guardar**. Después tocá **Importar clientes**: trae a todos los compradores, con o sin cuenta, sin duplicarlos (los reconoce por email).
6. Completá costo, marca y proveedor de cada producto en **Catálogo y precios**.

Desde ahí, Vixan trae los pedidos nuevos cada 5 minutos, crea o vincula el cliente de cada uno con el DNI/CUIT del checkout y le actualiza el stock a tu tienda cada vez que cambia. **El stock se maneja en Vixan:** si lo cambiás a mano en WooCommerce, Vixan lo vuelve a pisar.

## La pantalla Integraciones

Arriba ves cuántas cuentas tenés conectadas, cuántas hay que revisar, qué canales están listos para conectar y cuáles no usás. A la izquierda están los canales (Mercado Libre, WooCommerce, Ecommerce, Tienda Nube, Shopify y VTEX); tocá uno para ver sus cuentas a la derecha, con publicaciones o productos, ventas de los últimos 7 días, la última sincronización y los errores.

Debajo de cada cuenta elegís qué sincroniza. Cada cambio se guarda solo:

| Opción | Qué hace |
|---|---|
| **Stock** | Manda el stock disponible de Vixan al canal cada vez que cambia |
| **Precio** | Manda el precio al canal: el de la **Lista** elegida más el **Recargo**. Al activarlo se envían todos los precios y después solo los que cambian |
| **Lista** | Qué lista de precios usa la cuenta (por ejemplo, Minorista). "Precio general" es el precio del Catálogo |
| **Recargo** | Porcentaje que se suma a la lista, por ejemplo para cubrir la comisión del canal. Puede ser negativo |

- **WooCommerce:** Stock y Precio funcionan. El precio se carga como precio normal del producto en WooCommerce; las ofertas que cargues allá no se tocan. Si cambiás un precio a mano en WooCommerce con Precio activado, Vixan lo vuelve a pisar.
- **Mercado Libre:** podés dejar elegidas la lista y el recargo, pero el envío de stock y precio todavía no está disponible.
- **Ecommerce:** tu tienda siempre muestra el stock y el precio de Vixan. La lista elegida es la que ve quien entra sin cuenta; cada comprador aprobado ve la suya. La publicación se configura en **Ecommerce → Mi tienda**.

El desplegable **Qué lista de precios usa cada cuenta** resume todo en una tabla. Por ahora se puede conectar una cuenta por canal.

## Catálogo y precios

En **Productos y stock → Catálogo y precios** hay seis pestañas. Arriba de cada tabla podés filtrar por fabricante, marca y categoría, y con **Mostrar** ver solo unidades, combos, cajas o presentaciones.

**Catálogo.** La lista de todos tus productos con su precio y el stock que se puede vender. **Detalles** muestra la ficha completa: costos, margen y el precio en cada lista. Los botones de arriba:

- **+ Crear producto**: SKU, nombre, fabricante, marca, categoría, costo, peso y medidas (sirven para cotizar envíos).
- **🔄 Recalcular precios**: vuelve a calcular el precio de todo lo que tiene markup y le pone a cada combo y caja la suma de sus componentes. Los precios fijos no se tocan.
- **🏷️ Categorías**: crear categorías y asignarlas en masa a lo que se ve en la tabla, a una marca, a un fabricante o a los que no tienen.
- **Exportar por lista de precios**: un Excel o PDF con una columna de precios por cada lista que marques.

**Costos.** El costo de cada producto puede ir en pesos o en **dólares**: Vixan lo multiplica por el dólar oficial del día (Banco Nación, venta), que se actualiza solo, o por uno que cargues a mano con **Cambiar**. **Pasar a pesos** deja fijo el costo en pesos de hoy. Los **costos internos (%)** suman lo que te cuesta cada producto además del proveedor (embalaje, flete, etc.); si dejás la celda vacía usa el **general**. Escribí en las celdas y tocá **Guardar cambios**. El aviso **bajo el piso de margen** marca los productos cuyo precio no cubre el costo final más el markup mínimo que elijas con **Piso**.

**Listas de precios.** Elegí la lista arriba:

- **Precio general** (el de la ficha): cada producto tiene un **precio fijo** o un **markup** sobre el costo final. Si escribís el markup, el precio sigue al costo cuando éste cambia. **Markup general → Aplicar a todos** pone el mismo a todo el catálogo.
- **Listas de precio propio**: escribís el precio de cada producto; al lado ves el costo y el margen.
- **Listas calculadas**: salen solas del costo, del precio general o de otra lista, más un porcentaje (o menos, si es descuento) y con el redondeo que elijas (por ejemplo, terminación 99). Se crean y cambian en **Administrar listas**.

Porcentajes: 45 se escribe 45, no 0,45. Al lado de cada precio ves a qué markup equivale y el margen sobre la venta.

**Combos.** Un combo se arma con otros productos (un pack x5, un kit). **+ Nuevo combo**: nombre, SKU, buscás cada componente y su cantidad, y opcionalmente un markup. No tiene stock propio: se puede vender mientras haya de todos sus componentes, y al despacharlo se descuentan los componentes. **Revisar** avisa si el costo guardado no coincide con la suma de los componentes; en **Detalles → Editar → Guardar y reparar** se corrige.

**Cajas.** Funcionan igual que los combos, pensadas para bultos cerrados (caja x12 para mayoristas). Un combo se puede convertir en caja y al revés desde **Detalles**.

**Fraccionados.** Para lo que comprás entero y vendés también por partes (una bolsa de 500 g que se vende en 250, 100 y 25 g). **+ Nuevo fraccionado**: elegís el producto entero, cuánto trae y la porción más chica; **Sugerir las habituales** arma las presentaciones (mitad, quinto, décimo…). Cada presentación es un producto con su SKU que podés publicar en la tienda. Su precio es la parte proporcional del entero más un **recargo** (vacío = el habitual: mitad +10 %, quinto +15 %, décimo +30 %, veinteavo +50 %). Al venderla se descuenta su parte del producto entero, así que el stock del entero puede quedar con decimales (por ejemplo 19,5 bolsas). Si una presentación ya existía como producto suelto con stock, ese stock pasa al entero.

## Importar productos desde Excel o CSV

En **Catálogo → 📥 Importar desde Excel/CSV** cargás muchos productos de una vez.

1. Armá un Excel (.xlsx) o CSV con **una fila por producto** y los títulos en la primera fila. Con **Descargar plantilla** bajás uno de ejemplo.
2. Columnas que reconoce: SKU, Nombre, Fabricante, Marca, Categoría, Subcategoría, Precio, Precio anterior, Se vende por bulto de, Novedad, Stock, Costo, Stock mínimo, EAN, SKU del proveedor, Peso (kg), Largo, Ancho, Alto, Litros, Descripción y Fotos (direcciones https, separadas por | o una por línea). Solo el SKU es obligatorio. Las demás columnas se ignoran.
3. Elegí el archivo y tocá **Revisar archivo**: muestra cuántos productos son nuevos, cuáles se actualizan, el stock inicial y las filas con errores (con el número de fila del Excel), **sin cambiar nada todavía**.
4. Si está bien, tocá **Importar**.

Opciones:
- **Publicar en la tienda**: marca todos los productos del archivo para la tienda online.
- **Stock inicial**: la columna Stock entra como un lote en el depósito elegido, **solo en productos nuevos** (si el SKU ya existía no se suma, para no duplicar stock).
- **Actualizar existentes**: si el SKU ya está en Vixan, se actualiza con los datos del archivo. Las celdas vacías no borran nada.

**Exportar todo el catálogo:** en **Catálogo** los botones **Excel** y **CSV** bajan todas las columnas (las mismas de la plantilla, más tipo de ítem, si está en la tienda o en Woo y un precio por cada lista). El PDF baja solo lo que ves en la tabla. Se exportan los productos que se ven según los filtros.

Sirve también para actualizar precios en masa: exportá el catálogo, cambiá los precios en Excel y volvé a importarlo. Las columnas de solo lectura (tipo, tienda, Woo y listas de precios) se ignoran al importar. Los archivos .xls muy antiguos hay que guardarlos antes como .xlsx o CSV.

## Tu tienda online

Si tenés tienda online de Vixan, se maneja desde el menú **Ecommerce** (antes se llamaba Vixan Market). Muestra los productos que marcás para publicar, con el precio de la lista que elijas y el stock disponible.

- **Qué productos se ven**: en **Catálogo**, editá el producto y marcá **Publicar en la tienda**. Los productos sin precio en la lista de la tienda no se muestran.
- **Datos para la tienda** (en la misma ficha): subcategoría, venta por bulto (por ejemplo de a 6 unidades), precio anterior para mostrarlo como oferta, novedad y descripción.
- **Fotos**: en **Catálogo**, botón **📷 Fotos** de cada producto (o desde Detalles). Elegí una o varias fotos de tu computadora o celular: se achican solas antes de subirse, así la tienda carga rápido. La primera es la principal; con las flechas cambiás el orden y con ✕ borrás. Hasta 12 por producto. También podés seguir cargando direcciones https en el campo **Fotos** de la ficha: se muestran después de las subidas.
- **Lista de precios**: en **Ecommerce → Mi tienda**. Ahí también ves cuántos productos están publicados y **Ver qué publica** muestra la lista exacta.
- **Ocultar productos** sin desmarcarlos: cargá sus SKU en **SKUs que no se muestran en la tienda**.
- **Cuándo se ven los cambios**: si tu tienda tiene la **publicación automática** activada (Mi tienda → Publicación automática), los cambios de productos, precios y stock aparecen en la tienda en pocos minutos. El estado muestra la última publicación y si hay cambios pendientes; con **Publicar ahora** no esperás.

### Compradores con cuenta

Los comercios se registran en la tienda (**Ingresar → Crear cuenta**) con su razón social, CUIT, contacto y dirección. La cuenta queda **pendiente** hasta que la apruebes.

- En **Ecommerce → Compradores** ves las cuentas, las pendientes primero. Elegí la **lista de precios** de cada comprador y tocá **Aprobar**: le llega un email y, cuando ingresa, la tienda le muestra los precios de esa lista en todas las páginas y en su pedido. Los productos sin precio en su lista le aparecen como "Consultar precio".
- Los visitantes sin cuenta ven el precio de la lista de la tienda (Mi tienda → Lista de precios).
- Cada cuenta queda vinculada a un cliente de **Clientes** (se busca por CUIT o email; si no existe, se crea con la etiqueta Tienda).
- **Rechazar** o **Bloquear** cierra el acceso. **🔑** genera una contraseña nueva: se muestra una vez y, si configuraste el correo, se le envía al comprador.
- Si el comprador olvida la contraseña, la recupera solo desde la tienda (**¿Olvidaste tu contraseña?**): recibe un enlace que vence en 1 hora.

### Compras y cobros en la tienda

Los clientes con cuenta aprobada confirman el pedido en la tienda (**Mi pedido → Finalizar compra**): eligen retiro o envío, la forma de pago y pueden dejar una nota. Los precios y el stock se calculan en Vixan en ese momento, con la lista del cliente.

- El pedido entra a **Ecommerce → Pedidos** con número **VT-…**, en estado **pendiente**, y **reserva el stock**. Te llega un email con el detalle y al cliente otro con la confirmación (y los datos para transferir, si eligió transferencia).
- **Mercado Pago**: el cliente paga en Mercado Pago y vuelve a la tienda. Cuando el pago se aprueba, el pedido se marca **Pagado** y pasa a **Para armar** solo. Si no paga en el plazo que configures (48 h por defecto), el pedido se cancela y el stock se libera. Desde el detalle del pedido puede volver a intentar el pago.
- **Transferencia** y **a coordinar**: marcás el pago a mano en el pedido cuando lo recibís.
- El cliente ve sus pedidos, el estado y el pago en **Mi cuenta → Mis pedidos**.
- **Avisos por email al comprador** (si configuraste el correo y está tildado en Cobros y envíos): cuando el pedido pasa a **Para armar** ("estamos preparando tu pedido"), cuando está **listo para retirar** (pasa a Para despachar con retiro, con la dirección y el horario), cuando sale el envío (**Enviado**, con el transporte y el número de seguimiento si los cargaste), cuando se **entrega** y si se **cancela**. Se envían en el minuto siguiente al cambio, se haga desde donde se haga. Si el pago llegó por Mercado Pago no se repite el aviso de preparación, porque el email de pago ya lo dice.
- Los renglones del pedido llevan el precio final (con descuento e IVA), así se facturan igual que los demás pedidos.

En **Mi tienda → Cobros y envíos** configurás:
- **Formas de pago**: Mercado Pago (con el Access Token de producción, que se comprueba al guardar), transferencia (con tus datos bancarios) y pago a coordinar.
- **Envío**: retiro en el depósito (dirección y horario) y envío a coordinar (el costo se arregla después).
- **Condiciones de compra**: compra mínima inicial (se avisa, no se exige), descuento por volumen, si las listas incluyen IVA y qué IVA se suma. Se publican con el catálogo, así la tienda muestra lo mismo que cobra el checkout.

**Cómo conseguir el Access Token de Mercado Pago**: entrá a mercadopago.com.ar/developers con tu cuenta → **Tus integraciones → Crear aplicación** (tipo "Pagos online", producto "Checkout Pro") → **Credenciales de producción** → copiá el **Access Token** (empieza con `APP_USR-`) y pegalo en Cobros y envíos.

### Correo para avisos

En **Mi tienda → Correo para avisos** cargá una casilla de tu dominio (en DonWeb: panel del hosting → Correo). Normalmente: servidor `mail.tudominio.com.ar`, seguridad **SSL (puerto 465)**, usuario y contraseña de la casilla. Con **Enviar email de prueba** comprobás que funcione. Vixan lo usa para avisarte de cuentas nuevas, confirmarle al comprador que su cuenta está aprobada y enviar los enlaces para recuperar contraseñas.

### Diseño de la tienda

En **Ecommerce → Diseño** cambiás lo que se ve en la tienda sin tocar código. Al tocar **Guardar diseño**, la tienda se actualiza sola en unos minutos (con la publicación automática activada).

**Portada.** Elegí cómo se muestra:

| Opción | Cómo se ve | Medida ideal de cada imagen |
|---|---|---|
| **Carrusel** | De 1 a 3 imágenes de ancho completo que pasan solas cada tantos segundos (4 a 12). Se frena cuando el mouse está encima y se puede deslizar con el dedo | 1600 × 500 px |
| **Dos banners** | 2 imágenes una al lado de la otra (en el celular, una abajo de la otra) | 1200 × 600 px |

Cada imagen puede llevar título, texto y enlace; los tres son opcionales. Sin imagen, se usa el color de la marca. Los espacios sin imagen ni título no se muestran. Las imágenes se achican solas antes de subirlas. Si cambiás de Carrusel a Dos banners y guardás, la tercera imagen se borra.

**Bloques "Ofertas para tu negocio" y "Lo más pedido".** Cambiás el título y la bajada de cada bloque y su imagen principal, la vertical que acompaña a los productos (ideal 600 × 800 px), con su título, texto y enlace.

**Información de compra en la ficha de producto.** Los textos de pagos, envíos y devolución que aparecen debajo del botón de compra, los textos de sus enlaces, la modalidad y el texto de stock disponible. Si dejás vacía la devolución, no se muestra.

**Página Mayoristas.** El texto de presentación, las formas de pago y los términos y condiciones (a esas secciones llevan los enlaces de la ficha).

En **Enlace al tocarlo** podés elegir de la lista (Ofertas, Novedades, una categoría…) o escribir una dirección. **Volver al diseño original** borra tus cambios y las imágenes subidas.

## Facturar con ARCA

Vixan emite facturas A, B o C con CAE a nombre de tu CUIT y verifica los CUIT de tus clientes en el padrón de ARCA. La conexión se arma en **Configuración → Facturación electrónica (ARCA)** con un asistente paso a paso. Necesitás tu **clave fiscal nivel 3**.

Hay dos ambientes, cada uno con su propio certificado, y Vixan guarda los dos:

- **Prueba (homologación):** para practicar; las facturas no tienen validez fiscal.
- **Producción:** facturas reales.

Arriba del asistente hay una tarjeta por ambiente con su estado (Sin empezar, Falta el certificado, Falta verificar, Conectado) y cuál se usa para facturar. Tocá una tarjeta para ver sus pasos; con **Facturar en producción** (o en prueba) elegís dónde factura Vixan. Pasar de uno al otro no borra nada.

### Los pasos del asistente

1. **Datos fiscales**: razón social, CUIT, condición frente al IVA y punto de venta, en **Datos de facturación**. Con el certificado cargado aparece **Completar con los datos de ARCA**, que trae razón social, condición y domicilio fiscal de tu constancia de inscripción.
2. **Preparar ARCA**:
   - Prueba: adherí **WSASS - Autogestión Certificados Homologación** desde el Administrador de Relaciones de Clave Fiscal. WSASS no se puede delegar: si facturás como empresa, entrá con tu CUIT personal y después elegís a la empresa como representada.
   - Producción: tené adheridos **Administración de Certificados Digitales** y **Administrador de Relaciones de Clave Fiscal**.
3. **Pedido de certificado**: Vixan genera la clave privada (queda guardada en Vixan, nunca se muestra) y descarga el archivo `.csr`.
4. **Pedir el certificado y cargarlo**:
   - Prueba: en WSASS → **Nuevo Certificado**, nombre `vixan`, pegá el contenido del `.csr` (abrilo con el Bloc de notas) y copiá el certificado que devuelve.
   - Producción: en **Administración de Certificados Digitales** → **Agregar alias** `vixan`, subí el `.csr` y descargá el `.crt`.
   - En Vixan, subí el archivo o pegá el texto y tocá **Guardar certificado**. Vixan avisa si el certificado es de otro ambiente o no corresponde al último pedido.
5. **Autorizar los servicios**, cada uno para el certificado `vixan`:
   - **Facturación electrónica (wsfe)**: obligatorio.
   - **Consulta de Constancia de Inscripción (ws_sr_constancia_inscripcion)**: recomendado, para verificar los CUIT de tus clientes.
   - Prueba: en WSASS → **Crear autorización a servicio**, con CUIT representado = el CUIT que factura.
   - Producción: **Administrador de Relaciones → Nueva relación → ARCA → WebServices**, eligiendo el certificado como representante.
6. **Punto de venta** (sólo producción): en **Administración de puntos de venta y domicilios**, creá uno para Web Services y cargá ese número en Datos de facturación.
7. **Verificar la conexión**: revisa todo junto y dice qué hacer en cada punto que falle:
   - datos y certificado (vigencia y que sea del mismo CUIT);
   - servidores de ARCA;
   - autorización para facturar;
   - que el punto de venta esté habilitado para Web Services y no esté bloqueado;
   - último número autorizado;
   - autorización del padrón y que tus datos coincidan con los de ARCA.

**Vencimiento**: el certificado dura unos dos años. 30 días antes, Vixan avisa en Facturación y en el asistente. Para renovarlo, repetí los pasos 3 y 4 en el mismo ambiente.

### Verificar los datos de tus clientes en el padrón

Con el servicio de Constancia de Inscripción autorizado:

- **En la ficha del cliente**: escribí el CUIT y tocá **Buscar en ARCA**. Completa razón social, condición frente al IVA y domicilio fiscal.
- **En la factura manual**: **Buscar en ARCA** al lado del CUIT completa nombre, condición y dirección.
- **En Clientes → Datos de clientes**:
  - La columna **ARCA** muestra el estado de cada cliente: Coincide, Diferencias, CUIT inactivo, No existe, CUIT inválido o DNI.
  - Los filtros de arriba separan sin verificar, con diferencias y con problemas.
  - **Verificar en ARCA** en un renglón muestra lo que dice ARCA y, si hay diferencias, permite **Usar los datos de ARCA**.
  - **Verificar en ARCA** en la barra verifica de a 100 clientes, y opcionalmente corrige las fichas.
- **Al facturar**: si la opción del asistente está tildada (viene tildada), Vixan confirma en el padrón la condición del cliente antes de pedir el CAE. Si no coincide, manda ARCA: la factura sale con la letra correcta, la ficha se corrige y el resultado lo avisa. A un CUIT inactivo no se le factura.

El padrón sólo se consulta por CUIT o CUIL: con DNI se factura como Consumidor Final. Las consultas se guardan 30 días. Si el servicio no está autorizado, Vixan factura igual, con los datos de la ficha.

### Si da error

- **"600 ValidacionDeToken"**: el certificado no representa a ese CUIT. Revisá que el CUIT representado de la autorización sea el mismo que el de Datos de facturación.
- **"Este certificado no corresponde al último pedido"**: generaste un pedido nuevo después de crear el certificado. Usá el `.csr` más reciente y repetí el paso 4.
- **"El certificado no está autorizado para facturar"** o **"...para consultar el padrón"**: falta el paso 5 para ese servicio.
- **"El punto de venta N no está habilitado para Web Services"**: el diagnóstico lista los habilitados; cargá uno de esos en Datos de facturación.

Más información en el [manual de WSASS de ARCA](https://www.afip.gob.ar/ws/WSASS/html/introduccion.html).

### Logo, percepción de IVA y aviso de deuda

- **Logo:** en **Configuración → Datos de facturación**, tocá **Subir logo** y elegí una imagen PNG o JPG de tu computadora. Sale en facturas, notas de crédito y débito, y remitos. Ahí mismo está **Email CC**, el correo que va en copia cuando Vixan mande comprobantes por mail.
- **Percepción de IVA:** en **Configuración → Percepción y deuda**, activala y cargá la alícuota (y la reducida para lo gravado al 10,5 %), el mínimo de percepción, el mínimo de venta y desde qué fecha. Se aplica a facturas A (por defecto sólo a Responsables Inscriptos), se suma al total y entra a los libros. En la factura manual aparece la casilla **Percepción de IVA**: se tilda sola cuando corresponde y se puede destildar. Confirmá la alícuota con tu contador.
- **Aviso de deuda:** en la misma pestaña, activá **Avisar cuando un cliente tiene deuda** y elegí qué canales cuentan. Al cargar un pedido aparece un cartel si el cliente tiene pedidos impagos (no impide tomarlo). Mercado Libre nunca cuenta.
- **Nota de crédito automática:** también se prende desde esa pestaña.

### Facturar

1. Revisá que cada cliente tenga su **condición frente al IVA** y su CUIT o DNI. Los pedidos de WooCommerce los traen solos del checkout; los de otros canales se cargan en **Clientes → Datos de clientes**. Si un cliente no tiene datos, se lo factura como Consumidor Final.
2. En **Facturación → Facturación**, elegí el período (o tocá **‹ Mes / Este mes / Mes ›**). Arriba hay seis tarjetas: sin facturar, facturado (con el % de lo facturable), facturable del período, notas de crédito, cancelados y lo emitido según ARCA. Tocar una tarjeta filtra la tabla.
3. Tildá los pedidos y tocá **Facturar seleccionadas**, o **Facturar todo** para los pendientes del filtro. También podés usar **Emitir factura** en cada fila. La letra se elige sola: si sos Responsable Inscripto, A para Responsables Inscriptos y Monotributistas y B para el resto; si sos Monotributista o Exento, C.
4. En **Comprobantes emitidos**, tocá **Imprimir** para ver la factura con el QR y guardarla como PDF.

### Factura manual, notas de crédito y de débito

**Factura manual** (para una venta sin pedido): elegí el tipo de comprobante (factura con letra automática, nota de crédito o nota de débito), el cliente y los renglones. Cada renglón lleva **precio neto** (sin IVA), su **alícuota** (21 %, 10,5 %, 27 %, 5 %, 2,5 % o 0 %) e **impuestos internos** si corresponde. Los totales se calculan solos. No toca el stock.

- Una **nota de débito** (por ejemplo, intereses por pago fuera de término) o una nota de crédito manual piden el **comprobante asociado** como punto de venta y número, por ejemplo `5-123`.
- **Anular (NC)** en Comprobantes emitidos acepta un **importe**: si es menor al total, es una nota de crédito parcial (se reparte entre las alícuotas de la factura). Con **NC (resto)** se anula lo que falta. Cuando las notas de crédito cubren el total, la factura queda anulada.
- **Manuales emitidas** lista las facturas manuales. **Traer de ARCA** recupera un comprobante que ARCA autorizó pero no quedó en Vixan (por ejemplo, si se cortó la conexión).
- **Buscar comprobantes faltantes** revisa la numeración: huecos y números que ARCA autorizó después del último que tiene Vixan. Cada uno se puede traer con un clic.

### Pedidos cancelados que ya tenían factura

**Canceladas con factura** muestra los pedidos cancelados con factura vigente. Tildalos y tocá **Emitir NC** para anularlas. Si activás **Nota de crédito automática**, Vixan la emite sola cada vez que un pedido facturado pasa a cancelado.

### Exportar facturas

**Exportar facturas** baja lo emitido del mes o de un rango, en Excel, PDF o texto:
- **Resumen**: un renglón por comprobante con neto e IVA al 21 %, 10,5 %, 27 % y otras alícuotas, no gravado, impuestos internos y total. Las notas de crédito van en negativo.
- **Detalle**: un renglón por producto de cada comprobante.

## Envíos con transportistas

Desde **Transporte → Guías y etiquetas** (y desde **Pedidos**) preparás los envíos con Correo Argentino, Andreani, OCA o tu propio reparto. Vixan no se conecta a los correos: la guía la cargás vos y el seguimiento lo actualizás a mano.

1. **Despachar**: seleccioná los pedidos y tocá *Despachar…*. Elegí transportista y servicio, cargá la guía, los bultos y el peso. Si dejás tildado *Marcar como Enviado*, se descuenta el stock y, si el pedido es de tu tienda, el comprador recibe el aviso con el enlace de seguimiento.
2. **Etiqueta**: *Etiquetas* imprime una de 10 x 15 cm por bulto, con código de barras. Si todavía no tenés la guía, sale con el número de pedido.
3. **Planilla de entrega**: *Planilla de entrega* arma una hoja por transportista con los envíos, los totales y las firmas de quien entrega y quien retira.
4. **Muchas guías juntas**: *Cargar guías desde un archivo* acepta un CSV con las columnas *pedido* y *guía* (y *transportista* si querés). Primero tocás *Revisar* y ves qué se carga y qué no.
5. **Seguimiento**: *Cambiar seguimiento…* anota cada movimiento (En camino, En sucursal, No se pudo entregar…). *Entregado* también pasa el pedido a Entregado. Los filtros te muestran los pedidos sin guía o con más de 5 días en camino.
6. **Transportistas**: en la pestaña *Transportistas* (solo administradores) agregás otros o pegás el enlace de seguimiento del correo con `{guia}` donde va el número. Si no lo cargás, el botón te lleva al sitio del correo y copiás la guía con 📋.

7. **Cotizador de envíos**: compara tu flota propia con OCA y Andreani **desde tu ubicación**. Primero cargá en **Configuración → Costos** el *CP de origen de tus envíos* (el de tu depósito) y las *Zonas de tu flota propia* (nombre, rango de CP y precio por bulto de hasta 2 kg). Si no cargás el CP, Vixan usa el que figure en tu domicilio de facturación. Las tarifas de OCA y Andreani son estimaciones según la distancia entre tu CP y el destino (misma localidad, cercano, regional o larga distancia) y se ajustan en la misma pantalla.

## Privacidad de tus compradores

Vixan te ayuda a cumplir lo básico de la ley de protección de datos (25.326). Los textos son **plantillas orientativas**: leelas, adaptalas a tu negocio y, si podés, que las revise un profesional.

- **Ecommerce → Privacidad**: escribí o ajustá la *Política de privacidad* y los *Términos y condiciones*. Se publican solos en tu tienda (`/privacidad` y `/terminos`) y quedan enlazados en el pie. Si cambiás algo, la versión cambia. *Volver a las plantillas* restaura los textos originales.
- **Registro de compradores**: para crear la cuenta tienen que tildar que aceptan los términos y la política. Hay una segunda casilla, opcional, para recibir novedades. Abajo de la pantalla ves **quién aceptó y cuándo** (con la versión).
- **Mi cuenta (en la tienda)**: el comprador puede *Descargar mis datos*, activar o desactivar las novedades y *Borrar mi cuenta*. Al borrar se eliminan el acceso y los datos de contacto; los pedidos y facturas se conservan con el nombre o razón social y el CUIT, como exige la normativa fiscal. No se puede borrar la cuenta si hay pedidos en curso o pagos pendientes.
- **Mails masivos → Autorizados**: solo aparecen quienes aceptaron recibir novedades. Cada uno tiene su enlace de baja, que tiene que ir en todo mail de marketing que le mandes. Los avisos de pedidos no son marketing. A los clientes que ya tenías cargados no se les puede mandar marketing hasta que acepten.
- **Cookies**: la tienda usa solo lo necesario para la sesión y el pedido, así que no hace falta un banner. Si más adelante sumás Google Analytics o el píxel de Meta, vas a necesitar uno.
- **Tu propio ingreso a Vixan**: la primera vez hay que aceptar los términos y la política de Vixan. Se pueden leer desde la pantalla de ingreso.

## Cobranzas

En **Finanzas → Cobranzas** ves lo que te deben tus clientes y registrás los cobros.

- **Deudores**: cada cliente con lo que debe, cuánto está vencido y hace cuántos días. Los botones de arriba filtran por antigüedad (1 a 30, 31 a 60, 61 a 90, más de 90 días). *Detalle* muestra los pedidos. Cuentan como deuda los pedidos sin pagar que no son de Mercado Libre, Mercado Pago ni contra entrega.
- **Cobrar**: elegí la forma de pago, la cuenta donde entró la plata y el importe. Se aplica primero a los pedidos más viejos; podés cambiar cuánto va a cada uno y cobrar de a partes. Cuando un pedido queda completo pasa a *Pagado*. Se imprime el **recibo** en A4.
- **Recibos**: lista de todos los cobros. Si te equivocaste, *Anular* deja los pedidos otra vez con deuda (no se puede si el cobro ya está conciliado con el banco: primero deshacé esa conciliación).
- **Recordatorios**: tildá clientes y tocá *Enviar recordatorio* (sin tildar, va a todos los que tienen atraso). Necesitás tener configurado el correo. No se le vuelve a avisar a alguien antes de 3 días, salvo que lo indiques.
- **Configuración**: plazo de pago general (días), tus datos para pagar y un texto adicional para el recordatorio. El plazo de cada cliente se carga en su ficha (*Plazo de pago*).

### Conciliar con el banco o Mercado Pago
En **Contabilidad → Bancos** subís el extracto (CSV o Excel con *fecha* e *importe*, o *débito* y *crédito*) de cada cuenta, incluida la de Mercado Pago, y Vixan propone con qué cobro coincide cada línea. Los recibos de Cobranzas aparecen como opción, y un solo depósito puede cubrir varios pedidos. En Mercado Pago, si lo acreditado es menos que la venta (hasta 30 % menos), Vixan lo propone como "venta menos comisión" y, al conciliar, anota la comisión como gasto.

## Contabilidad

El menú tiene dos grupos para esto, ordenados como en OnBox:

- **Contabilidad**: Libro diario, Mayor y saldos, Balance, Bienes de uso, Libros de IVA (Resumen, Posición mensual, Libro IVA Compras, Libro IVA Ventas, Provincias y Tipos de impuesto) y Plan de cuentas.
- **Flujo de caja**: Caja y movimientos, Bancos, Cheques y Préstamos.

Arman los libros a partir de lo que ya está en Vixan: facturas, compras, Flujo de caja, cobros, cheques, préstamos y bienes de uso. Casi todas las pantallas tienen arriba el período (desde, hasta y los botones **‹ Mes / Este mes / Mes ›**) y se exportan a Excel, CSV o TXT. Revisá todo con tu contador antes de presentar una declaración jurada.

**Lo primero: subir los datos de ARCA.** Cada mes, en ARCA → **Mis Comprobantes**, bajá **Emitidos** y **Recibidos** (CSV o Excel). Subilos en **Libros de IVA → Libro IVA Ventas** y **Libro IVA Compras** con el botón **Subir Mis Comprobantes**. Así entran las ventas que no pasaron por Vixan y las facturas de proveedores que no cargaste. Subir el mismo archivo dos veces no duplica nada.

| Pantalla | Qué muestra y qué se hace |
| --- | --- |
| Libro diario | Los asientos automáticos (ventas, compras, gastos, cobros, cheques, préstamos, bienes de uso) y los **asientos manuales** (sueldos, pago de impuestos, apertura, ajustes). **Ver** filtra En blanco o Por fuera. **Cambiar cuenta** corrige la cuenta de un renglón sólo en ese asiento (queda marcado y se puede deshacer). **Cobros del período**: un cobro entra al diario cuando le elegís dónde quedó la plata |
| Mayor y saldos | Sumas y saldos de cada cuenta, también En blanco o Por fuera. Tocá una cuenta para ver su mayor con saldo inicial y final |
| Balance | **Foto de hoy**: lo que el sistema sabe que tenés (caja, cobros a rendir, clientes que deben, mercadería a costo, cheques en cartera, bienes de uso) y debés (proveedores, préstamos, cheques emitidos), con de dónde sale cada número y lo que todavía falta. **Resultado del período en blanco y por fuera**. Con el botón **Balance contable** ves el armado con el libro diario |
| Bienes de uso | Alta de cada bien (con su cuenta propia en el plan), amortización anual o mensual, venta o baja, y **dar de baja los tildados** de una vez. Los bienes por fuera no entran al diario |
| Libros de IVA → Resumen | **Plata perdida** (IVA de facturas B de compras; la sobretasa de IIBB de Mercado Pago aparece cuando se conecte Mercado Pago) y **plata parada** (créditos de IIBB, retenciones de Ganancias, saldo de IVA a favor). IVA del mes, ventas sin factura, **Lo que hay que hacer** y **Reporte para el contador** |
| Libros de IVA → Posición mensual | Mes por mes: débito, crédito, saldo técnico y de libre disponibilidad que pasan al mes siguiente, percepciones y retenciones, IVA a pagar, impuestos internos e Ingresos Brutos |
| Libros de IVA → Libro IVA Compras | Las órdenes de compra con datos de factura y lo que sólo está en ARCA. Por defecto el IVA se computa sólo con factura A, M o despacho (se cambia en Tipos de impuesto) |
| Libros de IVA → Libro IVA Ventas | Las facturas de Vixan y las que sólo están en ARCA, con numeración y faltantes. Las facturas de prueba (homologación) no entran |
| Libros de IVA → Provincias | Ventas por provincia para Ingresos Brutos (Convenio Multilateral). Cargá la alícuota de cada provincia para ver el estimado |
| Libros de IVA → Tipos de impuesto | Cómo se trata cada impuesto y en qué mes entra una factura de compra |
| Plan de cuentas | El plan modelo de Vixan o el tuyo: crear, renombrar o desactivar cuentas, y elegir a qué cuenta va cada asiento automático, cada categoría de gasto y cada proveedor que sólo está en ARCA |
| Flujo de caja → Bancos | Subí el extracto del home banking; Vixan sugiere con qué coincide cada movimiento y concilia de una vez los de coincidencia alta. **Cobros de tienda**: a qué cuenta entra la plata de cada canal, para que sus cobros entren solos al diario |
| Flujo de caja → Cheques | A cobrar (en cartera, vencidos, esta semana, este mes) y a pagar (sin debitar, vencidos, esta semana, este mes), con cada paso: depositar, endosar, rechazar, debitar |
| Flujo de caja → Préstamos | Simulación de cuotas (sistema francés o alemán, IVA sobre intereses, otros cargos), deuda de corto y largo plazo y pago de cada cuota |

**En blanco y por fuera**: cada movimiento de **Caja y movimientos** y cada asiento manual tiene el campo **Fiscal**. Las ventas y compras con factura son en blanco.

**Un gasto que paga una factura de compra** no se cuenta dos veces: cargalo con la categoría **Pagos a proveedores**, o Vixan lo reconoce solo si hay una factura del mismo mes por el mismo total.

**Para abrir la caja** (y que el Balance muestre Caja y bancos): en **Caja y movimientos**, cargá un **Aporte de socio** con el saldo inicial.

**Para que las compras entren al Libro IVA Compras**, completá los datos de la factura en **Reabastecimiento → Compras recibidas**: tipo de comprobante, fecha, punto de venta, número, CUIT del proveedor, netos por alícuota, exento, percepciones y otros tributos. Una orden sin esos datos no entra al libro ni al diario (el Resumen avisa cuántas faltan).

**Archivos para IVA Simple**: en cualquiera de los dos libros, **Archivos para IVA Simple** baja un .zip con los cuatro archivos del Libro IVA Digital del mes (comprobantes y alícuotas de ventas y de compras) para importar en ARCA.

## Módulos del menú

Los módulos están agrupados como en el menú de la izquierda; con el buscador de arriba del menú encontrás cualquiera por nombre. Casi todas las tablas se pueden buscar, filtrar, ordenar tocando el título de la columna y exportar a Excel o PDF.

| Grupo | Módulo | Para qué sirve |
| --- | --- | --- |
| General | Inicio | Ventas del mes, pedidos por estado, objetivo, margen, alertas de stock |
| General | Pedidos | Todos los pedidos de todos los canales: detalle, cambio de estado, etiquetas y remitos |
| General | Transporte | Despachos Flex y otros, comprobantes de entrega, cotizador de envíos y seguimiento |
| General | Presupuestos | Presupuestos a clientes; el botón "→ Pedido" lo convierte en pedido |
| Ventas | Venta entre sellers | Productos que ofrecés para que otros vendedores revendan, y liquidaciones |
| Ventas | Ecommerce | Tu tienda online propia, sus pedidos y promociones |
| Ventas | WhatsApp | Conversaciones y envíos masivos |
| Ventas | Mails masivos | Campañas y audiencias |
| Productos y stock | Catálogo y precios | Productos, costos (en pesos o dólares), precios por lista, combos, fraccionados y cajas |
| Productos y stock | Listas de precios | Crear y administrar listas de precio propio o calculadas |
| Productos y stock | Inventario y lotes | Stock disponible, lotes con vencimiento, traspasos entre depósitos, movimientos y envíos a Full |
| Productos y stock | Depósitos | Depósitos y cuántas unidades hay en cada uno |
| Productos y stock | Proyecciones | Ritmo de venta, días de stock y cuánto reponer; crea órdenes de compra en borrador |
| Compras | Reabastecimiento | Órdenes de compra y facturas de compra recibidas |
| Compras | Proveedores | Proveedores, marcas y fabricantes, y qué proveedor abastece cada marca |
| Compras | CC proveedores | Cuánto le debés a cada proveedor, vencimientos y calendario de pagos |
| Finanzas | Facturación | Facturas A, B y C con CAE de ARCA, factura manual con varias alícuotas, notas de crédito y débito, faltantes, exportación e impresión con QR |
| Finanzas | Resultados | Ganancia real por pedido y por plataforma, descontando todos los costos |
| Finanzas | Cuenta corriente | Servicios logísticos a facturar y cobros en efectivo a rendir |
| Finanzas | Impuestos | Retenciones, percepciones e IVA |
| Finanzas | Auditoría | Pedidos cancelados después de despachados: aprobar devuelve el stock |
| Flujo de caja | Caja y movimientos | Gastos, ingresos, aportes, retiros, cobranzas, deudores y cuentas bancarias |
| Flujo de caja | Bancos, Cheques, Préstamos | Extractos y conciliación, cheques a cobrar y a pagar, préstamos con sus cuotas |
| Contabilidad | Libro diario, Mayor y saldos, Balance, Bienes de uso, Libros de IVA, Plan de cuentas | Ver la sección Contabilidad |
| Clientes y canales | Clientes | Cartera (cuánto y cada cuánto compra cada uno) y datos de contacto |
| Clientes y canales | Integraciones | Canales y cuentas conectadas: Mercado Libre, WooCommerce y Ecommerce; qué sincroniza cada una (stock, precio, lista y recargo) |
| Clientes y canales | Gestión de integraciones | Publicaciones de Mercado Libre y si su stock coincide con el real |
| Cuenta | Análisis por cuenta | Ventas y margen por cada cuenta conectada |
| Cuenta | Configuración | Datos de facturación, conexión con ARCA, usuarios, descuentos por pago, costos y API |
| Cuenta | Soporte | Tickets de ayuda a Vixan |

## Problemas frecuentes

| Qué pasa | Qué hacer |
| --- | --- |
| "Usuario o contraseña incorrectos" | Revisá mayúsculas y espacios. Si no recordás la clave, pedísela al admin de tu cuenta |
| "Demasiados intentos" | Por seguridad se bloquea 15 minutos después de 10 intentos fallidos. Esperá y probá de nuevo |
| "La cuenta está suspendida" | Contactá a Vixan |
| Las etiquetas o el PDF no se abren | El navegador bloqueó la ventana emergente: permitila para el sitio de Vixan |
| Un pedido de Mercado Libre o WooCommerce no aparece | Revisá en Integraciones que la cuenta figure como Conectada. Si lo está, abrí un ticket en Soporte |
| "Sin permiso" al guardar algo | Tu usuario es Operador; pedíle a un admin que lo haga |
| "Las claves no tienen permiso de escritura" (WooCommerce) | En WordPress, editá la clave de la API y cambiá los permisos a Lectura/Escritura. Revisá también que el usuario de la clave sea Administrador o Gestor de tienda |
| "Ya hay una sincronización con WooCommerce en curso" | La sincronización automática está trabajando. Esperá unos minutos y probá de nuevo |
| Los clientes de WooCommerce entran sin DNI/CUIT | En Integraciones → WooCommerce → Conexión y sincronización → 3. Clientes, tocá "detectar / cambiar", elegí el campo correcto y volvé a importar clientes |
| "El CUIT … no es válido" o "Para factura A el cliente tiene que tener CUIT" | Corregí el CUIT en la ficha del cliente (11 números) y volvé a facturar |
| "Desde $10.000.000 hay que identificar al consumidor final" | Cargale DNI o CUIT al cliente: ARCA lo exige en ventas de ese monto o más |
| "El certificado no está autorizado para facturar" | En ARCA, Administrador de Relaciones → Nueva relación → Facturación Electrónica, eligiendo el certificado de Vixan. Tocá **Verificar ahora** en el asistente para ver qué más falta |
| "ARCA no respondió a tiempo" o "No se pudo conectar con ARCA" | Los servidores de ARCA a veces se caen. Esperá unos minutos y volvé a facturar: los pedidos que fallaron siguen como Pendiente |

Para cualquier otra cosa, abrí un ticket en **Soporte**.

## Verificación en dos pasos

Protege tu cuenta aunque alguien consiga tu contraseña: al entrar, Vixan te pide además un código de 6 números que cambia cada 30 segundos en tu celular.

1. Instalá en el celular **Google Authenticator**, **Microsoft Authenticator** o **Authy**.
2. En Vixan tocá **🔐 Verificación en dos pasos** (abajo en el menú) → **Activar**, escaneá el código QR con la app y escribí el código que te muestra.
3. **Guardá los 8 códigos de recuperación** (impresos o en tu gestor de contraseñas). Cada uno sirve una sola vez para entrar si perdés el celular.

Los administradores pueden hacerla obligatoria para todo el equipo en **Configuración → 🔐 Seguridad**, ver ahí la actividad de seguridad (ingresos, bloqueos, ingresos desde otro país) y **resetearla** a quien perdió el celular. Después de 5 contraseñas o códigos equivocados la cuenta queda bloqueada 15 minutos.
