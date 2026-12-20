---
titulo: Infraestructura
orden: 3
categoria: programacion
resumen: Raspberry Pi, red local, VPN y copias de seguridad detrás del proyecto.
imagen: ../../assets/proyectos/multiguerras/rpi1.png
---

Al empezar, empecé a crear:

- La [Renderfarm de Flamenco](#render-farm-de-flamenco-a-sheepit) con la RPI4 conectada a una VPN de Zero Tier (Actualmente uso Tailscale)
- La [Organización de Github](https://github.com/multiguerras) para gestionar el código y los repositorios de cada proyecto.

Después, Github se me quedó corto con la gestión de archivos grandes del proyecto de Unreal, así que migré a [Gitea](https://gitea.com/) para guardar todo de forma local en la RPI4.

### Almacenamiento:
Y en cuanto al almacenamiento, usaba Samba para compartir los archivos de [Flamenco](https://flamenco.blender.org/) pero al final no lo usé. Y para compartir los archivos, renderizados y demás usé [Syncthing](https://syncthing.net/) cuando había que copiar los archivos y la función de compartir archivos de Windows cuando solo necesitaba acceder puntualmente. Todo estaba guardado en mi ordenador y hacía copias de seguridad recurrentes.

## Raspberry Pi

### Carcasa
Diseñé esta carcasa en SolidWorks y la imprimí en 3D.

<iframe loading="lazy" title="Carcasa pantalla rpi4 5''" frameborder="0" allowfullscreen mozallowfullscreen="true" webkitallowfullscreen="true" allow="autoplay; fullscreen; xr-spatial-tracking" xr-spatial-tracking execution-while-out-of-viewport execution-while-not-rendered web-share width="100%" height="450" src="https://sketchfab.com/models/a03612f7b3c34259a1534b39a76d5e55/embed?autostart=1&annotations_visible=0&preload=0&annotation_cycle=4&dnt=1"> </iframe>

<div class="pd-galeria" style="grid-template-columns: repeat(auto-fill, minmax(40%, 1fr));">

![Carcasa RPI4](../../assets/proyectos/multiguerras/rpi0.png)
![Carcasa RPI4](../../assets/proyectos/multiguerras/rpi1.png)

<video src="/proyvid/multiguerras/rpi4carcasa.mp4" muted preload="none"></video>

</div>

### Inicio remoto
Como la RPI4 se inicia nada más enchufarla a la corriente, le metí un [enchufe inteligente](https://www.philips-hue.com/es-es/p/hue-smart-plug/8719514342309) que se podía encender y apagar desde Google Home.

### Servicios

- [PostgreSQL](#postgresql) (Para gestionar los proyectos de Resolve)
- [Flamenco](https://flamenco.blender.org/) (Renderfarm antigua)
- [Gitea](https://about.gitea.com/) para gestión de repositorios
- Servidor de archivos SAMBA

### PostgreSQL

Varias personas tenían que trabajar sobre el mismo proyecto de Resolve. La
solución fue montar PostgreSQL con pgAdmin en la RPI4, accesible por VPN, para
que Resolve gestionara los proyectos en modo colaborativo.

## VPNs

### [Hamachi](https://vpn.net/)

- Usado en primeras pruebas
- No lo usé por limitación de 5 dispositivos/red.

### [ZeroTier](https://www.zerotier.com/)

- 25 dispositivos/red (En el momento de usarlo)

## Automatizaciones

He usado diversos scripts de Python para automatizar tareas repetitivas.
Un ejemplo bastante importante es el script encargado de generar el CSV con los metadatos de las escenas de Unreal. Su repo es [este](https://github.com/multiguerras/TimecodeUnreal).