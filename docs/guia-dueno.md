# Vixan — Guía del dueño

## Qué es Vixan

Vixan es un portal para que tus clientes gestionen sus pedidos de Mercado Libre, WooCommerce y otros canales en un solo lugar: despacho, stock, compras, finanzas y reportes. Cada cliente ve solo sus propios datos.

Hay tres tipos de usuario:

| Rol | Quién es | Qué puede hacer |
| --- | --- | --- |
| Superadmin | Vos, el dueño de Vixan | Crear y suspender clientes, entrar a la cuenta de cualquiera, todo lo demás |
| Admin | El responsable de cada cliente | Usar todos los módulos de su cuenta, crear usuarios, cambiar la configuración |
| Operador | Un empleado del cliente | Usar los módulos del día a día, sin tocar usuarios ni configuración |

## Dónde está cada cosa

| Qué | Dónde |
| --- | --- |
| El sistema funcionando | **https://app.vixan.com.ar** (Cloud Server de DonWeb, IP 201.32.133.236, con Cloudflare adelante) |
| El código y su historial | Repositorio privado **github.com/claudiomoscarelieve/vixan** |
| Qué cambió en cada versión | `CHANGELOG.md` en el repositorio. La versión instalada se ve en **Panel Vixan → Servidor** |
| Estas guías | Carpeta `docs/` del repositorio |
| Los datos (clientes, pedidos, conexiones) | Solo en el servidor, en `/opt/vixan/data`. Nunca se suben a GitHub |
| Las tiendas de los clientes | Código y diseño base en `tienda/` del repositorio (una carpeta por cliente en `tienda/clientes/`); portada, banners y textos de compra los cambia cada cliente en **Ecommerce → Diseño** (mandan sobre el config.json); datos del FTP y estado de la publicación en Vixan, en **Ecommerce → Mi tienda → Publicación automática** |

## Actualizar Vixan en el servidor

Cada versión nueva se publica en GitHub. Para instalarla:

1. En tu PC abrí **cmd** o **PowerShell** y conectate al servidor. El SSH de DonWeb usa el **puerto 5099** (figura como "Puerto SSH" en el panel de DonWeb), por eso va `-p 5099`:

```
ssh -p 5099 root@201.32.133.236
```

Si dice "Connection timed out", casi siempre es porque falta el `-p 5099`. Para copiar archivos con scp el puerto va con P mayúscula: `scp -O -P 5099 archivo root@201.32.133.236:/root/`.

2. Ya en el servidor (la línea empieza con `[root@vps…]#`), pegá:

```
cd /root/vixan && git pull && bash deploy/actualizar.sh
```

Hace una copia de la base, reemplaza solo el código y reinicia. Al final dice **"Vixan 1.x.x actualizado y funcionando"**. Tus datos no se tocan.

Desde la 1.16.0, quien tenga Vixan instalada como app (celular o computadora) ve la versión nueva la próxima vez que la abre: ya no hace falta Ctrl + F5. La app instalable vive en `public/manifest.webmanifest`, `public/sw.js` (guarda solo las pantallas, nunca los datos de `/api`), `public/offline.html` y los íconos de `public/pwa/`.

Si una versión nueva sale mal, volvé a la anterior con `bash /root/vixan/deploy/volver.sh 1.4.0` (cambiando el número; sin número te muestra las que hay). Para volver a la última: `bash /root/vixan/deploy/volver.sh ultima`.

### Conectar el servidor con GitHub (una sola vez)

El repositorio es privado, así que el servidor necesita una **clave de despliegue** de solo lectura:

1. En el servidor, generá la clave y mostrala:

```
ssh-keygen -t ed25519 -N "" -f /root/.ssh/vixan_github -C "servidor-vixan" && cat /root/.ssh/vixan_github.pub
```

2. Copiá la línea que empieza con `ssh-ed25519`.
3. En GitHub, en el repositorio **vixan → Settings → Deploy keys → Add deploy key**: título `Servidor DonWeb`, pegá la línea, dejá **sin marcar** "Allow write access" y tocá **Add key**.
4. En el servidor, decile a git que use esa clave y bajá el repositorio:

