# Vixan — plan de respuesta ante incidentes de seguridad

Este documento dice qué hacer si se sospecha que alguien accedió a Vixan, a la base o a los tokens de los clientes.
Los pasos siguen el orden **detección → contención → notificación → remediación → cierre**.

## 1. Detección
Señales de alerta:
- En **Configuración → 🔐 Seguridad → Actividad de seguridad**: ingresos desde otro país, cuentas bloqueadas por intentos, claves guardadas vistas sin motivo, Mercado Libre conectado o desconectado sin que nadie lo pidiera.
- Avisos de un cliente (pedidos, publicaciones o precios que nadie cambió) o de Mercado Libre.
- En el servidor: `journalctl -u vixan --since "1 hour ago"` y `/var/log/caddy/vixan.log` (muchos 401/429 seguidos, IPs raras).

Anotá desde el primer momento: fecha y hora, qué se vio y quién lo vio.

## 2. Contención (primeros 30 minutos)
Conectate al servidor (`ssh -p 5099 root@<IP>`) y, según el caso:

| Situación | Comando |
|---|---|
| Sesión o contraseña de un usuario comprometida | Desactivar el usuario en Configuración → Usuarios (cierra sus sesiones) |
| No se sabe qué cuentas están comprometidas | `cd /opt/vixan && node --env-file=.env server/emergencia.js sesiones` |
| Posible robo de tokens de Mercado Libre / Mercado Pago | `node --env-file=.env server/emergencia.js tokens` y en el DevCenter de ML: *Configurar → Client Secret → renovar* |
| Clave de API filtrada | Borrarla en Configuración → API, o `node --env-file=.env server/emergencia.js api` |
| Servidor comprometido | `systemctl stop vixan` y seguir con el punto 4 |

Además, si hay sospecha sobre el servidor: cambiar la contraseña de root, revisar `~/.ssh/authorized_keys` y renovar `ML_CLIENT_SECRET` y `VIXAN_CLAVE_CIFRADO` (esta última obliga a recargar todas las claves guardadas).

## 3. Notificación
- **Mercado Libre**: si hubo acceso a datos o tokens de vendedores, avisar por el soporte de Developers (https://developers.mercadolibre.com.ar/es_ar/soporte) con fecha, alcance y medidas tomadas. Hacerlo dentro de las 24 h.
- **Clientes afectados**: avisar por email qué pasó, qué datos se vieron afectados, qué hicimos y qué tienen que hacer (cambiar contraseña, reconectar Mercado Libre).
- **AAIP**: si se filtraron datos personales de compradores, consultar con un abogado la notificación a la Agencia de Acceso a la Información Pública.

## 4. Remediación
- Buscar la causa (logs, cambios recientes en el código o el servidor) y corregirla.
- Si hace falta, volver a una versión anterior con `bash deploy/volver.sh <versión>` o restaurar una copia de `/var/backups/vixan` (las copias necesitan la misma `VIXAN_CLAVE_CIFRADO` del `.env` para leer los tokens).
- `npm audit` en `/opt/vixan` y actualizar dependencias vulnerables.
- Pedir a los clientes que reconecten Mercado Libre y Mercado Pago.

## 5. Cierre
Escribir un resumen: cronología, causa, datos afectados, medidas y qué cambiamos para que no se repita. Guardarlo junto con este documento.

## Contactos
- Responsable de seguridad de Vixan: _completar (nombre, teléfono, email)_.
- Hosting: DonWeb (soporte del Cloud Server).
- Mercado Libre Developers: soporte desde el DevCenter.
