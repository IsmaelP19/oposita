# Fuentes de las preguntas de muestra

Las 50 preguntas de muestra las redactó un asistente de IA. El 25 de diciembre de 2026 se contrastaron una a una con
las fuentes de la tabla, abriendo cada documento. La revisión también la hizo una IA: **no la ha validado un
especialista en la materia**.

- Las 50 respuestas marcadas como correctas lo son según su fuente.
- Se corrigieron 5 textos imprecisos: `SAMPLE-T08-0001` (formato de IPv6), `SAMPLE-T16-0001` (nulos en claves ajenas),
  `SAMPLE-T19-0001` (modos del SAI online), `SAMPLE-T31-0001` (cuándo falla DMARC) y `SAMPLE-T38-0001` (datos
  seudonimizados tras la sentencia C-413/23 P del TJUE).
- Fuentes más débiles que la norma original: `SAMPLE-T01-0001` (blog técnico de un fabricante), `SAMPLE-T09-0001`
  (guías de fabricantes; IEEE 802.3 no se consultó), `SAMPLE-T28-0001` (edición de 2019 de la guía CCN-STIC-801,
  anterior al ENS vigente, en una copia de la AEC) y `SAMPLE-T34-0001` (glosario ITIL reproducido por un tercero).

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