```
printf 'Host github.com\n  IdentityFile /root/.ssh/vixan_github\n  IdentitiesOnly yes\n' >> /root/.ssh/config && ssh-keyscan github.com >> /root/.ssh/known_hosts 2>/dev/null && rm -rf /root/vixan && git clone git@github.com:claudiomoscarelieve/vixan.git /root/vixan
```

Desde ahí, actualizar es el comando de arriba.

## Instalar Vixan en un servidor nuevo

Sirve si algún día cambiás de servidor o de plan. Lleva unos 30 minutos.

1. **Dominio:** en Cloudflare, el registro **A** `app` apunta a la IP del servidor, con **Proxy desactivado (nube gris)** hasta que el certificado HTTPS esté listo.
2. **Firewall de DonWeb:** permitidos los puertos 22, 80 y 443.
3. **Código:** conectá el servidor con GitHub como dice arriba (queda en `/root/vixan`).
4. **Datos:** si traés una base de otro lado, dejá la carpeta `data` en `/root/vixan-data`. Desde Windows usá **cmd** (no PowerShell) y `scp -O`:

```
scp -O -r C:\ruta\a\data root@IP-DEL-SERVIDOR:/root/vixan-data
```

5. **Instalar** (cambiando `tu@email.com` por tu email, que usa el certificado HTTPS):

```
bash /root/vixan/deploy/instalar.sh app.vixan.com.ar tu@email.com
```

6. Al final dice **"Vixan responde en el servidor"** y muestra el usuario y la contraseña del superadmin. Guardalos en un gestor de contraseñas.
7. Cuando **https://app.vixan.com.ar** abra bien, en Cloudflare pasá el registro `app` a **nube naranja** y en **SSL/TLS** elegí **Completo (estricto)**. No actives "Usar siempre HTTPS".

El instalador apaga la app de ejemplo que trae DonWeb en el puerto 3000 (la que corre con PM2) y Nginx, porque chocarían con Vixan.

## Primer ingreso y contraseñas

- El superadmin es el email que pusiste al instalar. La contraseña inicial quedó en el servidor: `grep ADMIN_ /opt/vixan/.env`.
- Cambiala desde Vixan con **Cambiar contraseña** (abajo del menú). Después de cambiarla, la del archivo `.env` ya no sirve.
- Si la perdés, en el servidor corré `bash /root/vixan/deploy/clave-superadmin.sh`: pone una nueva y te la muestra. No se borra nada.
- La contraseña de **root del servidor** cambiala con `passwd` estando conectado. No la pegues en ningún chat.

## Crear un cliente nuevo

Los clientes se crean desde el **Panel Vixan**, que solo ve el superadmin. Cada cliente nuevo arranca vacío, con un depósito "Central" y su usuario administrador.

1. Entrá con tu usuario de superadmin.
2. En el menú de la izquierda, al final, abrí **Panel Vixan** (grupo Plataforma).
3. Tocá **+ Nuevo cliente**.
4. Completá:
   - **Nombre del negocio**: cómo se va a ver en el sistema.
   - **Plan**: básico, estándar o pro. Por ahora es solo una etiqueta, no limita nada.
   - **Nombre del usuario**: la persona que va a entrar.
   - **Email de acceso** y **contraseña inicial** (mínimo 8 caracteres).
5. Tocá **Guardar**. Pasale a tu cliente el email y la contraseña.

**Otras acciones en la lista de clientes:**

- **Entrar**: abre la cuenta de ese cliente para revisar o darle soporte. También podés cambiar de cliente con el selector de arriba a la derecha.
- **Suspender**: le corta el acceso sin borrar sus datos. **Reactivar** lo devuelve.

## Tiendas de clientes (Vixan Tienda)

