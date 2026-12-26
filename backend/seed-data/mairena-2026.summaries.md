# Tema 1

## Procesador
- El **contador de programa** (PC) guarda la dirección de la siguiente instrucción. En x86 se llama puntero de instrucción (EIP o RIP). El **registro de instrucción** guarda la que se está ejecutando.
- **RISC**: instrucciones simples y de longitud fija; deja más trabajo al compilador. Ejemplo: ARM. **CISC**: instrucciones más complejas, que pueden requerir varios ciclos. Ejemplo: x86.
- En un modelo de Intel como el i7-8650U, el primer 8 indica la 8.ª generación y la U, bajo consumo.

## Memoria
- La **caché** es pequeña y muy rápida. Guarda copias de los datos más usados para que el procesador no espere a la RAM.
- **DIMM** es el módulo de sobremesa y **SO-DIMM**, el corto de los portátiles.

## Almacenamiento
- **SSD**: memoria flash, sin partes móviles. **HDD**: platos magnéticos que giran.

## Periféricos y conexiones
- Windows incluye el controlador de la clase **HID**, así que teclados y ratones funcionan al conectarlos.
- **USB-C** puede dar energía con USB Power Delivery: hasta 100 W antes de la versión 3.1 y hasta **240 W** desde ella. No todos los puertos USB-C admiten carga.
- **miniDP** lleva vídeo y **RJ45**, red.

## Servidores y estaciones de trabajo
- **Escalar en vertical** es añadir CPU o RAM al mismo servidor. **Escalar en horizontal** es añadir nodos y repartir la carga.
- **Windows 11** pide 4 GB de memoria, 64 GB de disco, UEFI con arranque seguro, TPM 2.0 y un procesador compatible.
- La tecla para entrar en la BIOS o UEFI depende del fabricante: Supr, Esc, F1, F2, F10 o F12.

## Para ampliar

