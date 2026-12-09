'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff } from 'lucide-react';

export interface CameraHandle {
  snapshot: () => string | null;
}

export default function CameraFeed({ cameraRef }: { cameraRef: React.RefObject<CameraHandle | null> }) {
  const video = useRef<HTMLVideoElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let stream: MediaStream | undefined;
    const element = video.current;
    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera access requires HTTPS or localhost and a supported browser.');
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
          audio: false,
        });
        if (cancelled || !element) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        element.srcObject = stream;
        await element.play();
        if (cancelled) return;
        setReady(true);
        cameraRef.current = {
          snapshot() {
            if (!element.videoWidth || element.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return null;
            const scale = Math.min(1, 960 / Math.max(element.videoWidth, element.videoHeight));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(element.videoWidth * scale);
            canvas.height = Math.round(element.videoHeight * scale);
            const context = canvas.getContext('2d');
            if (!context) return null;
            context.drawImage(element, 0, 0, canvas.width, canvas.height);
            return canvas.toDataURL('image/jpeg', 0.82);
          },
        };
      } catch (cause) {
        if (cancelled) return;
        setError(cause instanceof DOMException
          ? 'Could not start the camera. Check permission and whether another app is using it.'
          : (cause as Error).message);
        setEnabled(false);
      }
    }
    void start();
    return () => {
      cancelled = true;
      cameraRef.current = null;
      stream?.getTracks().forEach(track => track.stop());
      if (element) element.srcObject = null;
    };
  }, [enabled, cameraRef]);

  return (
    <section className="glass-panel relative aspect-video overflow-hidden rounded-2xl bg-black" aria-label="Camera preview">
      <video ref={video} autoPlay playsInline muted className="h-full w-full object-contain" />
      {!ready && (
        <div className="absolute inset-0 grid place-content-center gap-2 px-4 text-center text-sm text-gray-300" role="status">
          <CameraOff className="mx-auto h-7 w-7" />
          <p>{error || (enabled ? 'Waiting for camera permission…' : 'Camera is off')}</p>
        </div>
      )}
      <button type="button" onClick={() => { setEnabled(!enabled); setReady(false); setError(''); }}
        className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-lg bg-black/80 px-3 py-2 text-sm text-white">
        <Camera className="h-4 w-4" /> {enabled ? 'Stop camera' : 'Start camera'}
      </button>
    </section>
  );
}