Vixan Tienda es la tienda online de cada cliente (carpeta `tienda/` del repositorio). Muestra los productos que el cliente marca para publicar, con el precio de su lista y el stock de Vixan. Los compradores con cuenta aprobada ven sus propios precios y compran con Mercado Pago, transferencia o pago a coordinar; los pedidos entran a Vixan y reservan stock.

Hay dos formas de tenerla:

| | Hosting compartido (PHP, por FTP) | Servidor con Node |
| --- | --- | --- |
| Costo | El más barato | Más caro |
| Precios y stock | Se actualizan cada vez que se publica (por ejemplo cada 15 minutos) | Al instante |
| Cómo se instala | Se publica por FTP desde el servidor de Vixan | `bash deploy/instalar.sh` en el servidor del cliente |
| Ejemplo | tutiendaconia.com.ar (DonWeb/Ferozo) | — |

Lo que sigue es para el **hosting compartido**, que es como está funcionando hoy. Vixan la publica solo (paso 4).

### Paso 1: preparar la cuenta del cliente en Vixan

1. Panel Vixan → **+ Nuevo cliente** (si no existe) y después **Entrar** en esa cuenta.
2. **Catálogo**: cargá los productos con **📥 Importar desde Excel/CSV** dejando tildado *Publicar en la tienda*, o editalos uno por uno y marcá **Publicar en la tienda**. En la ficha también van la subcategoría, la venta por bulto, el precio anterior (oferta), la descripción y las fotos (una dirección https por línea).
3. **Ecommerce → Mi tienda**:
   - **Nombre de la tienda** (se usa en los emails), **Lista de precios** y **Dirección de la tienda** con la dirección exacta, por ejemplo `https://tutiendaconia.com.ar`. Vixan solo acepta ingresos de compradores desde esa dirección. Tocá **Guardar**.
   - **Generar clave de la tienda**: copiala y guardala, no se vuelve a mostrar. Es la clave con la que la tienda lee el catálogo.
   - Copiá también el **ID de la tienda** (tarjeta "Conexión con Vixan Tienda"). No es secreto: habilita el ingreso de compradores.
   - **Cobros y envíos**: formas de pago (Mercado Pago con el Access Token de producción, transferencia con los datos bancarios, pago a coordinar), retiro y envío, compra mínima, descuento por volumen e IVA. Cómo sacar el Access Token está en la guía para clientes.
   - **Correo para avisos**: una casilla del dominio de la tienda (en DonWeb: servidor `mail.<dominio>`, SSL, puerto 465) y el **Nombre del remitente**. Probalo con **Enviar email de prueba**.

### Paso 2: la configuración de la tienda en el repositorio

Cada tienda tiene su carpeta `tienda/clientes/<cliente>/`, con:
- `config.json`: nombre, dirección, colores, avisos de la barra superior, banners, WhatsApp (con 549 adelante para celulares argentinos), textos de pago y envío, datos del FTP (`ftp.host`, `ftp.usuario`, `ftp.carpeta`) y la conexión con Vixan (`"fuente": "vixan"`, `"vixan": { "url": "https://app.vixan.com.ar" }`).
- `recursos/`: logo, favicon e imágenes de la tienda.

Las claves y el ID **no van en esa carpeta**: van en el archivo de claves del servidor (paso 4). Los cambios de `config.json` se hacen en el repositorio (pedímelos y los subo); si los editás directamente en el servidor, el próximo `git pull` los pisa o falla.

### Paso 3: el hosting y el dominio (solo la primera vez)

1. En el panel del hosting (DonWeb), agregá el dominio a la cuenta y dejá la carpeta `/public_html` vacía (si tiene una página de bienvenida o un `index.php`, movelo o borralo).
2. En Cloudflare, en la zona del dominio, creá dos registros **A**, `@` y `www`, con la **IP del hosting**, en nube **naranja**, y en **SSL/TLS** elegí **Flexible**. La tienda fuerza https y redirige `www` al dominio sola.
3. Tené a mano los datos del FTP: servidor (por ejemplo `a0131370.ferozo.com`), usuario y contraseña, y si acepta FTP con SSL/TLS.

