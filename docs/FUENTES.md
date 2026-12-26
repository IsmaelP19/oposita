# Fuentes de las preguntas de muestra

Las 201 preguntas de muestra las redactó un asistente de IA: 50 se contrastaron el 25 de diciembre de 2026 una a una con
las fuentes de la tabla, abriendo cada documento, y las otras 151 se escribieron el 26 a partir de sus fuentes. La revisión también la hizo una IA: **no la ha validado un
especialista en la materia**.

- Las 201 respuestas marcadas como correctas lo son según su fuente.
- 30 forman los tres supuestos propios (etiqueta `supuesto propio`). Las situaciones son inventadas; lo que se contrasta es
  la respuesta.
- Las de ITIL (temas 34 y 35) citan sobre todo guías de Atlassian: el texto oficial de ITIL es de pago.
- Se corrigieron 5 textos imprecisos: `SAMPLE-T08-0001` (formato de IPv6), `SAMPLE-T16-0001` (nulos en claves ajenas),
  `SAMPLE-T19-0001` (modos del SAI online), `SAMPLE-T31-0001` (cuándo falla DMARC) y `SAMPLE-T38-0001` (datos
  seudonimizados tras la sentencia C-413/23 P del TJUE).
- Fuentes más débiles que la norma original: `SAMPLE-T01-0001` (blog técnico de un fabricante), `SAMPLE-T09-0001`
  (guías de fabricantes; IEEE 802.3 no se consultó), `SAMPLE-T28-0001` (edición de 2019 de la guía CCN-STIC-801,
  anterior al ENS vigente, en una copia de la AEC) y `SAMPLE-T34-0001` (glosario ITIL reproducido por un tercero).

## Resúmenes de los temas

`backend/seed-data/mairena-2026.summaries.md` tiene un resumen de cada tema. Los escribió una IA el 26 de diciembre de 2026
a partir de las explicaciones contrastadas del banco, sin copiar las preguntas. Los enlaces de «Para ampliar» salen de la
tabla de abajo. **Tampoco los ha validado un especialista.**

## Preguntas