- [Red Hat Developer, «Reducing Memory Access Times with Caches»](https://developers.redhat.com/blog/2016/03/01/reducing-memory-access-times-with-caches)
- [Microsoft Learn, «Desarrollo de controladores para dispositivos de interfaz humana (HID)»](https://learn.microsoft.com/es-es/windows-hardware/drivers/hid/)
- [Microsoft Learn, «Requisitos de Windows 11»](https://learn.microsoft.com/es-es/windows/whats-new/windows-11-requirements)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 2

## Instalación
- No se puede pasar de Windows de 32 bits a 64 con una actualización: hay que instalar de cero. Antes, copia los datos y comprueba el procesador.
- **Sysprep** generaliza una instalación antes de clonarla: quita lo propio del equipo, como el SID y los controladores.

## Consolas y atajos

| Orden | Qué abre |
| --- | --- |
| `services.msc` | Servicios |
| `eventvwr.msc` | Visor de eventos |
| `devmgmt.msc` | Administrador de dispositivos |
| `resmon` | Monitor de recursos |
| `msconfig` | Configuración del arranque |
| Windows + I | Configuración |
| Windows + P | Proyección: duplicar o extender la pantalla |

El **Registro** es la base de datos jerárquica con la configuración del sistema, los usuarios, los programas y el hardware.

## Perfiles
- **Perfil móvil**: se guarda en un recurso compartido y se carga al iniciar sesión.
- **Redirección de carpetas**: solo lleva a la red algunas carpetas.

## Usuarios y permisos
- El **Control de cuentas de usuario** (UAC) crea dos tokens al entrar un administrador: uno estándar y otro de administrador, que solo se usa al aceptar el aviso.
- Al **mover** un archivo dentro del mismo volumen conserva sus permisos. Al **copiarlo**, o moverlo a otro volumen, hereda los de la carpeta de destino.
- Para **recibir** una conexión de Escritorio remoto hace falta Windows Pro, Enterprise o Education. Con Home solo se puede iniciar.

## Procesos
- Un proceso que espera al disco pasa a **bloqueado** y libera la CPU. Al terminar vuelve a **listo**, no directamente a ejecución.

## Para ampliar

- [Microsoft Learn, «Tutorial: Create a Windows service app» y «Install Server Core App Compatibility FOD»](https://learn.microsoft.com/en-us/dotnet/framework/windows-services/walkthrough-creating-a-windows-service-application-in-the-component-designer)
- [Microsoft Learn, «Redirección de carpetas y perfiles de usuario móviles»](https://learn.microsoft.com/es-es/windows-server/storage/folder-redirection/folder-redirection-rup-overview)
- [Microsoft Learn, «Funcionamiento del Control de cuentas de usuario»](https://learn.microsoft.com/es-es/windows/security/application-security/application-control/user-account-control/how-it-works)
- [Microsoft Learn, «Cómo se controlan los permisos al copiar y mover archivos y carpetas»](https://learn.microsoft.com/es-es/troubleshoot/windows-client/windows-security/permissions-on-copying-moving-files)
- [Microsoft Learn, «Generalización de una instalación de Windows con Sysprep»](https://learn.microsoft.com/es-es/windows-hardware/manufacture/desktop/sysprep--generalize--a-windows-installation)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 3

## Parches
- Las **actualizaciones de calidad** son mensuales, incluyen la seguridad y se pueden aplazar hasta **30 días**. Las de **características** traen funciones nuevas y se pueden aplazar hasta **365**.
- **WSUS** aprueba y distribuye las actualizaciones de Microsoft de forma centralizada. Está en desuso: no recibe funciones nuevas, pero tiene soporte.

## Reparación

| Orden | Para qué sirve |
| --- | --- |
| `sfc /scannow` | Revisa los archivos protegidos y sustituye los dañados |
| `DISM /Online /Cleanup-Image /RestoreHealth` | Repara la imagen de Windows. Se ejecuta antes que `sfc` |
| `chkdsk` | Revisa el sistema de archivos del volumen |
| `diskpart` | Gestiona particiones |

En DISM, **CheckHealth** y **ScanHealth** buscan daños, pero no los reparan.

## Recuperación
- El **entorno de recuperación** (Windows RE) se inicia solo tras dos arranques fallidos o dos apagados inesperados seguidos. A mano, con Mayús + Reiniciar.
- **Restablecer el equipo** reinstala Windows. «Mantener mis archivos» conserva los datos, pero no los programas que añadió el usuario. «Quitar todo» borra también cuentas y datos.

## Resolución de incidencias
- Ante un pantallazo azul repetido, busca primero la causa: código de error, eventos previos y volcado de memoria. Reinstalar sin diagnosticar puede no resolverlo.
- El **Visor de eventos** (`eventvwr`) reúne los registros de aplicación, seguridad y sistema.

## Para ampliar

- [Microsoft Learn, Windows Commands: «sfc»](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/sfc)
- [Microsoft Learn, «Reparación de una imagen de Windows»](https://learn.microsoft.com/es-es/windows-hardware/manufacture/desktop/repair-a-windows-image)
- [Microsoft Learn, «¿Qué es Windows Update para empresas?»](https://learn.microsoft.com/es-es/windows/deployment/update/waas-manage-updates-wufb)
- [Microsoft Learn, «Entorno de recuperación de Windows (Windows RE)»](https://learn.microsoft.com/es-es/windows-hardware/manufacture/desktop/windows-recovery-environment--windows-re--technical-reference)
- [Microsoft Learn, «Introducción al restablecimiento con botón de comando»](https://learn.microsoft.com/es-es/windows-hardware/manufacture/desktop/push-button-reset-overview)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 4

## Instalación y roles
- **Con Experiencia de escritorio** incluye la interfaz gráfica. **Server Core** no: se administra con línea de comandos, PowerShell o herramientas remotas.
- `Install-WindowsFeature` instala roles. Con `-IncludeManagementTools` añade sus herramientas.
- Un servidor puede tener varios roles. El de **Servicios de impresión** centraliza colas, controladores y permisos, pero hay que añadirlo.

## Almacenamiento
- **FSRM** aplica cuotas por carpeta o volumen, bloquea tipos de archivo y genera informes.
- `robocopy /MIR` deja el destino igual que el origen y **borra lo que sobre**. `/SEC` copia también la seguridad y `/E`, las subcarpetas vacías.

## Permisos
- Por la red cuentan los permisos de **recurso compartido** y los **NTFS**: se aplica el más restrictivo. En el propio servidor solo cuentan los NTFS.
- Orden: denegación explícita, concesión explícita, denegación heredada y concesión heredada. Una concesión explícita gana a una denegación heredada.
- Da los permisos a **grupos**, no a personas: al llegar o irse alguien, solo cambias quién pertenece al grupo.

## Registros

| Registro | Qué guarda |
| --- | --- |
| Seguridad | Auditoría |
| Sistema | Controladores y servicios |
| Aplicación | Programas |

## Puertos de administración

| Servicio | Puerto |
| --- | --- |
| WinRM con HTTP | 5985 |
| WinRM con HTTPS | 5986 |
| Escritorio remoto | 3389 |
| SMB | 445 |

## Para ampliar

- [Microsoft Learn, módulo ServerManager de PowerShell: «Install-WindowsFeature»](https://learn.microsoft.com/en-us/powershell/module/servermanager/install-windowsfeature?view=windowsserver2025-ps)
- [Microsoft Learn, «Permisos de recurso compartido y NTFS en un servidor de archivos»](<https://learn.microsoft.com/es-es/previous-versions/windows/it-pro/windows-server-2008-R2-and-2008/cc754178(v=ws.11)>)
- [Microsoft Learn, «icacls»](https://learn.microsoft.com/es-es/windows-server/administration/windows-commands/icacls)
- [Microsoft Learn, «Información general del Administrador de recursos del servidor de archivos»](https://learn.microsoft.com/es-es/windows-server/storage/fsrm/fsrm-overview)
- [Microsoft Learn, «Clave Eventlog»](https://learn.microsoft.com/es-es/windows/win32/eventlog/eventlog-key)
- [Microsoft Learn, «Instalación y configuración de Administración remota de Windows»](https://learn.microsoft.com/es-es/windows/win32/winrm/installation-and-configuration-for-windows-remote-management)
- [Microsoft Learn, «Grupos de seguridad de Active Directory»](https://learn.microsoft.com/es-es/windows-server/identity/ad-ds/manage/understand-security-groups)
- [Microsoft Learn, «robocopy»](https://learn.microsoft.com/es-es/windows-server/administration/windows-commands/robocopy)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 5

## Usuarios y permisos
- `chmod` cambia permisos, `chown` cambia el propietario y `umask` fija los permisos que se quitan a los archivos nuevos.
- Lectura vale 4, escritura 2 y ejecución 1, para propietario, grupo y otros. `750` es rwx, r-x y ninguno.
- Un cuarto dígito delante: **4 SetUID, 2 SetGID, 1 sticky bit**. En `1777`, como `/tmp`, todos escriben y cada cual solo borra lo suyo.
- `usermod -aG grupo usuario` añade un grupo. **Sin `-a` quita los demás.** `-g` cambia el grupo principal.

## Procesos
- **SIGTERM (15)** pide terminar y deja limpiar. **SIGKILL (9)** corta de golpe y no se puede capturar: solo si la 15 falla. **SIGHUP** es la 1.

## Servicios y registros
- `systemctl start` inicia un servicio ahora y `systemctl enable` lo activa en el arranque. `enable --now` hace las dos cosas.
- `journalctl -u servicio` muestra su registro. `dmesg`, los mensajes del núcleo.

## Paquetes
- `apt update` actualiza la **lista** de paquetes. `apt upgrade` instala las versiones nuevas.

## Sistemas de archivos
- `df -h` muestra el espacio de cada partición. `du -sh carpeta`, lo que ocupa una carpeta.
- Montar por NFS: `mount -t nfs servidor:/ruta /punto`.
- Ampliar con LVM: el sistema detecta el nuevo tamaño, `pvresize` amplía el volumen físico y `lvextend -r`, el lógico y su sistema de archivos. Sin reiniciar.

## Administración básica
- `pwd` dice en qué carpeta estás, `ls` lista y `cd` cambia de carpeta. Van en minúsculas.
- Reiniciar NetworkManager vuelve a levantar la red con la configuración guardada.

## Para ampliar

- [man7.org, páginas de manual journalctl(1), systemctl(1) y dmesg(1)](https://man7.org/linux/man-pages/man1/journalctl.1.html)
- [Manual de Linux, chmod(1)](https://man7.org/linux/man-pages/man1/chmod.1.html)
- [Manual de Linux, systemctl(1)](https://man7.org/linux/man-pages/man1/systemctl.1.html)
- [Manual de Linux, usermod(8)](https://man7.org/linux/man-pages/man8/usermod.8.html)
- [Manual de Debian, apt(8)](https://manpages.debian.org/bookworm/apt/apt.8.es.html)
- [Manual de Linux, df(1)](https://man7.org/linux/man-pages/man1/df.1.html)
- [Manual de Linux, du(1)](https://man7.org/linux/man-pages/man1/du.1.html)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 6

## Active Directory
- Guarda usuarios, equipos y otros recursos, y permite gestionarlos de forma centralizada.
- El **emulador de PDC** es la referencia de hora y recibe primero los cambios de contraseña. El **maestro de RID** reparte los números de los SID.

## Unidades organizativas y grupos
- La **unidad organizativa** sirve para delegar y para aplicar directivas. **No da acceso a recursos**: para eso están los grupos de seguridad.
- **Grupo global**: miembros de su propio dominio y permisos en cualquier dominio del bosque. **Universal**: miembros de todo el bosque.

## Directivas de grupo
- Orden de aplicación: **local, sitio, dominio y unidad organizativa** (LSDOU). Gana la última, salvo que se fuerce o se bloquee la herencia.
- Una GPO tiene configuración de equipo y de usuario. Se vincula a sitios, dominios o unidades organizativas.
- Un equipo recién unido suele quedar en el contenedor **Computers**, que no es una unidad organizativa: no se le pueden vincular directivas.
- `gpupdate /force` vuelve a aplicarlas todas. `gpresult /R` muestra las aplicadas.

## Autenticación
- **Kerberos** admite por defecto 5 minutos de diferencia de reloj. Si hay más, falla el inicio de sesión.
- **LDAP** consulta el directorio, **SAML** intercambia identidades entre servicios y **OAuth** delega la autorización.

## Para ampliar

- [Microsoft Learn, «Group Policy processing»](https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/group-policy/group-policy-processing)
- [Microsoft Learn, «Roles FSMO de Active Directory en Windows»](https://learn.microsoft.com/es-es/troubleshoot/windows-server/active-directory/fsmo-roles)
- [Microsoft Learn, «Delegar la administración mediante objetos de unidad organizativa»](https://learn.microsoft.com/es-es/windows-server/identity/ad-ds/plan/delegating-administration-by-using-ou-objects)
- [Microsoft Learn, «Grupos de seguridad de Active Directory»](https://learn.microsoft.com/es-es/windows-server/identity/ad-ds/manage/understand-security-groups)
- [Microsoft Learn, «Maximum tolerance for computer clock synchronization»](https://learn.microsoft.com/es-es/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/maximum-tolerance-for-computer-clock-synchronization)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 7

## DNS

| Registro | Uso |
| --- | --- |
| A / AAAA | De nombre a IPv4 / IPv6 |
| PTR | De IP a nombre (resolución inversa) |
| CNAME | Alias |
| MX | Servidores de correo del dominio |

## DHCP
- Cuatro pasos: el cliente **busca**, el servidor **ofrece**, el cliente **pide** y el servidor **confirma** (DORA).
- Renovación: al **50 %** del plazo pregunta a su servidor (T1). Al **87,5 %**, a cualquiera (T2). Si caduca, deja de usar la dirección.
- Una **reserva** asocia una IP a la dirección MAC del equipo.
- Las peticiones son de difusión y no salen de su VLAN: el **relay** las reenvía a un servidor de otra red.

## NTP
- Los servidores primarios son de **estrato 1** y cada nivel suma uno. A mayor estrato, menor exactitud en general.

## Directorio
- **LDAP** usa el puerto **389** y LDAPS, el **636**.
- Los controladores de dominio se localizan con registros DNS como `_ldap._tcp.dominio`. Con un DNS que no los tenga, el equipo no puede unirse al dominio.

## Diagnóstico
- Si hay `ping` a una IP externa, pero no por nombre, falla la **resolución de nombres**, no la conexión.

| Orden | Qué hace |
| --- | --- |
| `ipconfig /all` | Configuración completa, con los DNS |
| `nslookup` | Pregunta al servidor DNS |
| `netsh` | Ve y modifica la configuración de red |
| `pathping` | Ruta y pérdidas hasta un destino |

## Para ampliar

- [RFC 1035, Domain Names - Implementation and Specification](https://www.rfc-editor.org/rfc/rfc1035.txt)
- [Red Hat, DNS name resolution troubleshooting tools](https://www.redhat.com/en/blog/DNS-name-resolution-troubleshooting-tools)
- [RFC 2131, DHCP (IETF)](https://www.rfc-editor.org/rfc/rfc2131.html)
- [RFC 5905, NTP versión 4 (IETF)](https://www.rfc-editor.org/rfc/rfc5905.html)
- [Microsoft Learn, «Ubicación de controladores de dominio»](https://learn.microsoft.com/es-es/windows-server/identity/ad-ds/manage/dc-locator)
- [Microsoft Learn, «Requisitos de puertos y servicios de red para Windows»](https://learn.microsoft.com/es-es/troubleshoot/windows-server/networking/service-overview-and-network-port-requirements)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 8

## Modelos OSI y TCP/IP

| Capa OSI | Función |
| --- | --- |
| 7. Aplicación | Servicios para los programas |
| 6. Presentación | Formato de los datos |
| 5. Sesión | Diálogo entre equipos |
| 4. Transporte | Extremo a extremo: segmenta, controla errores y flujo |
| 3. Red | Camino entre redes distintas |
| 2. Enlace | Tramas dentro de la misma red |
| 1. Física | Bits por el medio |

- Las **PDU** se intercambian entre capas del mismo nivel de equipos distintos. Las **IDU**, entre capas vecinas del mismo equipo.

## IPv4 e IPv6
- IPv4 tiene **32 bits** e IPv6, **128**, en ocho grupos hexadecimales. Los ceros iniciales se omiten y una sola secuencia de grupos a cero se abrevia con `::`.
- Rangos privados: `10.0.0.0/8`, `172.16.0.0/12` (de 172.16 a 172.31) y `192.168.0.0/16`.

## Subredes
Equipos = 2^(bits libres) − 2, por la dirección de red y la de difusión.

| Prefijo | Máscara | Equipos |
| --- | --- | --- |
| /23 | 255.255.254.0 | 510 |
| /24 | 255.255.255.0 | 254 |
| /25 | 255.255.255.128 | 126 |
| /26 | 255.255.255.192 | 62 |
| /27 | 255.255.255.224 | 30 |
| /28 | 255.255.255.240 | 14 |

Una /26 va en bloques de 64: 0, 64, 128 y 192. La dirección `.70` está en la red `.64`. **Cuenta también el router** al calcular cuántas direcciones necesitas.

## Enrutamiento
- **OSPF** y **EIGRP** encaminan dentro de una organización. **BGP**, entre sistemas autónomos.

## Protocolos básicos
- **ARP** averigua la MAC de una IP de la misma red, preguntando por difusión.
- **TCP** garantiza la entrega. **UDP** no: se usa en voz y vídeo en directo, donde un paquete tardío ya no sirve.

## Para ampliar

- [RFC 4291, IP Version 6 Addressing Architecture](https://www.rfc-editor.org/rfc/rfc4291.txt)
- [RFC 4632, Classless Inter-domain Routing (CIDR); la reserva de red y difusión, en RFC 3021 y RFC 1122](https://www.rfc-editor.org/rfc/rfc4632.txt)
- [RFC 826, ARP (IETF)](https://www.rfc-editor.org/rfc/rfc826.txt)
- [RFC 1918 (IETF)](https://www.rfc-editor.org/rfc/rfc1918.txt)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 9

## Topologías
- En **estrella**, cada equipo tiene su propio enlace con el elemento central. Si falla el central, cae toda la red.

## Medios de transmisión

| Norma | Medio | Alcance |
| --- | --- | --- |
| 1000BASE-T | Par trenzado | 100 m |
| 1000BASE-SX | Fibra multimodo, 850 nm | 550 m con OM2 |
| 10GBASE-T | Par trenzado | Hasta 100 m |
| 10GBASE-SR | Fibra multimodo, 850 nm | Distancias cortas |
| 10GBASE-LR | Fibra monomodo | 10 km |

- Los **100 metros** del par trenzado son del canal completo, con los latiguillos.
- **Monomodo**: núcleo muy fino, un solo camino para la luz, largas distancias. **Multimodo**: tramos cortos.

## Método de acceso
- **CSMA/CD** es el de Ethernet y solo actúa en semidúplex. Con switch y dúplex completo no hay colisiones. El **testigo** es de Token Ring.

## Dispositivos

| Equipo | Capa | Qué hace |
| --- | --- | --- |
| Hub | 1 | Repite todo por todos los puertos |
| Switch | 2 | Aprende las MAC y reenvía solo por el puerto que toca |
| Router | 3 | Encamina entre redes por dirección IP |

## Para ampliar

- [Cisco, Catalyst 9300 Series Switches Hardware Installation Guide](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/hardware/install/b_c9300_hig/b_c9300_hig_chapter_01001.html)
- [IBM, «¿Qué es la topología de red?»](https://www.ibm.com/es-es/think/topics/network-topology)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 10

## VLAN
- Cada VLAN es un **dominio de difusión**: sus difusiones no llegan a las demás. En un switch, cada puerto ya es un dominio de colisión.
- Para comunicar dos VLAN hace falta un equipo que **enrute en capa 3**.
- Una VLAN no aumenta el ancho de banda ni cifra el tráfico.

## Enlaces troncales
- **Puerto de acceso**: una sola VLAN. **Troncal**: varias por el mismo cable, marcadas con la etiqueta **802.1Q**.
- La **VLAN nativa** viaja sin etiqueta y debe ser la misma en los dos extremos. Si no coincide, el tráfico acaba en otra VLAN.

## STP
- Bloquea los enlaces redundantes que formarían un bucle y los activa si falla el principal.
- Es puente raíz el del **identificador más bajo**: prioridad y MAC. Para elegirlo tú, bájale la prioridad.

## Normas que se confunden

| Norma | Qué es |
| --- | --- |
| 802.1Q | Etiquetado de VLAN |
| 802.1D | STP original |
| 802.3af | PoE |
| 802.3at | PoE+, con más potencia |
| 802.11g | Wifi |

## Segmentación
- Separar el tráfico por VLAN limita las difusiones y permite controlar lo que pasa de una red a otra en el equipo que enruta.

## Para ampliar

- [Cisco, «Inter-Switch Link and IEEE 802.1Q Frame Format»](https://www.cisco.com/c/en/us/support/docs/lan-switching/8021q/17056-741-4.html)
- [Cisco, documentación de soporte sobre enrutamiento entre VLAN (documento 41260)](https://www.cisco.com/c/en/us/support/docs/lan-switching/inter-vlan-routing/41260-189.html)
- [Juniper Networks, «Spanning-Tree Protocol Overview»](https://www.juniper.net/documentation/us/en/software/junos/stp-l2/topics/topic-map/spanning-tree-overview.html)
- [Juniper Networks, «Bridging and VLANs»](https://www.juniper.net/documentation/us/en/software/junos/multicast-l2/topics/topic-map/bridging-and-vlans.html)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 11

## Normas y bandas

| Nombre | Norma | Banda |
| --- | --- | --- |
| Wi-Fi 4 | 802.11n | 2,4 y 5 GHz |
| Wi-Fi 5 | 802.11ac | Solo 5 GHz |
| Wi-Fi 6 | 802.11ax | 2,4 y 5 GHz |
| Wi-Fi 6E | 802.11ax | Añade 6 GHz |

## Canales
- En 2,4 GHz los centros están a 5 MHz y cada canal ocupa unos 20 MHz: los vecinos se interfieren. Se usan **1, 6 y 11**, que no se solapan.

## Cobertura
- El **repetidor** recibe la señal wifi y la vuelve a emitir. El **punto de acceso** suele ir conectado por cable.
- Si falla la wifi de toda una sala, mira lo que tienen en común: el punto de acceso y su red.

## Redes de invitados
- Deben ir aisladas: desde ellas no se llega a los equipos ni a los servidores internos.

## Seguridad
- **WPA3-Personal** usa **SAE**, que protege frente a ataques de diccionario sin conexión y aporta secreto hacia adelante.
- **WEP** y **TKIP** están obsoletos.
- **OWE**, el cifrado de las redes abiertas, es de Wi-Fi Enhanced Open, no de WPA3. Ojo: algún examen lo da por parte de WPA3.

## Para ampliar

- [Wi-Fi Alliance, nota de prensa «Wi-Fi Alliance introduces Wi-Fi CERTIFIED WPA3 security»; propiedades de SAE en Vanhoef y Ronen, «Dragonblood»](https://www.wi-fi.org/news-events/newsroom/wi-fi-alliance-introduces-wi-fi-certified-wpa3-security)
- [Cisco Meraki, «Channel Planning Best Practices»](https://documentation.meraki.com/MR/Wi-Fi_Basics_and_Best_Practices/Channel_Planning_Best_Practices)
- [NIST SP 800-153, Guidelines for Securing Wireless Local Area Networks](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-153.pdf)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 12

## Enlaces entre sedes y VPN
- Una **VPN** crea una red virtual sobre otra, como Internet, y protege lo que se transmite.
- **De sitio a sitio**: el túnel va entre los equipos de borde de cada sede y los usuarios no lo notan.
- **De acceso remoto**: conecta a cada teletrabajador con la red corporativa.
- Con una fibra dedicada entre sedes no hace falta VPN para unirlas: es un enlace privado.

## Teletrabajo y acceso remoto
- **RDP** da un escritorio remoto, no acceso a la red. **VNC** (UltraVNC) permite ver y manejar otro escritorio.
- No confundas **VNC** con **VPN**: solo se parecen las siglas.
- **SSH** abre una sesión remota segura: autentica al servidor y protege los datos. **Telnet** los envía sin cifrar.

## Diagnóstico

| Orden | Qué comprueba |
| --- | --- |
| `ping` | Que la máquina responde, no que funcione un servicio |
| `Test-NetConnection equipo -Port 3389` | Que se puede abrir ese puerto TCP |
| `tracert` | La ruta hasta el destino |
| `ipconfig` | La configuración del propio equipo |

## Para ampliar

- [NIST SP 800-77 Rev. 1, Guide to IPsec VPNs](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-77r1.pdf)
- [Microsoft Learn, «Test-NetConnection»](https://learn.microsoft.com/en-us/powershell/module/nettcpip/test-netconnection)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 13

## Usuarios y dispositivos
- **RADIUS** centraliza el acceso a los equipos de red: el equipo pregunta y RADIUS acepta o rechaza. Evita crear usuarios en cada aparato.
- **SNMP** consulta y gestiona dispositivos. Consultas al agente, **UDP 161**. Notificaciones al gestor, **UDP 162**.

## Control del tráfico
- Con **DiffServ** los paquetes se marcan al entrar en la red y cada router trata cada marca como corresponde. Lo habitual es dar prioridad a la voz.

## Registros
En **syslog**, cuanto menor es el número, más grave:

| Nivel | Significado |
| --- | --- |
| 0 | Emergencia |
| 3 | Error |
| 4 | Aviso |
| 7 | Depuración |

## Disponibilidad
- **Nagios** y **Zabbix** vigilan servidores, redes y servicios, y avisan de los fallos.
- No lo son: **SonarQube** (calidad del código), **Jenkins** (integración continua) ni **Hibernate** (bases de datos en Java).
- Un analizador de paquetes muestra si la consulta DNS (UDP 53) sale y si vuelve la respuesta.

## Para ampliar

- [RFC 3417, Transport Mappings for SNMP](https://www.rfc-editor.org/rfc/rfc3417.txt)
- [RFC 2865, RADIUS (IETF)](https://www.rfc-editor.org/rfc/rfc2865.txt)
- [RFC 2475, Architecture for Differentiated Services (IETF)](https://www.rfc-editor.org/rfc/rfc2475.txt)
- [RFC 5424, The Syslog Protocol (IETF)](https://www.rfc-editor.org/rfc/rfc5424.txt)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 14

## Hipervisores
- **Tipo 1** (bare metal): sobre el hardware, como VMware ESXi. **Tipo 2**: sobre un sistema operativo, como VirtualBox.
- La virtualización consume recursos: una máquina virtual no es siempre más rápida que un equipo físico equivalente.

## Redes virtuales en Hyper-V

| Conmutador | Comunica |
| --- | --- |
| Privado | Solo las máquinas virtuales entre sí |
| Interno | Las máquinas virtuales y el anfitrión |
| Externo | También con la red física |

## Almacenamiento
- Un disco **de expansión dinámica** crece al escribir. Ahorra espacio, pero hay que vigilar el del anfitrión.
- Un disco **de diferenciación** guarda los cambios respecto a otro.

## Instantáneas
- Guardan el estado de la máquina en un momento y permiten volver a él. **No sustituyen a una copia de seguridad**: dependen del disco original.

## Alta disponibilidad
- **Migración en vivo**: mueve una máquina encendida a otro anfitrión sin que se note. Necesita que el origen funcione. Útil antes de un mantenimiento.
- **Conmutación por error**: si cae un nodo, sus servicios arrancan en otro. Puede haber un corte breve.
- Los nodos se vigilan con señales de **latido** y comparten almacenamiento. En Hyper-V, con volúmenes **CSV**.

## Para ampliar

- [NIST SP 800-125, Guide to Security for Full Virtualization Technologies; ESXi contrastado en Broadcom TechDocs](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-125.pdf)
- [Microsoft Learn, «Planeación de redes de Hyper-V»](https://learn.microsoft.com/es-es/windows-server/virtualization/hyper-v/plan/plan-hyper-v-networking-in-windows-server)
- [Microsoft Learn, «Hyper-V storage I/O performance»](https://learn.microsoft.com/en-us/windows-server/administration/performance-tuning/role/hyper-v-server/storage-io-performance)
- [Microsoft Learn, «Clústeres de conmutación por error»](https://learn.microsoft.com/es-es/windows-server/failover-clustering/failover-clustering-overview)
- [Microsoft Learn, «Información general sobre la migración en vivo»](https://learn.microsoft.com/es-es/windows-server/virtualization/hyper-v/manage/live-migration-overview)
- [Microsoft Learn, «Uso de puntos de control de Hyper-V»](https://learn.microsoft.com/es-es/windows-server/virtualization/hyper-v/checkpoints)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 15

## Escritorios virtuales
- En **VDI**, el escritorio se ejecuta en servidores centrales y al cliente le llega la imagen.
- El **cliente ligero** muestra la interfaz y recoge las entradas. Necesita conexión y poco hardware.
- Un escritorio **no persistente** vuelve a su imagen inicial al cerrar la sesión: los datos y el perfil deben guardarse fuera.
- Ventajas: gestión centralizada, seguridad y menos gasto en equipos. El rendimiento no es una ventaja propia: depende de los servidores y la red.

## Acceso remoto
- La **puerta de enlace** de Escritorio remoto cifra la conexión y evita publicar el puerto 3389.
- El **agente de conexión** lleva a cada usuario al escritorio que le toca y reparte las sesiones.

## Perfiles
- **FSLogix** guarda el perfil en un disco virtual en la red, que se monta al entrar. Windows lo ve como local.
- Evita la espera de los **perfiles móviles**, que se copian enteros.

## Disponibilidad
- Varios agentes de conexión comparten una **base de datos** con las sesiones. Si cae uno, otro devuelve a cada usuario a la suya.

## Para ampliar

- [Citrix Virtual Apps and Desktops, «Create machine catalogs»](https://docs.citrix.com/us/en/citrix-virtual-apps-desktops/current-release/install-configure/machine-catalogs-create.html)
- [Microsoft Learn, «Roles de Servicios de Escritorio remoto»](https://learn.microsoft.com/es-es/windows-server/remote/remote-desktop-services/rds-roles)
- [Microsoft Learn, «Tipos de contenedores de FSLogix»](https://learn.microsoft.com/es-es/fslogix/concepts-container-types)
- [Microsoft Learn, «Configuración del Agente de conexión a Escritorio remoto para alta disponibilidad»](https://learn.microsoft.com/es-es/windows-server/remote/remote-desktop-services/rds-connection-broker-cluster)
- [Microsoft Learn, «¿Qué es FSLogix?»](https://learn.microsoft.com/es-es/fslogix/overview-what-is-fslogix)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 16

## Tablas y relaciones
- **Clave primaria**: identifica cada fila, no se repite ni admite nulos. No tiene por qué ser un número que aumente.
- **Clave ajena**: cada valor no nulo debe existir en la tabla referenciada.
- Una relación de **muchos a muchos** exige una tabla intermedia.

| Forma normal | Exige |
| --- | --- |
| 1FN | Valores atómicos |
| 2FN | Además, que nada dependa solo de una parte de la clave |
| 3FN | Además, que no haya dependencias transitivas |

Normalizar evita datos repetidos y contradictorios.

## SQL
- `LEFT JOIN` conserva las filas de la izquierda sin coincidencia, con `NULL`. `JOIN` las quita. `DISTINCT` elimina repetidos.
- `UPDATE` y `DELETE` **sin `WHERE`** afectan a toda la tabla.
- `TRUNCATE TABLE` vacía la tabla y conserva su estructura. `DROP TABLE` borra también la tabla.
- `ALTER TABLE … ADD` añade una columna.
- `IN` compara con una lista. `AVG` no va directamente en `WHERE`: se usa una subconsulta que devuelva **un solo valor**.
- En PostgreSQL, sin `BEGIN` cada sentencia se confirma sola: `ROLLBACK` ya no la deshace.
- Una **secuencia** genera números únicos, un **trigger** se ejecuta ante un evento y una **vista** es una consulta guardada.

## Usuarios y permisos
- `GRANT SELECT` solo permite leer. `WITH GRANT OPTION` permite, además, conceder el permiso a otros.
- En PostgreSQL, `CREATE USER` puede entrar y `CREATE ROLE`, no por defecto: se usa como grupo.

## Copias y recuperación
- `pg_dump` hace un volcado coherente **sin bloquear** a los usuarios. Deja la base como estaba al empezar.
- El **WAL** anota cada cambio antes que los archivos de datos. Tras un corte, se repiten los pendientes.
- Con una copia base y el WAL archivado se vuelve a **una hora concreta** (PITR). Una réplica no sirve para eso: también copia el borrado.

## Otros motores
- **MySQL** es relacional. **MongoDB** guarda documentos y **Redis**, pares clave-valor.

## Para ampliar

- [PostgreSQL Documentation, «Constraints»](https://www.postgresql.org/docs/current/ddl-constraints.html)
- [Documentación de PostgreSQL, Table Expressions](https://www.postgresql.org/docs/current/queries-table-expressions.html)
- [PostgreSQL, documentación de GRANT](https://www.postgresql.org/docs/current/sql-grant.html)
- [PostgreSQL, documentación de CREATE ROLE](https://www.postgresql.org/docs/current/sql-createrole.html)
- [PostgreSQL, «SQL Dump»](https://www.postgresql.org/docs/current/backup-dump.html)
- [PostgreSQL, «Continuous Archiving and Point-in-Time Recovery»](https://www.postgresql.org/docs/current/continuous-archiving.html)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 17

## DAS, NAS y SAN

| Tipo | Acceso | Conexión |
| --- | --- | --- |
| DAS | Por bloques, un solo equipo | Directa: SAS o USB |
| NAS | Por archivos: NFS o SMB | Red local |
| SAN | Por bloques | Red dedicada |

- **iSCSI** da acceso por bloques sobre una red IP corriente. **FCoE** lleva Fibre Channel sobre Ethernet.
- El almacenamiento **de objetos** va bien para fotos, vídeos y documentos.

## RAID

| Nivel | Capacidad útil con n discos | Fallos que soporta |
| --- | --- | --- |
| 0 | n | Ninguno |
| 1 | 1 | Todos menos uno |
| 5 | n − 1 | 1 |
| 6 | n − 2 | 2 |
| 10 | n / 2 | 1 por espejo |

Ejemplo: 4 discos de 4 TB dan 12 TB en RAID 5 y 8 TB en RAID 6.

## Capacidad y rendimiento
- **Aprovisionamiento ligero**: ofrece más capacidad de la física y la ocupa al escribir. Hay que vigilar el espacio real.
- **Deduplicación**: elimina bloques repetidos. **Replicación**: copia sincronizada en otro sitio.
- En SQL Server, más de 10-15 ms de espera de disco constante es un cuello de botella.

## Redundancia
- El RAID protege del fallo de un disco, no de un borrado: **no es una copia de seguridad**.

## Para ampliar

- [SNIA Online Dictionary, «RAID 6»](https://www.snia.org/education/online-dictionary/term/raid-6)
- [IBM Documentation, Disk array capacities](https://ibm.com/docs/en/9040-MR9/p9ed5/ared5dskarraycap.htm)
- [Red Hat, «¿Qué es el almacenamiento conectado a la red?»](https://www.redhat.com/es/topics/data-storage/network-attached-storage)
- [RFC 7143, protocolo iSCSI (IETF)](https://www.rfc-editor.org/rfc/rfc7143.html)
- [Manual de Linux, md(4)](https://man7.org/linux/man-pages/man4/md.4.html)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 18

## Tipos de copia

| Tipo | Qué guarda | Para restaurar |
| --- | --- | --- |
| Completa | Todo | Solo ella |
| Diferencial | Lo cambiado desde la última **completa** | La completa y la última diferencial |
| Incremental | Lo cambiado desde la última copia **de cualquier tipo** | La completa y **toda** la cadena |

Si el fallo ocurre antes de la copia del día, la última disponible es la del día anterior.

## Regla 3-2-1
- **Tres** copias de los datos (con la original), en **dos** soportes distintos y **una** fuera de la sede.

## Retención
- El ENS obliga a hacer copias, pero cada entidad decide cada cuánto y durante cuánto tiempo.

## Borrado y ransomware
- El ransomware busca las copias accesibles para borrarlas o cifrarlas: al menos una debe estar **desconectada** o ser **inmutable**.
- **WORM**: se escribe una vez y se lee muchas. Ni un administrador puede borrarla antes de plazo.
- Se restaura una copia **anterior a la entrada** del malware. Se pierde lo cambiado desde entonces.

## Pruebas
- Una copia sin probar puede estar dañada. El ENS exige probar la restauración desde el nivel **MEDIO** de disponibilidad.

## Para ampliar

- [NIST SP 800-34 Rev. 1, Contingency Planning Guide for Federal Information Systems](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-34r1.pdf)
- [CISA, «#StopRansomware Guide»](https://www.cisa.gov/stopransomware/ransomware-guide)
- [Microsoft Learn, «Almacenamiento inmutable para blobs»](https://learn.microsoft.com/es-es/azure/storage/blobs/immutable-storage-overview)
- [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 19

## Racks y cableado
- **Cableado horizontal**: del cuarto de la planta a las tomas. **Vertical** o troncal: une plantas.
- El **panel de conexiones** reúne los cables de las tomas y se une al switch con latiguillos.
- El conector **LC** mide la mitad que el **SC** y es el de los módulos SFP.

## Alimentación y SAI
- El **SAI** alimenta los equipos con baterías durante un tiempo limitado y corrige problemas de tensión. Da margen para apagar con orden o arrancar un generador.
- **Online de doble conversión**: la carga se alimenta siempre a través del rectificador y el inversor, sin tiempo de conmutación.

## Climatización
- ASHRAE recomienda que el aire entre en los equipos a **18-27 °C**. Enfriar más solo gasta energía.

## Seguridad física y monitorización ambiental
- El ENS pide controlar los accesos y registrar **entradas y salidas** de personas, y también el equipamiento que entra o sale.
- Se vigilan **temperatura y humedad** con sensores que avisan: la humedad inadecuada causa condensación o descargas.

## Niveles Tier
- **Tier II**: componentes redundantes. **Tier III**: mantenimiento **sin parar el servicio**. **Tier IV**: tolerancia a fallos completa.

## Para ampliar

- [Schneider Electric, White Paper 1 (versión 10), «The Different Types of UPS Systems»](https://download.schneider-electric.com/doc/SPD_SADE-5TNM3Y_EN/WP1_V10_EN.pdf)
- [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 20

## Protocolos y puertos

| Protocolo | Uso | Puerto con TLS |
| --- | --- | --- |
| SMTP | Enviar y transportar entre servidores | 465 (envío) |
| IMAP | Leer el buzón en el servidor, desde varios equipos | 993 |
| POP3 | Descargar el correo a un equipo | 995 |

- **S/MIME** firma y cifra los mensajes. SMTP solo los transporta.

## Gestión de cuentas
- Un **buzón compartido** de Microsoft 365 no necesita licencia hasta 50 GB. Cada persona entra con **su propia cuenta** y puede responder desde la dirección común.
- Reenviar el correo no es lo mismo: se contestaría desde la dirección personal.

## Antispam
- El **filtro bayesiano** aprende de mensajes ya clasificados y calcula la probabilidad de que uno nuevo sea spam.
- Otras técnicas: bloquear remitentes o comprobar el DNS inverso.

## Calendarios compartidos
- **iCalendar** es el formato de los eventos. **CalDAV** es el protocolo para acceder a los calendarios y compartirlos.

## Para ampliar

- [RFC 9051, IMAP4rev2](https://www.rfc-editor.org/rfc/rfc9051.txt)
- [Microsoft Learn, «Acerca de los buzones compartidos»](https://learn.microsoft.com/es-es/microsoft-365/admin/email/about-shared-mailboxes)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 21

## HTTP
- HTTP no guarda estado. La sesión se mantiene con **cookies**: el servidor las envía en `Set-Cookie` y el navegador las devuelve.

| Código | Significado | Dónde mirar |
| --- | --- | --- |
| 400 | Petición incorrecta | El cliente |
| 403 | Sin permiso | Permisos de ficheros y carpetas |
| 500 | Error interno | Registros del servidor o de la aplicación |
| 502 | El proxy no recibe una respuesta válida | El servicio de detrás |
| 503 | Servicio no disponible | Carga o mantenimiento |

## HTTPS, TLS y certificados
- HTTPS es HTTP sobre **TLS**. SSL y TLS 1.0 y 1.1 están retirados. **HSTS** obliga al navegador a usar HTTPS.
- **OCSP** consulta si un certificado concreto está revocado, sin descargar la lista completa (**CRL**).

## Servidores y aplicaciones
- **LAMP**: Linux, Apache, MySQL y PHP, Python o Perl.
- Un `.war` es una aplicación web Java. En **Tomcat** se deja en `webapps`; la configuración está en `conf`. **WildFly** también las ejecuta. **Nexus** es un repositorio de paquetes.
- En Apache, cada `<VirtualHost>` define un sitio con su `DocumentRoot`. El acceso por IP se controla con `Require ip`: `Allow` y `Deny` son de la versión 2.2.

## Proxy inverso
- Recibe las peticiones y las reenvía al servidor de detrás. Si este no responde bien, da un **502**.

## Registros y diagnóstico
- El registro **de errores** de Apache anota fallos de arranque y de funcionamiento. El **de accesos**, las peticiones.
- Si Apache responde con un 503, está en marcha: el fallo está detrás, en la aplicación o la base de datos.
- **ASLR** coloca la memoria en posiciones aleatorias y dificulta aprovechar un desbordamiento.

## Para ampliar

- [RFC 6960, OCSP (IETF)](https://www.rfc-editor.org/rfc/rfc6960.txt)
- [Apache HTTP Server 2.4, «Log Files»](https://httpd.apache.org/docs/2.4/logs.html)
- [RFC 9110, HTTP Semantics (IETF)](https://www.rfc-editor.org/rfc/rfc9110.html)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 22

## Bash

| Variable | Contenido |
| --- | --- |
| `$?` | Código de salida: 0 es éxito |
| `$#` | Número de argumentos |
| `$0` | Nombre del script |
| `$$` | Identificador del proceso |

- Bash distingue mayúsculas: `STATUS` no es `status`.
- Una **variable** guarda un valor con nombre: si cambia una ruta, se modifica en un solo sitio.

## PowerShell
- La tubería pasa **objetos**, no texto: `Get-Process | Sort-Object CPU`. En Bash pasa texto.
- **RemoteSigned**: los scripts propios se ejecutan sin firma; los descargados la necesitan, o hay que desbloquearlos con `Unblock-File`. **AllSigned** la exige a todos.

## Programación de tareas
- **cron**: minuto, hora, día del mes, mes y día de la semana. `0 3 * * *` es cada día a las 3:00; `0 3 * * 1`, cada lunes a las 3:00.
- **Windows**: `New-ScheduledTaskAction` define qué, `New-ScheduledTaskTrigger` define cuándo y `Register-ScheduledTask` crea la tarea. `Start-ScheduledTask` lanza una que ya existe.

## API
- `Invoke-RestMethod` devuelve el JSON convertido en objeto. `Invoke-WebRequest`, la respuesta HTTP sin convertir.
- **GET, PUT y DELETE son idempotentes**: repetirlos deja el mismo resultado. Repetir un **POST** puede crear un duplicado.

## Para ampliar

- [GNU Bash Reference Manual](https://www.gnu.org/software/bash/manual/html_node/Special-Parameters.html)
- [Manual de Linux, crontab(5)](https://man7.org/linux/man-pages/man5/crontab.5.html)
- [Microsoft Learn, about_Pipelines](https://learn.microsoft.com/es-es/powershell/module/microsoft.powershell.core/about/about_pipelines)
- [Microsoft Learn, about_Execution_Policies](https://learn.microsoft.com/es-es/powershell/module/microsoft.powershell.core/about/about_execution_policies)
- [Microsoft Learn, Register-ScheduledTask](https://learn.microsoft.com/es-es/powershell/module/scheduledtasks/register-scheduledtask)
- [Microsoft Learn, Invoke-RestMethod](https://learn.microsoft.com/es-es/powershell/module/microsoft.powershell.utility/invoke-restmethod)
- [RFC 9110, semántica de HTTP (IETF)](https://www.rfc-editor.org/rfc/rfc9110.html)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 23

## Conceptos
- **Vulnerabilidad**: la debilidad. **Amenaza**: la causa posible de un incidente. **Riesgo**: combina la probabilidad y el impacto.

## Seguridad física y lógica
- **Física**: protege locales y equipos, como una cerradura o un cable de seguridad.
- **Lógica**: protege los datos con programas y configuración, como el cifrado o las contraseñas.

## Amenazas en aplicaciones

| Ataque | En qué consiste | Defensa |
| --- | --- | --- |
| Inyección SQL | Meter órdenes en una consulta: `OR 1=1 --` | Consultas parametrizadas |
| XSS | Un script se ejecuta en el navegador de la víctima | Tratar lo que se muestra como texto |
| CSRF | El sitio confía en peticiones que el usuario no quiso hacer | Un código único en cada formulario |

## Medidas preventivas
- **Reducir la superficie de exposición**: quitar servicios, puertos y funciones que no hacen falta.
- Al recibir archivos, combina controles: extensión permitida, firma del archivo, tamaño y antivirus. La extensión y el tipo MIME se falsifican.

## Para ampliar

- [NIST CSRC Glossary, «vulnerability»](https://csrc.nist.gov/glossary/term/vulnerability)
- [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 24

## Las cinco dimensiones

| Dimensión | Significa |
| --- | --- |
| Confidencialidad | No se revela a quien no está autorizado |
| Integridad | No se altera sin autorización |
| Disponibilidad | Quien está autorizado accede cuando lo necesita |
| Autenticidad | Se sabe con garantía quién es o de dónde viene |
| Trazabilidad | Se sabe quién hizo qué y cuándo |

La trazabilidad se apoya en identificar a cada usuario y registrar su actividad.

## Control de acceso
- **Autenticar** es comprobar quién eres. **Autorizar**, qué puedes hacer.
- **Dos factores**: combina dos tipos distintos: algo que sabes, algo que tienes o algo que eres. Dos contraseñas no son dos factores.
- **Single Sign-On**: una sola autenticación da acceso a varias aplicaciones.
- Una API debe comprobar en **cada petición** que el usuario puede ver ese registro concreto. No hacerlo es el primer fallo de la lista OWASP API Security 2023.

## Para ampliar

- [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad (BOE, texto consolidado)](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 25

## Cifrado
- **Simétrico**: la misma clave cifra y descifra. **Asimétrico**: un par de claves, pública y privada. La curva elíptica es asimétrica.

| Quiero | Uso | Lo comprueba o abre |
| --- | --- | --- |
| Enviar algo secreto | La clave **pública del destinatario** | Su clave privada |
| Firmar | **Mi clave privada** | Mi clave pública |

## Funciones hash
- Son de **un solo sentido**: del resumen no se obtiene el mensaje. **SHA-256** no usa clave; **HMAC** añade una.
- En la firma digital se firma el **resumen**. Si el mensaje cambia, no coincide.

## Certificados
- Contiene la clave **pública** del titular, nunca la privada.
- El **DNI electrónico** lleva certificados de autenticación y de firma.
- Con una autoridad interna o un certificado autofirmado, el dispositivo debe confiar en ellos o rechazará la conexión.
- `certlm.msc` abre los del equipo y `certmgr.msc`, los del usuario.

## Comunicaciones protegidas
- **Secreto hacia adelante**: cada sesión usa claves temporales, así que robar la clave del certificado no descubre lo anterior. TLS 1.3 lo da siempre con certificados, al quitar el intercambio RSA estático.
- **IPsec**: **AH** autentica y **ESP**, además, cifra.

## Para ampliar

- [RFC 4949, Internet Security Glossary, Version 2 (IETF, 2007)](https://www.rfc-editor.org/rfc/rfc4949.txt)
- [RFC 8446, TLS 1.3 (IETF)](https://www.rfc-editor.org/rfc/rfc8446.txt)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 26

## Cortafuegos

| Tipo | Decide por |
| --- | --- |
| Sin estado | Cada paquete por separado |
| Con estado | La tabla de conexiones: deja pasar las respuestas |
| NGFW | También aplicaciones, usuarios y contenido, con IPS |
| WAF | Tráfico HTTP: frena inyección SQL y XSS |

- Una **ACL** es una lista **ordenada** de reglas por IP, protocolo y puerto.

## Segmentación
- La **DMZ** aloja los servicios publicados entre Internet y la red interna. Si cae uno, no se llega directamente a la red interna.
- Según el ENS, segmentar acota el acceso y la propagación de los incidentes. Las VLAN son un medio, no el fin.

## Acceso remoto seguro
- No publiques el Escritorio remoto en Internet: es una vía habitual del ransomware. Cambiar el puerto solo lo esconde. Usa **VPN** y doble factor.
- **NAC** permite o deniega la conexión según las credenciales y el estado del equipo.

## Filtrado del tráfico
- **IDS** detecta y avisa. **IPS**, además, intenta detenerlo.
- El **proxy** hace de intermediario: filtra, guarda en caché y oculta la red interna. Un fichero **PAC** dice al navegador qué proxy usar.
- **DNAT** cambia el destino: de la IP pública al servidor interno. **SNAT** cambia el origen, para salir a Internet.
- Consultas DNS periódicas con subdominios largos y aleatorios apuntan a un **túnel DNS**.

## Para ampliar

- [NIST SP 800-41 Rev. 1, Guidelines on Firewalls and Firewall Policy](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-41r1.pdf)
- [CISA, «#StopRansomware Guide»](https://www.cisa.gov/stopransomware/ransomware-guide)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 27

## Protección
- **Por firmas**: compara con malware conocido. **Heurística**: busca rasgos sospechosos y puede hallar el desconocido.
- **EDR**: vigila los equipos, ayuda a investigar y permite responder.
- **microCLAUDIA**, del CCN, despliega vacunas contra el ransomware. **LUCIA** gestiona ciberincidentes y **MARTA** analiza ficheros.

## Cifrado del disco
- **BitLocker** cifra unidades completas en Windows. **FileVault** es de macOS.
- El **TPM** es un chip que guarda claves y resiste manipulaciones.

## Actualizaciones
- Según el ENS, antes de aplicarlas se comprueba que funcionan y no empeoran la seguridad. En categoría ALTA se prevé cómo deshacerlas.

## Bloqueo y puesto despejado
- El puesto se bloquea tras un tiempo sin uso desde el nivel **MEDIO** de autenticidad. En el **ALTO**, pasado más tiempo, se cierran las sesiones.
- **Puesto despejado**: sobre la mesa, solo lo necesario. Desde la categoría MEDIA, el material se guarda bajo llave.

## Privilegios
- **Mínimo privilegio**: no trabajes a diario como administrador.
- **LAPS** da a cada equipo una contraseña distinta de administrador local, la cambia y la guarda en el directorio. **AppLocker** controla qué programas se ejecutan.

## Para ampliar

- [Real Decreto 311/2022, de 3 de mayo (ENS), y RFC 4949](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191)
- [Microsoft Learn, «Resumen de Windows LAPS»](https://learn.microsoft.com/es-es/windows-server/identity/laps/laps-overview)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 28

## Identificación y valoración
- El análisis empieza por los **activos**, su valor y sus **amenazas**.
- **Riesgo inherente**: antes de los controles. **Residual**: el que queda después, y lo acepta formalmente el responsable.
- En MAGERIT, el riesgo **acumulado** tiene en cuenta lo que depende del activo. El **repercutido**, su valor propio.

## Tratamiento
- **Mitigar**: reducir probabilidad o impacto. **Compartir** o transferir: repartir las consecuencias, como con un seguro. **Evitar**: eliminar la causa. **Aceptar**: asumirlo.

## Detección
- **Por firmas**: acierta con lo conocido y se le escapa lo nuevo. **Por anomalías**: compara con lo habitual.

## Respuesta y recuperación
Ciclo del NIST (SP 800-61 Rev. 2):
1. Preparación.
2. Detección y análisis.
3. Contención, erradicación y recuperación.
4. Actividad posterior.

Ante un **ransomware**:
- Primero **aislar**, desconectando la red. Con muchos equipos, desde el conmutador.
- Apagar es la última opción: se pierden las pruebas de la memoria.
- Reinstalar el equipo comprometido: puede quedar una puerta trasera. Corregir la vía de entrada y cambiar contraseñas.
- Restaurar solo después de eliminar la causa.

## Notificación
- Las entidades públicas notifican al **CCN-CERT**. El **INCIBE-CERT** atiende a empresas y ciudadanía.
- Con datos personales, a la autoridad de protección de datos en **72 horas** desde que se conoce la brecha, salvo que sea improbable el riesgo.

## Para ampliar

- [CCN-STIC-801, ENS: Responsabilidades (marzo 2019), y glosario del NIST](https://www.aec.es/wp-media/uploads/DPD-00269.SEG-GUI-007-801_ENS-responsabilidades.pdf)
- [INCIBE, Servicio antiransomware](https://www.incibe.es/empresas/te-ayudamos/servicio-antiransomware)
- [MAGERIT versión 3, Libro I: Método](https://administracionelectronica.gob.es/pae_Home/dam/jcr:fb373672-f804-4d05-8567-2d44b3020387/2012_Magerit_v3_libro1_metodo_es_NIPO_630-12-171-8.pdf)
- [NIST SP 800-61 Rev. 2, Computer Security Incident Handling Guide](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-61r2.pdf)
- [NIST SP 800-94, Guide to Intrusion Detection and Prevention Systems](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-94.pdf)
- [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191)
- [Reglamento (UE) 2016/679, General de Protección de Datos](https://www.boe.es/buscar/doc.php?id=DOUE-L-2016-80807)
- [CISA, «#StopRansomware Guide»](https://www.cisa.gov/stopransomware/ransomware-guide)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 29

## A quién se aplica
- A todo el **sector público** y a las empresas que le prestan servicios o soluciones para ejercer sus competencias.

## Principios básicos
Son **siete** (artículo 5):
1. Seguridad como proceso integral.
2. Gestión de la seguridad basada en los riesgos.
3. Prevención, detección, respuesta y conservación.
4. Existencia de líneas de defensa.
5. Vigilancia continua.
6. Reevaluación periódica.
7. Diferenciación de responsabilidades.

## Categorización
- **Cinco dimensiones**: confidencialidad, integridad, trazabilidad, autenticidad y disponibilidad. La interoperabilidad no es una: tiene su propio esquema, el ENI.
- Cada una se valora como BAJO, MEDIO o ALTO según el **impacto** de un incidente. La categoría del sistema es la de la **más alta**, nunca la media.

## Medidas

| Marco | De qué trata |
| --- | --- |
| Organizativo [org] | Organización de la seguridad |
| Operacional [op] | Operación del sistema en su conjunto |
| Medidas de protección [mp] | Activos concretos |

- La **declaración de aplicabilidad** recoge las medidas elegidas y las compensatorias. La firma el **responsable de la seguridad**.
- Cada persona usa credenciales propias: con cuentas compartidas no se sabe quién hizo cada cosa.

## Auditoría
- Ordinaria, al menos cada **dos años**. Extraordinaria, si hay cambios sustanciales: reinicia el plazo.
- Categoría **BÁSICA**: basta una autoevaluación. **MEDIA y ALTA**: auditoría de certificación.

## Responsabilidades
- Cuatro responsables (artículo 11): de la **información**, del **servicio**, de la **seguridad** y del **sistema**.
- La seguridad va **separada** de la explotación del sistema.

## Para ampliar

- [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 30

## Registros
- Según el ENS, se anota **quién**, **cuándo**, sobre **qué información** y qué **tipo de evento**. Nunca las contraseñas.
- El ENS no fija cuánto tiempo guardarlos: lo decide y documenta cada entidad.
- Todos los equipos deben tener la **misma hora**. Si no, no se puede reconstruir el orden de un ataque.
- Envíalos a **otro servidor**: borrar los locales no elimina la copia.
- Si el disco se llena, llévalos a otro disco antes de borrar nada.

## Alertas
- Herramientas como **Zabbix** comparan cada medida con un **umbral** y avisan.
- Muchos fallos de acceso seguidos en varias cuentas apuntan a que alguien prueba contraseñas: revisa el origen y limita los intentos.

## Correlación y SIEM
- **SIEM**: gestión de información y eventos de seguridad. Recopila, **normaliza** y **correlaciona** registros de distintos sistemas.
- **Normalizar** es escribir igual los datos, como las fechas. **Correlacionar** es unir sucesos que por separado no dicen nada.
- No es un antivirus ni una herramienta de copias.

## Auditoría
- Examina registros y actividades de forma **independiente** para comprobar si los controles son adecuados. No protege por sí misma.

## Para ampliar

- [NIST SP 800-92, Guide to Computer Security Log Management](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-92.pdf)
- [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191)
- [Zabbix, documentación, «Configuring a trigger»](https://www.zabbix.com/documentation/current/en/manual/config/triggers/trigger)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 31

## Phishing y suplantación

| Término | Qué es |
| --- | --- |
| Phishing | Suplantar a una entidad para conseguir datos, normalmente por correo |
| Spear phishing | Dirigido a una persona o entidad concreta |
| Smishing | Por SMS |
| Vishing | Por teléfono |

- Son **ingeniería social**: engañan a la persona. Un ataque de intermediario, en cambio, es técnico.

## Adjuntos maliciosos
- Las **macros** son una entrada habitual de malware. Office las bloquea en los archivos que vienen de Internet.

## SPF, DKIM y DMARC
Los tres se publican en el **DNS**.

- **SPF**: qué servidores pueden enviar en nombre del dominio. `v=spf1 mx -all` solo autoriza a sus servidores de correo. `-` es *fail* (no autorizado), `~` es *softfail* (probablemente no) y `?` es neutral.
- **DKIM**: firma el mensaje. El DNS guarda la **clave pública** en `selector._domainkey`. Si se altera lo firmado, la firma falla. No cifra.
- **DMARC**: compara el dominio del campo «De» con los de SPF y DKIM. Basta con que **uno** sea válido y esté alineado. Si no, pide:

| Política | Qué pide |
| --- | --- |
| `none` | Nada: solo informes |
| `quarantine` | Tratarlo como sospechoso |
| `reject` | Rechazarlo |

Antes de pasar a `reject`, revisa los informes.

## Para ampliar

- [RFC 7208, SPF (IETF)](https://www.rfc-editor.org/rfc/rfc7208.html)
- [RFC 6376, DKIM (IETF)](https://www.rfc-editor.org/rfc/rfc6376.html)
- [RFC 9989, DMARC (IETF, mayo de 2026)](https://www.rfc-editor.org/rfc/rfc9989.html)
- [Microsoft Learn, «Las macros de Internet están bloqueadas de forma predeterminada en Office»](https://learn.microsoft.com/es-es/microsoft-365-apps/security/internet-macros-blocked)
- [MITRE ATT&CK, técnica T1566, «Phishing»](https://attack.mitre.org/techniques/T1566/)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 32

## RPO y RTO
- **RPO**: cuántos **datos** se pueden perder. Marca la frecuencia de las copias.
- **RTO**: cuánto se puede **tardar** en recuperar el servicio.
- **MTD**: tiempo total de parada que la organización tolera.

Ejemplo: con copias cada 30 minutos y una restauración de 6 horas, se cumple un RPO de 1 hora, pero no un RTO de 4.

## Planes
- El **BIA** (análisis de impacto) va primero: identifica los sistemas críticos y el efecto de su parada.
- El **DRP** es el plan de recuperación ante desastres y se hace después.
- El orden de recuperación se decide **antes**, y cuenta los sistemas de los que dependen los demás, como el directorio o el DNS.
- El ENS exige un plan de continuidad cuando la disponibilidad es de nivel **ALTO**. Incluye funciones, medios alternativos y formación.

## Centros alternativos

| Centro | Qué tiene |
| --- | --- |
| Frío | Local, electricidad y comunicaciones |
| Templado | Parte de los equipos |
| Caliente | Equipos y personal listos |

Cuanto más rápido, más caro.

## Pruebas
- **Ejercicio de mesa**: se repasan funciones y decisiones sin tocar los sistemas. **Funcional**: el personal ejecuta sus tareas.

## Para ampliar

- [NIST SP 800-34 Rev. 1, Contingency Planning Guide for Federal Information Systems](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-34r1.pdf)
- [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 33

## Normas

| Norma | Regula |
| --- | --- |
| RD 4/2010 | Esquema Nacional de Interoperabilidad (ENI) |
| RD 311/2022 | Esquema Nacional de Seguridad (ENS) |
| RD 1112/2018 | Accesibilidad de webs y aplicaciones |

- El ENI fija los criterios para que las Administraciones intercambien información y servicios.
- Principios específicos (artículo 4): interoperabilidad como **cualidad integral**, carácter **multidimensional** y enfoque de **soluciones multilaterales**.

## Documento y expediente electrónicos
- El expediente lleva un **índice electrónico firmado**, que garantiza su integridad y permite recuperarlo.
- El **CSV** (código seguro de verificación) solo sirve para comprobar la autenticidad de un documento.

## Metadatos
- Obligatorios del documento: versión de la norma, identificador, órgano, fecha de captura, origen, estado de elaboración, nombre de formato, tipo documental y tipo de firma.
- El **estado de elaboración** dice si es original o copia. El **tipo documental**, si es solicitud, acta, etc.
- Los obligatorios no se modifican durante el procedimiento, salvo para corregir errores. Se pueden añadir otros complementarios.
- **e-EMGDE** es el esquema de metadatos para gestionar documentos electrónicos.

## Formatos
- Se usan **estándares abiertos**, para no obligar a un programa concreto. Otros de uso generalizado, solo como complemento.

## Infraestructuras
- **SIR**: intercambia asientos y documentos entre oficinas de registro.
- **Red SARA**: conecta a las Administraciones españolas entre sí y con redes europeas.
- **Intermediación de datos**: una Administración consulta lo que ya tiene otra, sin pedírselo de nuevo al ciudadano.

## Para ampliar

- [Real Decreto 4/2010, de 8 de enero, por el que se regula el Esquema Nacional de Interoperabilidad](https://www.boe.es/buscar/act.php?id=BOE-A-2010-1331)
- [Norma Técnica de Interoperabilidad de Expediente electrónico (Resolución de 19 de julio de 2011)](https://www.boe.es/diario_boe/txt.php?id=BOE-A-2011-13170)
- [Norma Técnica de Interoperabilidad de Documento electrónico (Resolución de 19 de julio de 2011)](https://www.boe.es/diario_boe/txt.php?id=BOE-A-2011-13169)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 34

## Atención
- El **centro de servicio** es el punto único de contacto con los usuarios. Atiende incidencias y peticiones.
- El **control remoto** permite ver y manejar el equipo del usuario: Asistencia rápida o TeamViewer. **PuTTY** es un terminal SSH y **FileZilla** transfiere ficheros.

## Diagnóstico
- Empieza por lo más simple. Si arranca, pero no hay red: ¿está bien conectado el cable en los dos extremos?
- No des claves de administrador al usuario para resolverlo.

## Escalado
- **Funcional**: a quien sabe más. **Jerárquico**: a quien tiene más responsabilidad.

## Documentación
- La **base de conocimientos** la consultan técnicos y usuarios, que a veces lo resuelven solos.
- Un **error conocido** se anota con su solución temporal, para no investigar de nuevo si se repite.

## Para ampliar

- [Glosario ITIL](https://docs.octopus-itsm.com/en/node/678)
- [Atlassian, «Gestión de problemas»](https://www.atlassian.com/es/itsm/problem-management)
- [Atlassian, «¿Qué es una base de conocimientos?»](https://www.atlassian.com/es/itsm/knowledge-management/what-is-a-knowledge-base)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 35

## Conceptos

| Término | Qué es |
| --- | --- |
| Incidencia | Interrupción no planificada o pérdida de calidad |
| Petición | Algo nuevo, como un acceso. No hay nada roto |
| Problema | La **causa** de una o más incidencias |
| Cambio | Modificar algo que puede afectar al servicio |

La gestión de incidencias **restaura** el servicio. La de problemas evita que **se repitan**.

## Tipos de cambio
- **Estándar**: habitual, de poco riesgo y aprobado de antemano.
- **Normal**: se evalúa y se aprueba antes de hacerlo.
- **Urgente**: hay que hacerlo ya, por ejemplo para resolver una caída.

## Catálogo, activos y niveles
- **Catálogo de servicios**: lo que se puede pedir y cómo. No es el inventario, que dice qué equipos hay y quién los tiene.
- **SLA**: compromisos **medibles**, como un tiempo máximo de respuesta, y qué pasa si no se cumplen.

## Herramientas
- **GLPI** es software libre con mesa de ayuda e inventario. **ITIL** no es un programa: es un marco de buenas prácticas.

## Para ampliar

- [PeopleCert, ITIL 4 Practitioner: Problem Management](https://peoplecert.org/browse-certifications/it-governance-and-service-management/ITIL-1/itil4-practices-problem-management-3688)
- [Atlassian, «Gestión de solicitudes de servicio»](https://www.atlassian.com/es/itsm/service-request-management)
- [Atlassian, «Gestión de cambios»](https://www.atlassian.com/es/itsm/change-management)
- [Atlassian, «Catálogo de servicios de TI»](https://www.atlassian.com/es/itsm/service-request-management/service-catalog)
- [Atlassian, «¿Qué es un SLA?»](https://www.atlassian.com/es/itsm/service-request-management/slas)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 36

## Inventario y asignación
- **OCS Inventory** recoge con agentes el hardware y el software, y puede desplegar programas.
- Una herramienta de **gestión de activos** sigue cada equipo desde la compra hasta la baja y controla sus licencias.
- Para portátiles, el ENS pide un inventario con la persona responsable, un control regular y un procedimiento si se pierden.

## Garantías
- En los contratos públicos, el plazo de garantía cuenta desde la **recepción o conformidad**. Revisa los equipos antes de darla y anota la fecha.

## Licencias
- **OEM**: ligada al equipo, no se traslada. **Retail**: se puede pasar a otro.
- Comparar lo instalado con lo comprado descubre programas sin licencia y licencias sin usar.

## Mantenimiento
- **Correctivo**: repara un fallo. **Preventivo**: intenta evitarlo. **Adaptativo**: ajusta a cambios del entorno.

## Renovación y baja
- Sin soporte no hay parches gratuitos: es motivo para renovar los equipos que no admiten Windows 11.
- Borrar archivos o vaciar la papelera **no basta**. El soporte se borra de forma segura o se destruye, y se deja constancia.
- Lo mismo con la información al acabar su plazo de conservación.

## Para ampliar

- [Real Decreto 311/2022 (ENS) y NIST SP 800-88 Rev. 2](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191)
- [Ley 9/2017, de 8 de noviembre, de Contratos del Sector Público](https://www.boe.es/buscar/act.php?id=BOE-A-2017-12902)
- [Microsoft Learn, «Windows 10 Home y Pro, ciclo de vida»](https://learn.microsoft.com/es-es/lifecycle/products/windows-10-home-and-pro)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 37

## Norma y principios
- El **RD 1112/2018** regula la accesibilidad de webs y aplicaciones móviles del sector público. Transpone la Directiva (UE) 2016/2102.

| Principio | Significa |
| --- | --- |
| Perceptible | Se puede ver u oír |
| Operable | Se puede manejar, también con teclado |
| Comprensible | Se entiende |
| Robusto | Funciona con distintos navegadores y productos de apoyo |

- La **accesibilidad** busca que todas las personas puedan usarlo. La **usabilidad** mide eficacia, eficiencia y satisfacción.

## Webs y aplicaciones
- Contraste mínimo de nivel **AA**: **4,5:1**. Texto grande, 3:1. En nivel AAA, 7:1.
- Cada campo lleva su `<label>`. El *placeholder* no lo sustituye: desaparece al escribir.
- La **declaración de accesibilidad** se revisa al menos una vez al año y tras cada revisión. Se enlaza desde todas las páginas.

## Trámites
- Las **personas jurídicas** están obligadas a relacionarse por medios electrónicos. Las físicas, en general, eligen.
- Si falla la sede, se pueden ampliar los plazos **no vencidos**. Se publican la incidencia y la ampliación.

## Para ampliar

- [Real Decreto 1112/2018, de 7 de septiembre, sobre accesibilidad de sitios web y aplicaciones móviles del sector público](https://www.boe.es/buscar/act.php?id=BOE-A-2018-12699)
- [W3C, «Principios de accesibilidad»](https://www.w3.org/WAI/fundamentals/accessibility-principles/es)
- [W3C, Web Content Accessibility Guidelines (WCAG) 2.1](https://www.w3.org/TR/WCAG21/)
- [Ley 39/2015, de 1 de octubre, del Procedimiento Administrativo Común](https://www.boe.es/buscar/act.php?id=BOE-A-2015-10565)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*

# Tema 38

## Datos abiertos
- La **Ley 37/2007** regula la reutilización. Puede ser libre, con licencia tipo o previa solicitud. **No excluye el uso comercial**.
- Datos de **alto valor**: legibles por máquina y mediante API. Ejemplos: geoespaciales, meteorológicos o de movilidad.
- **CC BY** permite usar y adaptar, también con fines comerciales, si se cita la autoría. **GPL** es para software.

## Formatos reutilizables
- **Legible por máquina**: un programa extrae los datos con facilidad, como CSV o JSON. Una tabla escaneada en un PDF, no.
- **Formato abierto**: independiente de plataformas. Es otra cosa.

## Anonimización
- **Anonimizar**: ya no se puede identificar a nadie. **Seudonimizar**: se puede con información adicional, así que siguen siendo **datos personales**.
- La **k-anonimidad** mira los cuasi-identificadores: edad o municipio, que juntos pueden señalar a alguien.

## Protección de datos

| Artículo del RGPD | De qué trata |
| --- | --- |
| 15 | Derecho de acceso |
| 17 | Supresión («derecho al olvido»), que no es absoluto |
| 35 | Evaluación de impacto, antes de un tratamiento de alto riesgo |
| 51 | Autoridades de control |

- Principios: licitud, limitación de la finalidad, minimización, exactitud, plazo de conservación limitado, integridad y confidencialidad.
- **Delegado de protección de datos**: obligatorio en todo organismo público, salvo los tribunales en su función judicial.
- Supervisan la **AEPD** y, para las administraciones andaluzas, el **Consejo de Transparencia y Protección de Datos**.
- Una brecha de alto riesgo se comunica también a las **personas afectadas**, salvo que los datos estuvieran cifrados.

## Para ampliar

- [Reglamento (UE) 2016/679 (RGPD) y STJUE de 4 de septiembre de 2025, SEPD/JUR, C-413/23 P](https://eur-lex.europa.eu/legal-content/ES/TXT/HTML/?uri=CELEX:62023CJ0413)
- [Ley 37/2007, de 16 de noviembre, sobre reutilización de la información del sector público](https://www.boe.es/buscar/act.php?id=BOE-A-2007-19814)
- [AEPD, «La k-anonimidad como medida de la privacidad»](https://www.aepd.es/documento/nota-tecnica-kanonimidad.pdf)
- [Reglamento (UE) 2016/679, General de Protección de Datos](https://www.boe.es/buscar/doc.php?id=DOUE-L-2016-80807)

*Resumen escrito con IA a partir de las explicaciones contrastadas del banco. No lo ha revisado un especialista: ante la duda, manda la fuente.*