### Paso 4: activar la publicación automática

Vixan publica la tienda solo: cada 3 minutos revisa si cambió algo que se ve en la tienda (productos, precios, stock, configuración de Mi tienda, lo cambiado en Ecommerce → Diseño o el diseño del repositorio) y, si cambió, sube por FTP únicamente los archivos que cambiaron. Si no cambió nada, no hace nada.

En la cuenta del cliente, **Ecommerce → Mi tienda → Publicación automática**:
1. **Diseño de la tienda**: la carpeta de `tienda/clientes/` de este cliente (por ejemplo `tutiendaconia`).
2. **Servidor FTP**, **Usuario**, **Contraseña** y **Carpeta en el hosting** (normalmente `/public_html`). Dejá tildada **Conexión segura** si el hosting acepta FTP con SSL/TLS. La contraseña queda guardada en Vixan y no se muestra en ningún otro lado.
3. **Probar conexión**: dice cuántos archivos hay en la carpeta y si son de la tienda.
4. Tildá **Publicar automáticamente cuando cambia algo** y tocá **Guardar**. Para no esperar, **Publicar ahora**.

El **Estado** muestra la última publicación (cuántos productos y archivos), si hay cambios sin publicar o el último error. Cada publicación queda también en el registro de eventos.

**La primera vez** puede dar el error "La carpeta … ya tiene archivos": es una protección para no pisar otro sitio. Si esos archivos son de la tienda (por ejemplo, una versión subida a mano), aparece el botón **Publicar reemplazando lo que hay**. El `.htaccess` anterior queda guardado como `.htaccess.vixan-respaldo`. Desde ahí Vixan sabe qué archivos son suyos y nunca toca otros. Si en esa carpeta ya publicaba el script del servidor (paso 5), no hace falta: la toma como propia.

Al actualizar Vixan, las tiendas con publicación automática se actualizan solas en los minutos siguientes (el cambio de código de la tienda también cuenta como cambio).

### Paso 5: publicar desde la línea de comandos (alternativa)

Solo si no usás la publicación automática (por ejemplo, para una prueba). **No uses las dos a la vez para la misma tienda**: si tenías la tarea programada de abajo, borrala al activar la publicación automática con `crontab -e` (borrá la línea de la tienda, guardá con Ctrl + O y salí con Ctrl + X) o con `crontab -r` si es la única tarea.

1. Archivo de claves (con `nano /root/.tienda-<cliente>.env`), tres líneas con los datos entre comillas simples:
   ```
   VIXAN_TIENDA_ID='el ID de la tienda'
   VIXAN_TIENDA_CLAVE='vt_...'
   VIXAN_FTP_CLAVE='contraseña del FTP'
   ```
   Guardá con **Ctrl + O**, Enter, salí con **Ctrl + X** y protegelo: `chmod 600 /root/.tienda-<cliente>.env`. Usá `nano` para cargar claves: los comandos que piden datos con `read` se rompen al pegarlos desde PowerShell (aparece `[200~`).
2. Script (pegá todo el bloque junto):
   ```
   cat > /root/publicar-<cliente>.sh <<'FIN'
   #!/bin/bash
   set -a; . /root/.tienda-<cliente>.env; set +a
   cd /root/vixan/tienda || exit 1
   [ -d node_modules ] || npm ci --omit=dev --silent
   exec flock -n /tmp/tienda-<cliente>.lock node publicar.js --config clientes/<cliente>/config.json "$@"
   FIN
   chmod 700 /root/publicar-<cliente>.sh
   ```
3. Publicar: `bash /root/publicar-<cliente>.sh` (la primera vez, si hay archivos que no son de la tienda: `--forzar`).

### Paso 6: probar la tienda antes de anunciarla

Usá una ventana de incógnito (Ctrl + Shift + N) para no mezclar sesiones.

