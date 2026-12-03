document.addEventListener('DOMContentLoaded', async function () {
    const usuario = await verificarSesion();
    if (!usuario) {
        return;
    }

    const pasoInstrucciones = document.getElementById('paso-instrucciones-ruta');
    const botonComenzarRuta = document.getElementById('boton-comenzar-ruta');
    const pasoMapa = document.getElementById('paso-mapa-ruta');
    const pasoExito = document.getElementById('paso-exito-ruta');
    const campoNombreRuta = document.getElementById('ruta-nombre');
    const modoPuntoSalida = document.getElementById('modo-punto-salida');
    const modoPuntoDestino = document.getElementById('modo-punto-destino');
    const botonCentrar = document.getElementById('boton-centrar-mapa');
    const botonSalidaCentro = document.getElementById('boton-salida-centro');
    const botonDestinoUabcs = document.getElementById('boton-destino-uabcs');
    const botonLimpiar = document.getElementById('boton-limpiar-puntos');
    const botonGuardar = document.getElementById('boton-guardar-ruta');
    const cajaEstadoRuta = document.getElementById('caja-estado-ruta');
    const textoEstadoPuntos = document.getElementById('texto-estado-puntos');

    const CENTRO_LA_PAZ = [24.118, -110.318];
    const PADDING_MAPA = { padding: [55, 55] };

    let mapa = null;
    let modoActivo = 'origen';
    let puntoOrigen = null;
    let puntoDestino = null;
    let marcadorOrigen = null;
    let marcadorDestino = null;
    let lineaRuta = null;

    function asegurarMapaInicializado() {
        if (mapa) {
            mapa.invalidateSize();
            return mapa;
        }

        mapa = L.map('mapa-grabar-ruta').setView(CENTRO_LA_PAZ, 13);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: 'OpenStreetMap'
        }).addTo(mapa);

        mapa.on('click', function (evento) {
            ocultarMensaje('aviso-registro-ruta');
            const coordenadas = evento.latlng;
            if (modoActivo === 'origen') {
                colocarOrigen(coordenadas);
                if (!puntoDestino) {
                    seleccionarModo('destino');
                }
            } else {
                colocarDestino(coordenadas);
                if (!puntoOrigen) {
                    seleccionarModo('origen');
                }
            }
        });

        setTimeout(function () {
            if (mapa) {
                mapa.invalidateSize();
            }
        }, 120);

        return mapa;
    }

    function actualizarControlesMapa() {
        if (modoActivo === 'origen') {
            modoPuntoSalida.classList.add('activo');
            modoPuntoSalida.setAttribute('aria-pressed', 'true');
            modoPuntoDestino.classList.remove('activo');
            modoPuntoDestino.setAttribute('aria-pressed', 'false');
        } else {
            modoPuntoSalida.classList.remove('activo');
            modoPuntoSalida.setAttribute('aria-pressed', 'false');
            modoPuntoDestino.classList.add('activo');
            modoPuntoDestino.setAttribute('aria-pressed', 'true');
        }

        if (puntoOrigen) {
            modoPuntoSalida.classList.add('marcado');
        } else {
            modoPuntoSalida.classList.remove('marcado');
        }

        if (puntoDestino) {
            modoPuntoDestino.classList.add('marcado');
        } else {
            modoPuntoDestino.classList.remove('marcado');
        }

        botonLimpiar.disabled = !puntoOrigen && !puntoDestino;
    }

    function seleccionarModo(nuevoModo) {
        modoActivo = nuevoModo === 'destino' ? 'destino' : 'origen';
        actualizarControlesMapa();
        if (!puntoOrigen || !puntoDestino) {
            actualizarMensajeGuia();
        }
    }

    function establecerEstadoBarra(texto, claseEstado) {
        textoEstadoPuntos.textContent = texto;
        cajaEstadoRuta.classList.remove('estado-listo', 'estado-cargando');
        if (claseEstado) {
            cajaEstadoRuta.classList.add(claseEstado);
        }
    }

    function actualizarMensajeGuia() {
        if (puntoOrigen && puntoDestino) {
            return;
        }
        if (modoActivo === 'origen') {
            if (puntoDestino) {
                establecerEstadoBarra('Destino listo. Toca el mapa o usa "Salida: Centro La Paz" para marcar la salida.');
            } else {
                establecerEstadoBarra('Toca el mapa para marcar tu punto de salida.');
            }
        } else {
            if (puntoOrigen) {
                establecerEstadoBarra('Salida marcada. Toca el mapa o usa "Destino: UABCS" para marcar el destino.');
            } else {
                establecerEstadoBarra('Toca el mapa para marcar tu destino.');
            }
        }
    }

    function ajustarVistaMapa() {
        const instancia = asegurarMapaInicializado();
        instancia.invalidateSize();

        if (lineaRuta) {
            instancia.fitBounds(lineaRuta.getBounds(), PADDING_MAPA);
            return;
        }
        if (puntoOrigen && puntoDestino) {
            const limites = L.latLngBounds(
                [puntoOrigen.lat, puntoOrigen.lng],
                [puntoDestino.lat, puntoDestino.lng]
            );
            instancia.fitBounds(limites, PADDING_MAPA);
            return;
        }
        if (puntoOrigen) {
            instancia.setView([puntoOrigen.lat, puntoOrigen.lng], 15);
            return;
        }
        if (puntoDestino) {
            instancia.setView([puntoDestino.lat, puntoDestino.lng], 15);
            return;
        }
        instancia.setView(CENTRO_LA_PAZ, 13);
    }

    function actualizarLineaYEstado() {
        const instancia = asegurarMapaInicializado();
        actualizarControlesMapa();

        if (lineaRuta) {
            instancia.removeLayer(lineaRuta);
            lineaRuta = null;
        }

        if (puntoOrigen && puntoDestino) {
            const origenActual = puntoOrigen;
            const destinoActual = puntoDestino;
            const puntosIniciales = generarCaminoVialLaPaz(
                origenActual.lat,
                origenActual.lng,
                destinoActual.lat,
                destinoActual.lng
            );

            lineaRuta = L.polyline(puntosIniciales, { color: '#057A91', weight: 4 }).addTo(instancia);
            const lineaActual = lineaRuta;
            ajustarVistaMapa();
            establecerEstadoBarra('Trazando el recorrido por las calles de La Paz...', 'estado-cargando');

            obtenerGeometriaCalle(
                origenActual.lat,
                origenActual.lng,
                destinoActual.lat,
                destinoActual.lng
            ).then(function (puntosCalle) {
                if (lineaRuta === lineaActual && puntosCalle && puntosCalle.length >= 2) {
                    lineaActual.setLatLngs(puntosCalle);
                    ajustarVistaMapa();
                }
                if (puntoOrigen && puntoDestino) {
                    establecerEstadoBarra(
                        'Ruta trazada correctamente. Puedes ajustar Salida o Destino en el mapa, o presionar Guardar ruta.',
                        'estado-listo'
                    );
                }
            });
        } else {
            actualizarMensajeGuia();
        }
    }

    function colocarOrigen(coordenadas) {
        const instancia = asegurarMapaInicializado();
        if (marcadorOrigen) {
            instancia.removeLayer(marcadorOrigen);
        }
        puntoOrigen = { lat: Number(coordenadas.lat), lng: Number(coordenadas.lng) };
        marcadorOrigen = L.circleMarker([puntoOrigen.lat, puntoOrigen.lng], {
            radius: 8,
            color: '#FFFFFF',
            weight: 2.5,
            fillColor: '#057A91',
            fillOpacity: 1
        }).addTo(instancia);
        marcadorOrigen.bindTooltip('Salida', { permanent: true, direction: 'top', offset: [0, -6] });
        actualizarLineaYEstado();
    }

    function colocarDestino(coordenadas) {
        const instancia = asegurarMapaInicializado();
        if (marcadorDestino) {
            instancia.removeLayer(marcadorDestino);
        }
        puntoDestino = { lat: Number(coordenadas.lat), lng: Number(coordenadas.lng) };
        marcadorDestino = L.circleMarker([puntoDestino.lat, puntoDestino.lng], {
            radius: 7,
            color: '#FFFFFF',
            weight: 2.5,
            fillColor: '#0F7652',
            fillOpacity: 1
        }).addTo(instancia);
        marcadorDestino.bindTooltip('Destino', { permanent: true, direction: 'top', offset: [0, -6] });
        actualizarLineaYEstado();
    }

    function limpiarMapa() {
        const instancia = asegurarMapaInicializado();
        if (marcadorOrigen) {
            instancia.removeLayer(marcadorOrigen);
        }
        if (marcadorDestino) {
            instancia.removeLayer(marcadorDestino);
        }
        if (lineaRuta) {
            instancia.removeLayer(lineaRuta);
        }
        puntoOrigen = null;
        puntoDestino = null;
        marcadorOrigen = null;
        marcadorDestino = null;
        lineaRuta = null;
        modoActivo = 'origen';
        actualizarLineaYEstado();
        instancia.setView(CENTRO_LA_PAZ, 13);
    }

    if (botonComenzarRuta && pasoInstrucciones) {
        botonComenzarRuta.addEventListener('click', function () {
            pasoInstrucciones.classList.add('formulario-oculto');
            pasoMapa.classList.remove('formulario-oculto');
            setTimeout(function () {
                const instancia = asegurarMapaInicializado();
                instancia.invalidateSize();
                instancia.setView(CENTRO_LA_PAZ, 13);
                actualizarControlesMapa();
                campoNombreRuta.focus();
            }, 60);
        });
    }

    modoPuntoSalida.addEventListener('click', function () {
        seleccionarModo('origen');
    });

    modoPuntoDestino.addEventListener('click', function () {
        seleccionarModo('destino');
    });

    botonCentrar.addEventListener('click', function () {
        ajustarVistaMapa();
    });

    botonSalidaCentro.addEventListener('click', function () {
        ocultarMensaje('aviso-registro-ruta');
        colocarOrigen({ lat: 24.1422, lng: -110.3128 });
        if (!puntoDestino) {
            seleccionarModo('destino');
            ajustarVistaMapa();
        }
    });

    botonDestinoUabcs.addEventListener('click', function () {
        ocultarMensaje('aviso-registro-ruta');
        colocarDestino({ lat: 24.1027, lng: -110.3160 });
        if (!puntoOrigen) {
            seleccionarModo('origen');
            ajustarVistaMapa();
        }
    });

    botonLimpiar.addEventListener('click', function () {
        ocultarMensaje('aviso-registro-ruta');
        limpiarMapa();
    });

    botonGuardar.addEventListener('click', async function () {
        limpiarErroresCampos(['ruta-nombre'], 'aviso-registro-ruta');
        const nombre = campoNombreRuta.value.trim();

        if (!nombre) {
            marcarErrorCampo('ruta-nombre', 'Escribe un nombre fácil de identificar para tu ruta.');
            mostrarMensaje('aviso-registro-ruta', 'Escribe el nombre de la ruta antes de guardarla.');
            campoNombreRuta.focus();
            return;
        }

        if (!puntoOrigen || !puntoDestino) {
            mostrarMensaje('aviso-registro-ruta', 'Debes marcar tanto el punto de salida como el de destino en el mapa.');
            return;
        }

        cambiarEstadoBoton(botonGuardar, true, 'Guardando ruta...');

        try {
            const respuesta = await fetch('/api/rutas-guardadas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nombre: nombre,
                    latitud_origen: Number(puntoOrigen.lat).toFixed(6),
                    longitud_origen: Number(puntoOrigen.lng).toFixed(6),
                    latitud_destino: Number(puntoDestino.lat).toFixed(6),
                    longitud_destino: Number(puntoDestino.lng).toFixed(6)
                })
            });

            const datos = await respuesta.json();

            if (!respuesta.ok) {
                mostrarMensaje('aviso-registro-ruta', datos.mensaje);
                cambiarEstadoBoton(botonGuardar, false);
                return;
            }

            if (pasoInstrucciones) {
                pasoInstrucciones.classList.add('formulario-oculto');
            }
            pasoMapa.classList.add('formulario-oculto');
            pasoExito.classList.remove('formulario-oculto');
        } catch (error) {
            mostrarMensaje('aviso-registro-ruta', 'Error de conexión al guardar la ruta.');
            cambiarEstadoBoton(botonGuardar, false);
        }
    });
});