| Pregunta | Fuente | Apartado |
| --- | --- | --- |
| `SAMPLE-T01-0001` | [Red Hat Developer, «Reducing Memory Access Times with Caches» (blog técnico del fabricante; no se pudo abrir la documentación de Arm ni de Intel)](https://developers.redhat.com/blog/2016/03/01/reducing-memory-access-times-with-caches) | Introducción y descripción de la caché |
| `SAMPLE-T02-0001` | [Microsoft Learn, «Tutorial: Create a Windows service app» y «Install Server Core App Compatibility FOD» (tabla de componentes)](https://learn.microsoft.com/en-us/dotnet/framework/windows-services/walkthrough-creating-a-windows-service-application-in-the-component-designer) | Apartado «Start and run the service»; para eventvwr.msc y devmgmt.msc, tabla de /windows-server/get-started/server-core-app-compatibility-feature-on-demand |
| `SAMPLE-T03-0001` | [Microsoft Learn, Windows Commands: «sfc» (contrastado con «chkdsk» y «diskpart»)](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/sfc) | Descripción y parámetro /scannow |
| `SAMPLE-T04-0001` | [Microsoft Learn, módulo ServerManager de PowerShell: «Install-WindowsFeature»](https://learn.microsoft.com/en-us/powershell/module/servermanager/install-windowsfeature?view=windowsserver2025-ps) | Sinopsis, descripción y parámetro -IncludeManagementTools |
| `SAMPLE-T05-0001` | [man7.org, páginas de manual journalctl(1), systemctl(1) y dmesg(1)](https://man7.org/linux/man-pages/man1/journalctl.1.html) | journalctl(1), opción -u / --unit= |
| `SAMPLE-T06-0001` | [Microsoft Learn, «Group Policy processing»](https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/group-policy/group-policy-processing) | Orden de procesamiento de los GPO; apartados «Enforced GPOs» y «Block Inheritance» |
| `SAMPLE-T07-0001` | [RFC 1035, Domain Names - Implementation and Specification](https://www.rfc-editor.org/rfc/rfc1035.txt) | Secciones 3.5 (IN-ADDR.ARPA), 3.3.12 (PTR), 3.3.1 (CNAME) y 3.3.9 (MX) |
| `SAMPLE-T08-0001` | [RFC 4291, IP Version 6 Addressing Architecture](https://www.rfc-editor.org/rfc/rfc4291.txt) | Secciones 2 y 2.2 (representación textual) |
| `SAMPLE-T08-0002` | [RFC 4632, Classless Inter-domain Routing (CIDR); la reserva de red y difusión, en RFC 3021 y RFC 1122](https://www.rfc-editor.org/rfc/rfc4632.txt) | RFC 4632, sección 3.1 (tabla de prefijos); RFC 3021, introducción; cálculo 2^(32-26) - 2 = 62 |
| `SAMPLE-T09-0001` | [Cisco, Catalyst 9300 Series Switches Hardware Installation Guide; límite de canal contrastado con libro blanco de Panduit (norma IEEE 802.3 no consultada: de pago)](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/hardware/install/b_c9300_hig/b_c9300_hig_chapter_01001.html) | Capítulo «Product Overview», puertos 10/100/1000; reparto 90 m + 2 x 5 m en el apartado de puertos multigigabit |
| `SAMPLE-T10-0001` | [Cisco, «Inter-Switch Link and IEEE 802.1Q Frame Format»; contrastado con páginas de IEEE 802 sobre 802.3af y 802.1D](https://www.cisco.com/c/en/us/support/docs/lan-switching/8021q/17056-741-4.html) | Apartado sobre la trama IEEE 802.1Q (campo VID de 12 bits) |
| `SAMPLE-T11-0001` | [Wi-Fi Alliance, nota de prensa «Wi-Fi Alliance introduces Wi-Fi CERTIFIED WPA3 security»; propiedades de SAE en Vanhoef y Ronen, «Dragonblood»](https://www.wi-fi.org/news-events/newsroom/wi-fi-alliance-introduces-wi-fi-certified-wpa3-security) | Apartado WPA3-Personal; Dragonblood, secciones 1 y 2.1 (papers.mathyvanhoef.com/dragonblood.pdf) |
| `SAMPLE-T12-0001` | [NIST SP 800-77 Rev. 1, Guide to IPsec VPNs](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-77r1.pdf) | Secciones 2.4.1 (Gateway-to-Gateway) y 2.4.2 (Remote Access) |
| `SAMPLE-T13-0001` | [RFC 3417, Transport Mappings for SNMP](https://www.rfc-editor.org/rfc/rfc3417.txt) | Sección 3.2 (Well-known Values) |
| `SAMPLE-T14-0001` | [NIST SP 800-125, Guide to Security for Full Virtualization Technologies; ESXi contrastado en Broadcom TechDocs](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-125.pdf) | Sección 2.2 (Types of Full Virtualization) |
| `SAMPLE-T15-0001` | [Citrix Virtual Apps and Desktops, «Create machine catalogs»; contrastado con Microsoft Learn, recomendaciones VDI para Windows 10](https://docs.citrix.com/us/en/citrix-virtual-apps-desktops/current-release/install-configure/machine-catalogs-create.html) | Apartado «Desktop types (desktop experience)» |
| `SAMPLE-T16-0001` | [PostgreSQL Documentation, «Constraints»](https://www.postgresql.org/docs/current/ddl-constraints.html) | Apartado 5.5.5 (Foreign Keys); unicidad en 5.5.3 y 5.5.4 |
| `SAMPLE-T17-0001` | [SNIA Online Dictionary, «RAID 6»; contrastado con la página de manual md(4) de Linux (man7.org)](https://www.snia.org/education/online-dictionary/term/raid-6) | Entrada «RAID 6»; md(4), apartados «RAID5» y «RAID6» |
| `SAMPLE-T18-0001` | [NIST SP 800-34 Rev. 1, Contingency Planning Guide for Federal Information Systems](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-34r1.pdf) | Sección 5.1.2 (Full, Incremental, Differential) |
| `SAMPLE-T19-0001` | [Schneider Electric, White Paper 1 (versión 10), «The Different Types of UPS Systems»](https://download.schneider-electric.com/doc/SPD_SADE-5TNM3Y_EN/WP1_V10_EN.pdf) | Apartado «Double conversion on-line UPS», modos on-line, bypass y eco |
| `SAMPLE-T20-0001` | [RFC 9051, IMAP4rev2; contrastado con RFC 1939 (POP3) y RFC 5321 (SMTP)](https://www.rfc-editor.org/rfc/rfc9051.txt) | RFC 9051, resumen (Abstract); RFC 1939, sección 1; RFC 5321, sección 1 |
| `SAMPLE-T21-0001` | [RFC 9110, HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110.txt) | Sección 15.6.3 (502 Bad Gateway); 15.4.2 (301) y 15.5.2 (401) |
| `SAMPLE-T22-0001` | [GNU Bash Reference Manual](https://www.gnu.org/software/bash/manual/html_node/Special-Parameters.html) | Sección 3.4.2 (Special Parameters) |
| `SAMPLE-T23-0001` | [NIST CSRC Glossary, «vulnerability» (contrastado con «threat», «risk» y el artículo de INCIBE «Amenaza vs Vulnerabilidad»)](https://csrc.nist.gov/glossary/term/vulnerability) | Entrada «vulnerability» (FIPS 200, SP 800-53 Rev. 5, SP 800-37 Rev. 2) |
| `SAMPLE-T24-0001` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad (BOE, texto consolidado)](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo IV (Glosario), término «Trazabilidad»; registro de la actividad en anexo II, 4.3.8 [op.exp.8] |
| `SAMPLE-T25-0001` | [RFC 4949, Internet Security Glossary, Version 2 (IETF, 2007)](https://www.rfc-editor.org/rfc/rfc4949.txt) | Entrada «asymmetric cryptography», tutorial |
| `SAMPLE-T26-0001` | [NIST SP 800-41 Rev. 1, Guidelines on Firewalls and Firewall Policy](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-41r1.pdf) | Texto que acompaña a la figura 3-2 (Firewall with a DMZ) |
| `SAMPLE-T27-0001` | [Real Decreto 311/2022, de 3 de mayo (ENS), y RFC 4949](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | RD 311/2022, anexo II, op.acc.4.2 (y art. 20); RFC 4949, «least privilege» |
| `SAMPLE-T28-0001` | [CCN-STIC-801, ENS: Responsabilidades (marzo 2019), y glosario del NIST](https://www.aec.es/wp-media/uploads/DPD-00269.SEG-GUI-007-801_ENS-responsabilidades.pdf) | CCN-STIC-801, apdo. 12, párr. 98; NIST, «residual risk» e «inherent risk» |
| `SAMPLE-T29-0001` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo I, apartados 1 y 4 (y art. 40) |
| `SAMPLE-T29-0002` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo I, apartado 2 (Dimensiones de la seguridad) |
| `SAMPLE-T30-0001` | [NIST SP 800-92, Guide to Computer Security Log Management](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-92.pdf) | Apartado 3.4, Security Information and Event Management Software |
| `SAMPLE-T31-0001` | [RFC 9989, DMARC (IETF, mayo de 2026; deja obsoleta la RFC 7489)](https://www.rfc-editor.org/rfc/rfc9989.txt) | Apartado 4.7, etiqueta «p», e introducción (resultado «pass») |
| `SAMPLE-T32-0001` | [NIST SP 800-34 Rev. 1, Contingency Planning Guide for Federal Information Systems](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-34r1.pdf) | Apartado 3.2.1, definiciones de RTO y RPO |
| `SAMPLE-T33-0001` | [Real Decreto 4/2010, de 8 de enero, por el que se regula el Esquema Nacional de Interoperabilidad](https://www.boe.es/buscar/act.php?id=BOE-A-2010-1331) | Título y artículo 1 |
| `SAMPLE-T34-0001` | [Glosario ITIL (© AXELOS), reproducido en Octopus ITSM (fuente secundaria)](https://docs.octopus-itsm.com/en/node/678) | Entradas «Functional Escalation» y «Hierarchal Escalation» |
| `SAMPLE-T35-0001` | [PeopleCert, ITIL 4 Practitioner: Problem Management](https://peoplecert.org/browse-certifications/it-governance-and-service-management/ITIL-1/itil4-practices-problem-management-3688) | Descripción del módulo |
| `SAMPLE-T36-0001` | [Real Decreto 311/2022 (ENS) y NIST SP 800-88 Rev. 2](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | RD 311/2022, anexo II, mp.si.5; SP 800-88r2, apdo. 4.6 (documentación) |
| `SAMPLE-T37-0001` | [Real Decreto 1112/2018, de 7 de septiembre, sobre accesibilidad de sitios web y aplicaciones móviles del sector público](https://www.boe.es/buscar/act.php?id=BOE-A-2018-12699) | Artículo 1 y disposición final tercera |
| `SAMPLE-T38-0001` | [Reglamento (UE) 2016/679 (RGPD) y STJUE de 4 de septiembre de 2025, SEPD/JUR, C-413/23 P](https://eur-lex.europa.eu/legal-content/ES/TXT/HTML/?uri=CELEX:62023CJ0413) | RGPD, considerando 26 y art. 4.5; sentencia, apartados 82 y 86 |
| `SAMPLE-T08-0003` | [RFC 4632 (CIDR) y RFC 950 (Internet Standard Subnetting Procedure)](https://www.rfc-editor.org/rfc/rfc4632.txt) | RFC 4632, tabla de prefijos (/26); RFC 950, AND de dirección y máscara |
| `SAMPLE-T17-0002` | [IBM Documentation, Disk array capacities](https://ibm.com/docs/en/9040-MR9/p9ed5/ared5dskarraycap.htm) | Fórmulas de capacidad de RAID 5 y RAID 6 |
| `SAMPLE-T05-0002` | [Manual de Linux, chmod(1)](https://man7.org/linux/man-pages/man1/chmod.1.html) | Descripción del modo numérico |
| `SAMPLE-T16-0002` | [Documentación de PostgreSQL, Table Expressions](https://www.postgresql.org/docs/current/queries-table-expressions.html) | Apartado 7.2.1, LEFT OUTER JOIN |
| `SAMPLE-T22-0002` | [Manual de Linux, crontab(5)](https://man7.org/linux/man-pages/man5/crontab.5.html) | Tabla de campos de fecha y hora |
| `SAMPLE-T07-0002` | [Red Hat, DNS name resolution troubleshooting tools](https://www.redhat.com/en/blog/DNS-name-resolution-troubleshooting-tools) | Comparación de ping por nombre y por dirección IP |
| `SAMPLE-T18-0002` | [NIST SP 800-34 Rev. 1, Contingency Planning Guide for Federal Information Systems](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-34r1.pdf) | Apartado 5.1.2, copias incrementales y diferenciales |
| `SAMPLE-T10-0002` | [Cisco, documentación de soporte sobre enrutamiento entre VLAN (documento 41260)](https://www.cisco.com/c/en/us/support/docs/lan-switching/inter-vlan-routing/41260-189.html) | Introducción |
| `SAMPLE-T28-0002` | [INCIBE, Servicio antiransomware](https://www.incibe.es/empresas/te-ayudamos/servicio-antiransomware) | Pasos de respuesta y reporte del incidente |
| `SAMPLE-T32-0002` | [NIST SP 800-34 Rev. 1, Contingency Planning Guide for Federal Information Systems](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-34r1.pdf) | Apartado 3.2.1, definiciones de RTO y RPO |
| `SAMPLE-T17-0003` | [Red Hat, «¿Qué es el almacenamiento conectado a la red?»](https://www.redhat.com/es/topics/data-storage/network-attached-storage) | Apartado «Almacenamiento de conexión directa» |
| `SAMPLE-T17-0004` | [Red Hat, «¿Qué es el almacenamiento conectado a la red?»](https://www.redhat.com/es/topics/data-storage/network-attached-storage) | Apartado sobre los protocolos NFS y SMB |
| `SAMPLE-T17-0005` | [RFC 7143, protocolo iSCSI (IETF)](https://www.rfc-editor.org/rfc/rfc7143.html) | Introducción |
| `SAMPLE-T17-0006` | [Manual de Linux, md(4)](https://man7.org/linux/man-pages/man4/md.4.html) | Apartado «RAID0» |
| `SAMPLE-T17-0007` | [Manual de Linux, md(4)](https://man7.org/linux/man-pages/man4/md.4.html) | Apartados «RAID10», «RAID5» y «RAID6» |
| `SAMPLE-T22-0003` | [Microsoft Learn, about_Pipelines](https://learn.microsoft.com/es-es/powershell/module/microsoft.powershell.core/about/about_pipelines) | Descripción larga |
| `SAMPLE-T22-0004` | [Microsoft Learn, about_Execution_Policies](https://learn.microsoft.com/es-es/powershell/module/microsoft.powershell.core/about/about_execution_policies) | Directiva «RemoteSigned» |
| `SAMPLE-T22-0005` | [Microsoft Learn, Register-ScheduledTask](https://learn.microsoft.com/es-es/powershell/module/scheduledtasks/register-scheduledtask) | Ejemplo 1 |
| `SAMPLE-T22-0006` | [Microsoft Learn, Invoke-RestMethod](https://learn.microsoft.com/es-es/powershell/module/microsoft.powershell.utility/invoke-restmethod) | Descripción |
| `SAMPLE-T22-0007` | [RFC 9110, semántica de HTTP (IETF)](https://www.rfc-editor.org/rfc/rfc9110.html) | Apartado 9.2.2, «Idempotent Methods» |
| `SAMPLE-T29-0003` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo I, determinación de la categoría de seguridad de un sistema |
| `SAMPLE-T29-0004` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo II, grupos de medidas |
| `SAMPLE-T29-0005` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Artículo 28, apartados 2 y 3 |
| `SAMPLE-T29-0006` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Artículo 31.1 |
| `SAMPLE-T29-0007` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Artículo 38.1 |
| `SAMPLE-T31-0002` | [RFC 7208, SPF (IETF)](https://www.rfc-editor.org/rfc/rfc7208.html) | Introducción y apartado 2.6 |
| `SAMPLE-T31-0003` | [RFC 7208, SPF (IETF)](https://www.rfc-editor.org/rfc/rfc7208.html) | Apartados 2.6 y 4.6.2 |
| `SAMPLE-T31-0004` | [RFC 6376, DKIM (IETF)](https://www.rfc-editor.org/rfc/rfc6376.html) | Apartados 1 y 3.6.2.1 |
| `SAMPLE-T31-0005` | [RFC 9989, DMARC (IETF, mayo de 2026)](https://www.rfc-editor.org/rfc/rfc9989.html) | Apartado 4.7, etiqueta «p» |
| `SAMPLE-T31-0006` | [Microsoft Learn, «Las macros de Internet están bloqueadas de forma predeterminada en Office»](https://learn.microsoft.com/es-es/microsoft-365-apps/security/internet-macros-blocked) | Introducción |
| `SAMPLE-T33-0002` | [Norma Técnica de Interoperabilidad de Expediente electrónico (Resolución de 19 de julio de 2011)](https://www.boe.es/diario_boe/txt.php?id=BOE-A-2011-13170) | Apartado III.1 |
| `SAMPLE-T33-0003` | [Norma Técnica de Interoperabilidad de Documento electrónico (Resolución de 19 de julio de 2011)](https://www.boe.es/diario_boe/txt.php?id=BOE-A-2011-13169) | Anexo I |
| `SAMPLE-T33-0004` | [Real Decreto 4/2010, de 8 de enero, por el que se regula el Esquema Nacional de Interoperabilidad](https://www.boe.es/buscar/act.php?id=BOE-A-2010-1331) | Artículo 11.1 |
| `SAMPLE-T33-0005` | [Norma Técnica de Interoperabilidad de Documento electrónico (Resolución de 19 de julio de 2011)](https://www.boe.es/diario_boe/txt.php?id=BOE-A-2011-13169) | Apartado V.1.c) |
| `SAMPLE-T38-0002` | [Ley 37/2007, de 16 de noviembre, sobre reutilización de la información del sector público](https://www.boe.es/buscar/act.php?id=BOE-A-2007-19814) | Anexo, definiciones 7 y 8 |
| `SAMPLE-T38-0003` | [Ley 37/2007, de 16 de noviembre, sobre reutilización de la información del sector público](https://www.boe.es/buscar/act.php?id=BOE-A-2007-19814) | Artículos 3.1 y 4.1 |
| `SAMPLE-T38-0004` | [Ley 37/2007, de 16 de noviembre, sobre reutilización de la información del sector público](https://www.boe.es/buscar/act.php?id=BOE-A-2007-19814) | Artículo 5.5 y anexo, definición 2 |
| `SAMPLE-T38-0005` | [AEPD, «La k-anonimidad como medida de la privacidad»](https://www.aepd.es/documento/nota-tecnica-kanonimidad.pdf) | Apartado III |
| `SAMPLE-T07-0003` | [RFC 2131, DHCP (IETF)](https://www.rfc-editor.org/rfc/rfc2131.html) | Apartado 3.1 |
| `SAMPLE-T07-0004` | [RFC 2131, DHCP (IETF)](https://www.rfc-editor.org/rfc/rfc2131.html) | Apartado 4.4.5 |
| `SAMPLE-T07-0005` | [RFC 5905, NTP versión 4 (IETF)](https://www.rfc-editor.org/rfc/rfc5905.html) | Apartado 2 |
| `SAMPLE-T03-0002` | [Microsoft Learn, «Reparación de una imagen de Windows»](https://learn.microsoft.com/es-es/windows-hardware/manufacture/desktop/repair-a-windows-image) | Argumentos de /Cleanup-Image |
| `SAMPLE-T03-0003` | [Microsoft Learn, «¿Qué es Windows Update para empresas?»](https://learn.microsoft.com/es-es/windows/deployment/update/waas-manage-updates-wufb) | Tabla de períodos máximos de aplazamiento |
| `SAMPLE-T05-0003` | [Manual de Linux, systemctl(1)](https://man7.org/linux/man-pages/man1/systemctl.1.html) | Orden «enable» |
| `SAMPLE-T16-0003` | [PostgreSQL, documentación de GRANT](https://www.postgresql.org/docs/current/sql-grant.html) | Descripción |
| `SAMPLE-T01-0002` | [Microsoft Learn, «Desarrollo de controladores para dispositivos de interfaz humana (HID)»](https://learn.microsoft.com/es-es/windows-hardware/drivers/hid/) | Introducción |
| `SAMPLE-T02-0002` | [Microsoft Learn, «Redirección de carpetas y perfiles de usuario móviles»](https://learn.microsoft.com/es-es/windows-server/storage/folder-redirection/folder-redirection-rup-overview) | Introducción |
| `SAMPLE-T02-0003` | [Microsoft Learn, «Funcionamiento del Control de cuentas de usuario»](https://learn.microsoft.com/es-es/windows/security/application-security/application-control/user-account-control/how-it-works) | Proceso de inicio de sesión |
| `SAMPLE-T02-0004` | [Microsoft Learn, «Cómo se controlan los permisos al copiar y mover archivos y carpetas»](https://learn.microsoft.com/es-es/troubleshoot/windows-client/windows-security/permissions-on-copying-moving-files) | Resumen |
| `SAMPLE-T03-0004` | [Microsoft Learn, «Entorno de recuperación de Windows (Windows RE)»](https://learn.microsoft.com/es-es/windows-hardware/manufacture/desktop/windows-recovery-environment--windows-re--technical-reference) | Puntos de entrada a WinRE |
| `SAMPLE-T03-0005` | [Microsoft Learn, «Introducción al restablecimiento con botón de comando»](https://learn.microsoft.com/es-es/windows-hardware/manufacture/desktop/push-button-reset-overview) | Características de restablecimiento |
| `SAMPLE-T04-0002` | [Microsoft Learn, «Permisos de recurso compartido y NTFS en un servidor de archivos»](https://learn.microsoft.com/es-es/previous-versions/windows/it-pro/windows-server-2008-R2-and-2008/cc754178(v=ws.11)) | Introducción |
| `SAMPLE-T04-0003` | [Microsoft Learn, «icacls»](https://learn.microsoft.com/es-es/windows-server/administration/windows-commands/icacls) | Comentarios, orden canónico de las entradas |
| `SAMPLE-T04-0004` | [Microsoft Learn, «Información general del Administrador de recursos del servidor de archivos»](https://learn.microsoft.com/es-es/windows-server/storage/fsrm/fsrm-overview) | Características |
| `SAMPLE-T04-0005` | [Microsoft Learn, «Clave Eventlog»](https://learn.microsoft.com/es-es/windows/win32/eventlog/eventlog-key) | Tabla de registros |
| `SAMPLE-T04-0006` | [Microsoft Learn, «Instalación y configuración de Administración remota de Windows»](https://learn.microsoft.com/es-es/windows/win32/winrm/installation-and-configuration-for-windows-remote-management) | Configuración predeterminada |
| `SAMPLE-T05-0004` | [Manual de Linux, usermod(8)](https://man7.org/linux/man-pages/man8/usermod.8.html) | Opciones -a, -g y -G |
| `SAMPLE-T05-0005` | [Manual de Debian, apt(8)](https://manpages.debian.org/bookworm/apt/apt.8.es.html) | Orden «update» |
| `SAMPLE-T05-0006` | [Manual de Linux, df(1)](https://man7.org/linux/man-pages/man1/df.1.html) | Descripción y opción -h |
| `SAMPLE-T06-0002` | [Microsoft Learn, «Roles FSMO de Active Directory en Windows»](https://learn.microsoft.com/es-es/troubleshoot/windows-server/active-directory/fsmo-roles) | Rol FSMO del emulador de PDC |
| `SAMPLE-T06-0003` | [Microsoft Learn, «Delegar la administración mediante objetos de unidad organizativa»](https://learn.microsoft.com/es-es/windows-server/identity/ad-ds/plan/delegating-administration-by-using-ou-objects) | Introducción |
| `SAMPLE-T06-0004` | [Microsoft Learn, «Grupos de seguridad de Active Directory»](https://learn.microsoft.com/es-es/windows-server/identity/ad-ds/manage/understand-security-groups) | Tabla de ámbitos de grupo |
| `SAMPLE-T06-0005` | [Microsoft Learn, «Maximum tolerance for computer clock synchronization»](https://learn.microsoft.com/es-es/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/maximum-tolerance-for-computer-clock-synchronization) | Valores predeterminados |
| `SAMPLE-T07-0006` | [Microsoft Learn, «Ubicación de controladores de dominio»](https://learn.microsoft.com/es-es/windows-server/identity/ad-ds/manage/dc-locator) | Proceso del localizador |
| `SAMPLE-T07-0007` | [Microsoft Learn, «Requisitos de puertos y servicios de red para Windows»](https://learn.microsoft.com/es-es/troubleshoot/windows-server/networking/service-overview-and-network-port-requirements) | Active Directory (autoridad de seguridad local) |
| `SAMPLE-T08-0004` | [RFC 826, ARP (IETF)](https://www.rfc-editor.org/rfc/rfc826.txt) | Introducción y ejemplo |
| `SAMPLE-T08-0005` | [RFC 1918 (IETF)](https://www.rfc-editor.org/rfc/rfc1918.txt) | Apartado 3 |
| `SAMPLE-T09-0002` | [IBM, «¿Qué es la topología de red?»](https://www.ibm.com/es-es/think/topics/network-topology) | Topología en estrella |
| `SAMPLE-T10-0003` | [Juniper Networks, «Spanning-Tree Protocol Overview»](https://www.juniper.net/documentation/us/en/software/junos/stp-l2/topics/topic-map/spanning-tree-overview.html) | Prioridad del puente |
| `SAMPLE-T10-0004` | [Juniper Networks, «Bridging and VLANs»](https://www.juniper.net/documentation/us/en/software/junos/multicast-l2/topics/topic-map/bridging-and-vlans.html) | Modo troncal y VLAN nativa |
| `SAMPLE-T10-0005` | [Juniper Networks, «Bridging and VLANs»](https://www.juniper.net/documentation/us/en/software/junos/multicast-l2/topics/topic-map/bridging-and-vlans.html) | Introducción |
| `SAMPLE-T11-0002` | [Cisco Meraki, «Channel Planning Best Practices»](https://documentation.meraki.com/MR/Wi-Fi_Basics_and_Best_Practices/Channel_Planning_Best_Practices) | 2,4 GHz |
| `SAMPLE-T11-0003` | [NIST SP 800-153, Guidelines for Securing Wireless Local Area Networks](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-153.pdf) | Resumen ejecutivo y apartado 2.1 |
| `SAMPLE-T13-0002` | [RFC 2865, RADIUS (IETF)](https://www.rfc-editor.org/rfc/rfc2865.txt) | Apartados 1 y 2 |
| `SAMPLE-T13-0003` | [RFC 2475, Architecture for Differentiated Services (IETF)](https://www.rfc-editor.org/rfc/rfc2475.txt) | Resumen y apartado 2 |
| `SAMPLE-T13-0004` | [RFC 5424, The Syslog Protocol (IETF)](https://www.rfc-editor.org/rfc/rfc5424.txt) | Apartado 6.2.1, tabla 2 |
| `SAMPLE-T14-0002` | [Microsoft Learn, «Planeación de redes de Hyper-V»](https://learn.microsoft.com/es-es/windows-server/virtualization/hyper-v/plan/plan-hyper-v-networking-in-windows-server) | Tipos de conmutador virtual |
| `SAMPLE-T14-0003` | [Microsoft Learn, «Hyper-V storage I/O performance»](https://learn.microsoft.com/en-us/windows-server/administration/performance-tuning/role/hyper-v-server/storage-io-performance) | Virtual files |
| `SAMPLE-T14-0004` | [Microsoft Learn, «Clústeres de conmutación por error»](https://learn.microsoft.com/es-es/windows-server/failover-clustering/failover-clustering-overview) | Introducción |
| `SAMPLE-T14-0005` | [Microsoft Learn, «Información general sobre la migración en vivo»](https://learn.microsoft.com/es-es/windows-server/virtualization/hyper-v/manage/live-migration-overview) | Introducción |
| `SAMPLE-T15-0002` | [Microsoft Learn, «Roles de Servicios de Escritorio remoto»](https://learn.microsoft.com/es-es/windows-server/remote/remote-desktop-services/rds-roles) | Puerta de enlace de Escritorio remoto |
| `SAMPLE-T15-0003` | [Microsoft Learn, «Tipos de contenedores de FSLogix»](https://learn.microsoft.com/es-es/fslogix/concepts-container-types) | Introducción |
| `SAMPLE-T15-0004` | [Microsoft Learn, «Configuración del Agente de conexión a Escritorio remoto para alta disponibilidad»](https://learn.microsoft.com/es-es/windows-server/remote/remote-desktop-services/rds-connection-broker-cluster) | Requisitos previos |
| `SAMPLE-T16-0004` | [PostgreSQL, documentación de CREATE ROLE](https://www.postgresql.org/docs/current/sql-createrole.html) | Parámetros LOGIN y NOLOGIN |
| `SAMPLE-T16-0005` | [PostgreSQL, «SQL Dump»](https://www.postgresql.org/docs/current/backup-dump.html) | Introducción |
| `SAMPLE-T16-0006` | [PostgreSQL, «Continuous Archiving and Point-in-Time Recovery»](https://www.postgresql.org/docs/current/continuous-archiving.html) | Introducción |
| `SAMPLE-T18-0003` | [CISA, «#StopRansomware Guide»](https://www.cisa.gov/stopransomware/ransomware-guide) | Parte 1, preparación |
| `SAMPLE-T18-0004` | [Microsoft Learn, «Almacenamiento inmutable para blobs»](https://learn.microsoft.com/es-es/azure/storage/blobs/immutable-storage-overview) | Introducción |
| `SAMPLE-T18-0005` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo II, medida mp.info.6, refuerzo R1 |
| `SAMPLE-T18-0006` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo II, medida mp.info.6.1 |
| `SAMPLE-T19-0002` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo II, medida mp.if.2 |
| `SAMPLE-T19-0003` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo II, medida mp.if.3.1 |
| `SAMPLE-T20-0002` | [Microsoft Learn, «Acerca de los buzones compartidos»](https://learn.microsoft.com/es-es/microsoft-365/admin/email/about-shared-mailboxes) | Límites de almacenamiento y licencias |
| `SAMPLE-T21-0002` | [RFC 6960, OCSP (IETF)](https://www.rfc-editor.org/rfc/rfc6960.txt) | Resumen y apartado 1 |
| `SAMPLE-T21-0003` | [Apache HTTP Server 2.4, «Log Files»](https://httpd.apache.org/docs/2.4/logs.html) | Error Log |
| `SAMPLE-T23-0002` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Artículo 9.2 y anexo II, medida mp.if.1 |
| `SAMPLE-T23-0003` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Artículo 9.2 y anexo II, medida mp.eq.3 |
| `SAMPLE-T24-0002` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo IV, glosario |
| `SAMPLE-T24-0003` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo IV, glosario |
| `SAMPLE-T24-0004` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo IV, glosario |
| `SAMPLE-T25-0002` | [RFC 8446, TLS 1.3 (IETF)](https://www.rfc-editor.org/rfc/rfc8446.txt) | Apartado 1.2 |
| `SAMPLE-T26-0002` | [CISA, «#StopRansomware Guide»](https://www.cisa.gov/stopransomware/ransomware-guide) | Parte 1, vulnerabilidades expuestas a Internet |
| `SAMPLE-T27-0002` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo II, medida mp.eq.2 |
| `SAMPLE-T27-0003` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo II, medida op.exp.4, refuerzo R1 |
| `SAMPLE-T27-0004` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo II, medida mp.eq.1 |
| `SAMPLE-T28-0003` | [MAGERIT versión 3, Libro I: Método](https://administracionelectronica.gob.es/pae_Home/dam/jcr:fb373672-f804-4d05-8567-2d44b3020387/2012_Magerit_v3_libro1_metodo_es_NIPO_630-12-171-8.pdf) | Apartado 4.1.9 |
| `SAMPLE-T28-0004` | [NIST SP 800-61 Rev. 2, Computer Security Incident Handling Guide](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-61r2.pdf) | Apartado 3, figura 3-1 |
| `SAMPLE-T28-0005` | [NIST SP 800-94, Guide to Intrusion Detection and Prevention Systems](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-94.pdf) | Apartado 2.3 |
| `SAMPLE-T28-0006` | [NIST SP 800-61 Rev. 2, Computer Security Incident Handling Guide](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-61r2.pdf) | Apartado 3.3.4 |
| `SAMPLE-T28-0007` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Artículo 33 |
| `SAMPLE-T28-0008` | [Reglamento (UE) 2016/679, General de Protección de Datos](https://www.boe.es/buscar/doc.php?id=DOUE-L-2016-80807) | Artículo 33.1 |
| `SAMPLE-T30-0002` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo II, medida op.exp.8.1 |
| `SAMPLE-T30-0003` | [NIST SP 800-92, Guide to Computer Security Log Management](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-92.pdf) | Resumen ejecutivo y apartado 2.3 |
| `SAMPLE-T30-0004` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo II, medida op.exp.8, refuerzo R3 |
| `SAMPLE-T30-0005` | [NIST SP 800-92, Guide to Computer Security Log Management](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-92.pdf) | Apartado 3.2 |
| `SAMPLE-T32-0003` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo II, medida op.cont.2 |
| `SAMPLE-T32-0004` | [NIST SP 800-34 Rev. 1, Contingency Planning Guide](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-34r1.pdf) | Apartado 3.4.3 |
| `SAMPLE-T32-0005` | [NIST SP 800-34 Rev. 1, Contingency Planning Guide](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-34r1.pdf) | Apartado 3.5.3 |
| `SAMPLE-T34-0002` | [Atlassian, «Gestión de problemas»](https://www.atlassian.com/es/itsm/problem-management) | Proceso de gestión de problemas |
| `SAMPLE-T34-0003` | [Atlassian, «¿Qué es una base de conocimientos?»](https://www.atlassian.com/es/itsm/knowledge-management/what-is-a-knowledge-base) | Definición y ventajas |
| `SAMPLE-T35-0002` | [Atlassian, «Gestión de solicitudes de servicio»](https://www.atlassian.com/es/itsm/service-request-management) | Solicitudes frente a incidentes |
| `SAMPLE-T35-0003` | [Atlassian, «Gestión de cambios»](https://www.atlassian.com/es/itsm/change-management) | Tipos de cambios |
| `SAMPLE-T35-0004` | [Atlassian, «Catálogo de servicios de TI»](https://www.atlassian.com/es/itsm/service-request-management/service-catalog) | Definición |
| `SAMPLE-T35-0005` | [Atlassian, «¿Qué es un SLA?»](https://www.atlassian.com/es/itsm/service-request-management/slas) | Definición y componentes |
| `SAMPLE-T36-0002` | [Ley 9/2017, de 8 de noviembre, de Contratos del Sector Público](https://www.boe.es/buscar/act.php?id=BOE-A-2017-12902) | Artículo 210.3 |
| `SAMPLE-T36-0003` | [Microsoft Learn, «Windows 10 Home y Pro, ciclo de vida»](https://learn.microsoft.com/es-es/lifecycle/products/windows-10-home-and-pro) | Fechas de soporte |
| `SAMPLE-T36-0004` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo II, medida mp.eq.3.1 |
| `SAMPLE-T37-0002` | [W3C, «Principios de accesibilidad»](https://www.w3.org/WAI/fundamentals/accessibility-principles/es) | Principios |
| `SAMPLE-T37-0003` | [W3C, Web Content Accessibility Guidelines (WCAG) 2.1](https://www.w3.org/TR/WCAG21/) | Criterio 1.4.3 |
| `SAMPLE-T37-0004` | [Real Decreto 1112/2018, sobre accesibilidad de los sitios web y aplicaciones móviles del sector público](https://www.boe.es/buscar/act.php?id=BOE-A-2018-12699) | Artículo 15.1 |
| `SAMPLE-T37-0005` | [Ley 39/2015, de 1 de octubre, del Procedimiento Administrativo Común](https://www.boe.es/buscar/act.php?id=BOE-A-2015-10565) | Artículo 14 |
| `SAMPLE-T35-0006` | [Atlassian, «¿Qué es un SLA?»](https://www.atlassian.com/es/itsm/service-request-management/slas) | Definición y componentes |
| `SAMPLE-T01-0003` | [Microsoft Learn, «Requisitos de Windows 11»](https://learn.microsoft.com/es-es/windows/whats-new/windows-11-requirements) | Requisitos de hardware |
| `SAMPLE-T02-0005` | [Microsoft Learn, «Generalización de una instalación de Windows con Sysprep»](https://learn.microsoft.com/es-es/windows-hardware/manufacture/desktop/sysprep--generalize--a-windows-installation) | Introducción |
| `SAMPLE-T06-0006` | [Microsoft Learn, «Group Policy processing»](https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/group-policy/group-policy-processing) | Orden de procesamiento |
| `SAMPLE-T04-0007` | [Microsoft Learn, «Grupos de seguridad de Active Directory»](https://learn.microsoft.com/es-es/windows-server/identity/ad-ds/manage/understand-security-groups) | Grupos de seguridad |
| `SAMPLE-T27-0005` | [Microsoft Learn, «Resumen de Windows LAPS»](https://learn.microsoft.com/es-es/windows-server/identity/laps/laps-overview) | Introducción |
| `SAMPLE-T29-0008` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo II, medida op.acc.6.6 |
| `SAMPLE-T20-0003` | [Microsoft Learn, «Acerca de los buzones compartidos»](https://learn.microsoft.com/es-es/microsoft-365/admin/email/about-shared-mailboxes) | Introducción |
| `SAMPLE-T15-0005` | [Microsoft Learn, «¿Qué es FSLogix?»](https://learn.microsoft.com/es-es/fslogix/overview-what-is-fslogix) | Introducción |
| `SAMPLE-T33-0006` | [Norma Técnica de Interoperabilidad de Documento electrónico (Resolución de 19 de julio de 2011)](https://www.boe.es/diario_boe/txt.php?id=BOE-A-2011-13169) | Anexo I |
| `SAMPLE-T12-0002` | [Microsoft Learn, «Test-NetConnection»](https://learn.microsoft.com/en-us/powershell/module/nettcpip/test-netconnection) | Descripción y parámetro -Port |
| `SAMPLE-T21-0004` | [RFC 9110, HTTP Semantics (IETF)](https://www.rfc-editor.org/rfc/rfc9110.html) | Apartado 15.6.5 |
| `SAMPLE-T05-0007` | [Manual de Linux, du(1)](https://man7.org/linux/man-pages/man1/du.1.html) | Opciones -s y -h |
| `SAMPLE-T30-0006` | [Real Decreto 311/2022, de 3 de mayo, por el que se regula el Esquema Nacional de Seguridad](https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191) | Anexo II, medida op.exp.8, refuerzos R3 y R4 |
| `SAMPLE-T16-0007` | [PostgreSQL, «Continuous Archiving and Point-in-Time Recovery»](https://www.postgresql.org/docs/current/continuous-archiving.html) | Introducción |
| `SAMPLE-T30-0007` | [Zabbix, documentación, «Configuring a trigger»](https://www.zabbix.com/documentation/current/en/manual/config/triggers/trigger) | Expresión del disparador |
| `SAMPLE-T14-0006` | [Microsoft Learn, «Clústeres de conmutación por error»](https://learn.microsoft.com/es-es/windows-server/failover-clustering/failover-clustering-overview) | Introducción |
| `SAMPLE-T14-0007` | [Microsoft Learn, «Clústeres de conmutación por error»](https://learn.microsoft.com/es-es/windows-server/failover-clustering/failover-clustering-overview) | Volumen compartido de clúster |
| `SAMPLE-T37-0006` | [Ley 39/2015, de 1 de octubre, del Procedimiento Administrativo Común](https://www.boe.es/buscar/act.php?id=BOE-A-2015-10565) | Artículo 32.4 |
| `SAMPLE-T35-0007` | [Atlassian, «Gestión de cambios»](https://www.atlassian.com/es/itsm/change-management) | Tipos de cambios |
| `SAMPLE-T28-0009` | [CISA, «#StopRansomware Guide»](https://www.cisa.gov/stopransomware/ransomware-guide) | Parte 2, detección y análisis |
| `SAMPLE-T31-0007` | [MITRE ATT&CK, técnica T1566, «Phishing»](https://attack.mitre.org/techniques/T1566/) | Descripción |
| `SAMPLE-T30-0008` | [NIST SP 800-92, Guide to Computer Security Log Management](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-92.pdf) | Apartados 2.3.2 y 3.1 |
| `SAMPLE-T38-0006` | [Reglamento (UE) 2016/679, General de Protección de Datos](https://www.boe.es/buscar/doc.php?id=DOUE-L-2016-80807) | Artículo 34 |
| `SAMPLE-T18-0007` | [CISA, «#StopRansomware Guide»](https://www.cisa.gov/stopransomware/ransomware-guide) | Partes 1 y 2 |
| `SAMPLE-T14-0008` | [Microsoft Learn, «Uso de puntos de control de Hyper-V»](https://learn.microsoft.com/es-es/windows-server/virtualization/hyper-v/checkpoints) | Tipos de puntos de control |
| `SAMPLE-T28-0010` | [NIST SP 800-61 Rev. 2, Computer Security Incident Handling Guide](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-61r2.pdf) | Apartado 3.3.4 |
| `SAMPLE-T32-0006` | [NIST SP 800-34 Rev. 1, Contingency Planning Guide](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-34r1.pdf) | Apartado 3.2.3 |
| `SAMPLE-T04-0008` | [Microsoft Learn, «robocopy»](https://learn.microsoft.com/es-es/windows-server/administration/windows-commands/robocopy) | Opciones de copia |
| `SAMPLE-T38-0007` | [Reglamento (UE) 2016/679, General de Protección de Datos](https://www.boe.es/buscar/doc.php?id=DOUE-L-2016-80807) | Artículo 4.5 y considerando 26 |