1. **Cuenta**: en `https://<dominio>/cuenta/` creá una cuenta con otro email tuyo. Tienen que llegar dos emails (a vos el aviso, al comprador la confirmación). Aprobala en **Ecommerce → Compradores** eligiendo su lista: llega el email de cuenta aprobada.
2. **Precios**: ingresá con esa cuenta y revisá que los precios sean los de su lista.
3. **Pedido con transferencia**: agregá productos, **Mi pedido → Finalizar compra**, elegí retiro y transferencia y confirmá. Tiene que aparecer el pedido **VT-…** con tus datos bancarios, en Vixan → **Ecommerce → Pedidos** como pendiente (con el stock reservado), y llegar los emails. Marcá el pago como Pagado en Vixan y revisá que en **Mi cuenta → Mis pedidos** figure pagado.
4. **Mercado Pago**: creá un producto de prueba de $100, publicalo, compralo con Mercado Pago pagando con **otra cuenta o tarjeta** (no se puede pagar a la propia cuenta vendedora). Al volver tiene que decir "¡Listo! Recibimos el pago de tu pedido" y en Vixan figurar **Pagado** y **Para armar**. Devolvé la plata desde Mercado Pago (**Actividad → el pago → Devolver dinero**) y cancelá el pedido en Vixan.

### Si algo falla en la tienda

| Qué pasa | Qué hacer |
| --- | --- |
| La publicación automática da error | El mensaje está en **Mi tienda → Publicación automática → Estado**. **Probar conexión** dice si el problema es el usuario, la contraseña, la carpeta o la conexión segura. Después de un error, Vixan reintenta cada 15 minutos o cuando cambia algo |
| "Falta la conexión con Vixan" al publicar con el script | El archivo de claves no tiene `VIXAN_TIENDA_CLAVE` o está vacía: revisalo con `nano` |
| "La carpeta … ya tiene archivos" | Ver el paso 4: si son de la tienda, **Publicar reemplazando lo que hay** (o `--forzar` con el script) |
| Vixan rechaza la clave de la tienda | Se generó una nueva o se desconectó la tienda: generá otra en Mi tienda y cambiala en el archivo de claves |
| La tienda muestra productos de ejemplo | La publicación nunca terminó bien: mirá el Estado en Publicación automática |
| Un producto no aparece | Tiene que estar marcado para publicar, activo, con precio en la lista de la tienda y fuera de los SKUs ocultos. **Mi tienda → Ver qué publica** muestra la lista exacta |
| El comprador no puede ingresar o registrarse | **Mi tienda → Dirección de la tienda** tiene que coincidir con la dirección real, Con la publicación automática se corrige sola en unos minutos; con el script, el archivo de claves tiene que tener `VIXAN_TIENDA_ID` |
| Un botón no hace nada o se ve una versión vieja | Ctrl + F5. Si sigue: Cloudflare → **Caching → Purge Everything** |
| No llegan los emails | **Mi tienda → Correo para avisos → Enviar email de prueba**: el mensaje de error dice qué falta. Revisá también el correo no deseado |
| El remitente aparece como "ayuda" u otra palabra | Completá **Nombre del remitente** en Correo para avisos |
| Mercado Pago no acepta el Access Token | Tiene que ser el de **producción** (empieza con `APP_USR-`), copiado completo |
| El pago se aprobó pero el pedido sigue pendiente | Al volver a la tienda se verifica solo. Si el comprador cerró la ventana, depende de la notificación de Mercado Pago: el servidor tiene que tener `PUBLIC_URL=https://app.vixan.com.ar` en `/opt/vixan/.env` |
| Un pedido con Mercado Pago se canceló solo | No se pagó dentro del plazo (48 h por defecto, se cambia en Cobros y envíos). El stock se liberó |
| PowerShell no deja escribir | Hiciste clic adentro y quedó en modo selección: apretá **Esc**. Para que no pase: clic derecho en la barra de título → Propiedades → destildá "Modo de edición rápida" |

## Copias de seguridad

- El servidor guarda una copia diaria de la base en `/var/backups/vixan` (últimos 7 días) y otra antes de cada actualización.
- En **Panel Vixan → Servidor** descargá una copia una vez por semana y guardala fuera del servidor.
- En ese mismo panel ves la versión instalada, el disco y la memoria.

