"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { RECORTE } from "./ajustes";
import {
  abrirCamara,
  camaraSoportada,
  detenerCamara,
  guardarCamara,
  leerCamaraGuardada,
  listarCamaras,
  mensajeErrorCamara,
  permisoCamaraConcedido,
  type Recorte,
} from "./camara";
import { useAlmacen } from "./usar-persistido";

export type EstadoCamara = "apagada" | "abriendo" | "encendida" | "error" | "sin-soporte";

/** Abre la cámara (la guardada, o la primera) y la apaga al salir de la página. */
export function useCamara(videoRef: RefObject<HTMLVideoElement | null>) {
  const streamRef = useRef<MediaStream | null>(null);
  const [estado, setEstado] = useState<EstadoCamara>("apagada");
  const [error, setError] = useState<string | null>(null);
  const [camaras, setCamaras] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [dimensiones, setDimensiones] = useState({ ancho: 640, alto: 480 });

  const encender = useCallback(async (id?: string | null) => {
    if (!camaraSoportada()) {
      setEstado("sin-soporte");
      setError("Este navegador no puede usar la cámara (se necesita HTTPS o localhost).");
      return;
    }
    setEstado("abriendo");
    setError(null);
    detenerCamara(streamRef.current);
    try {
      const stream = await abrirCamara(id ?? leerCamaraGuardada());
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => undefined);
      }
      const pista = stream.getVideoTracks()[0];
      const real = pista?.getSettings().deviceId ?? null;
      if (real) {
        setDeviceId(real);
        guardarCamara(real);
      }
      setCamaras(await listarCamaras());
      setEstado("encendida");
      pista?.addEventListener("ended", () => {
        setEstado("error");
        setError("La cámara se desconectó. Revisa DroidCam y vuelve a encenderla.");
      });
    } catch (e) {
      setEstado("error");
      setError(mensajeErrorCamara(e));
    }
  }, [videoRef]);

  const apagar = useCallback(() => {
    detenerCamara(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setEstado("apagada");
  }, [videoRef]);

  // Si el permiso ya estaba concedido, enciende sola (útil tras recargar en plena demo).
  useEffect(() => {
    let cancelado = false;
    (async () => {
      if (!camaraSoportada()) {
        setEstado("sin-soporte");
        return;
      }
      if (await permisoCamaraConcedido()) {
        if (!cancelado) await encender();
      }
    })();
    const alCambiarDispositivos = async () => setCamaras(await listarCamaras());
    navigator.mediaDevices?.addEventListener?.("devicechange", alCambiarDispositivos);
    return () => {
      cancelado = true;
      navigator.mediaDevices?.removeEventListener?.("devicechange", alCambiarDispositivos);
      detenerCamara(streamRef.current);
      streamRef.current = null;
    };
  }, [encender]);

  // Dimensiones reales del cuadro (para dibujar el recorte encima)
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const medir = () => {
      if (video.videoWidth && video.videoHeight) setDimensiones({ ancho: video.videoWidth, alto: video.videoHeight });
    };
    video.addEventListener("loadedmetadata", medir);
    video.addEventListener("resize", medir);
    return () => {
      video.removeEventListener("loadedmetadata", medir);
      video.removeEventListener("resize", medir);
    };
  }, [videoRef]);

  return { estado, error, camaras, deviceId, dimensiones, encender, apagar };
}

export type Camara = ReturnType<typeof useCamara>;

/** Recorte guardado en el navegador y compartido entre /demo y /capturar. */
export function useRecorte() {
  const guardado = useAlmacen(RECORTE);
  // Mientras se arrastra, el recorte vive aquí; al soltar se guarda.
  const [temporal, setTemporal] = useState<Recorte | null>(null);
  const recorte = temporal ?? guardado;

  const setRecorte = useCallback((r: Recorte, guardar = true) => {
    if (guardar) {
      RECORTE.escribir(r);
      setTemporal(null);
    } else {
      setTemporal(r);
    }
  }, []);

  /** Para bucles fuera de React: el recorte vigente (el temporal si se está arrastrando). */
  const temporalRef = useRef<Recorte | null>(null);
  useEffect(() => {
    temporalRef.current = temporal;
  }, [temporal]);
  const leerRecorte = useCallback(() => temporalRef.current ?? RECORTE.leer(), []);

  return { recorte, leerRecorte, setRecorte };
}