## Guía para tus clientes

El uso diario (usuarios de cada cuenta, despachos, etiquetas, stock, catálogo y precios, importación desde Excel, WooCommerce, la tienda con cuentas de compradores, checkout y Mercado Pago, correo para avisos, facturación con ARCA, percepción de IVA, aviso de deuda, contabilidad y la lista de módulos) está en `docs/guia-clientes.md`. Lo que cambia en cada versión está en `CHANGELOG.md`. Esa guía no menciona el servidor ni el Panel Vixan, así que podés compartirla con ellos.

## Probar Vixan en tu computadora (opcional)

Sirve para mirar una versión nueva sin tocar el servidor. Necesitás Node.js 22.9 o más nuevo (nodejs.org).

1. Bajá el código: en GitHub, **Code → Download ZIP**, y descomprimilo.
2. Abrí **cmd** en la carpeta que tiene `package.json`.
3. `npm.cmd install` y después `npm.cmd start`. Usá `npm.cmd` y no `npm`: PowerShell bloquea `npm`.
4. Abrí **http://localhost:3000**. Entrás con `demo@vixan.com` / `demo1234` (datos inventados).

No lo dejes prendido mientras usás el servidor con WooCommerce conectado a la misma tienda: sincronizarían dos veces.

## Si algo falla

| Qué pasa | Qué hacer |
| --- | --- |
| Error 524 de Cloudflare | Vixan tardó más de 100 segundos. Corré `journalctl -u vixan -n 50 --no-pager` y mandame lo que aparece |
| Error 525 o 526 de Cloudflare | Poné el registro `app` en nube gris, esperá unos minutos, probá la página y volvé a nube naranja |
| "ERR_SSL_PROTOCOL_ERROR" al abrir la página | El certificado todavía no está: `systemctl restart caddy`, esperá un minuto y recargá |
| `ssh` o `scp` dicen "Connection refused" o "Connection closed" | Revisá el puerto 22 en el Firewall de DonWeb; para `scp` usá `-O` |
| "Host key verification failed" al usar `scp` | Lo estás escribiendo adentro del servidor: escribí `exit` y corrélo en tu PC |
| `git pull` dice "Permission denied (publickey)" | Falta la clave de despliegue: repetí "Conectar el servidor con GitHub" |
| "Vixan no responde" al instalar o actualizar | `journalctl -u vixan -n 50 --no-pager` y mandame lo que aparece |
| Necesitás reiniciar Vixan | `systemctl restart vixan` |
| Ver qué ocupa la memoria | `ps aux --sort=-rss \| head -8` |

## Seguridad (desde 1.22)

- **Llave de cifrado**: `VIXAN_CLAVE_CIFRADO` en `/opt/vixan/.env` cifra los tokens y claves guardados (AES-256). `actualizar.sh` la crea la primera vez. **Guardá una copia del `.env` fuera del servidor**: sin esa llave, una copia de la base no recupera los tokens. Si la cambiás, hay que volver a cargar todas las claves y reconectar Mercado Libre y Mercado Pago.
- **Superadmin con dos pasos obligatoria**: en el primer ingreso después de actualizar te pide activarla (tené el celular a mano y guardá los códigos de recuperación). Si perdés todo, desde el servidor: `bash deploy/clave-superadmin.sh` no la quita; usá `cd /opt/vixan && runuser -u vixan -- node --env-file=.env -e "require('./server/dospasos').desactivar(<id>, null)"` con el id del usuario.
- **PKCE con Mercado Libre**: opcional. Para activarlo, tildá *pkce* en la app del DevCenter y agregá `ML_PKCE=1` al `.env`.
- **Emergencias**: ver `docs/seguridad-incidentes.md` (`server/emergencia.js sesiones | tokens | api | todo`).
- **Cloudflare**: en *SSL/TLS* usá modo **Full (strict)** y en *Edge Certificates* poné **Minimum TLS Version 1.2**.
