import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CatRecord } from '../shared/types';
import { createCat, fetchCats, lockCatName, removeCat, updateCatLocation, updateCatPosition } from './api';
import { CameraCaptureModal } from './components/CameraCaptureModal';
import { CatCutoutModal } from './components/CatCutoutModal';
import { CatDetailModal } from './components/CatDetailModal';
import { GardenWorld } from './components/GardenWorld';

export const App: React.FC = () => {
  const [cats, setCats] = useState<CatRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [capturedCanvas, setCapturedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
  const [selectedCatScreenPosition, setSelectedCatScreenPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [newlyPlacedId, setNewlyPlacedId] = useState<string | null>(null);
  const [petBurstMap, setPetBurstMap] = useState<Record<string, number>>({});

  const viewportCenterRef = useRef<{ x: number; y: number }>({ x: 1400, y: 900 });

  useEffect(() => {
    let active = true;
    fetchCats()
      .then((list) => {
        if (active) {
          setCats(list);
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load garden cats.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCapture = useCallback((canvas: HTMLCanvasElement) => {
    setCameraOpen(false);
    setCapturedCanvas(canvas);
  }, []);

  const handlePlaceInGarden = useCallback(
    async (cutout: {
      imageDataUrl: string;
      aspectRatio: number;
      spottedLocation: string | null;
    }) => {
      const center = viewportCenterRef.current;
      const x = center.x + (Math.random() - 0.5) * 140;
      const y = center.y + (Math.random() - 0.5) * 100;

      const created = await createCat({
        imageDataUrl: cutout.imageDataUrl,
        aspectRatio: cutout.aspectRatio,
        x,
        y,
        spottedLocation: cutout.spottedLocation,
      });

      setCats((prev) => [...prev, created]);
      setCapturedCanvas(null);
      setNewlyPlacedId(created.id);
      setTimeout(() => setNewlyPlacedId((curr) => (curr === created.id ? null : curr)), 1200);
    },
    []
  );

  const handleLockName = useCallback(async (catId: string, name: string) => {
    const updated = await lockCatName(catId, name);
    setCats((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    setSelectedCatId(null);
    setSelectedCatScreenPosition(null);
  }, []);

  const handleUpdateLocation = useCallback(async (catId: string, location: string) => {
    const updated = await updateCatLocation(catId, location);
    setCats((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }, []);

  const handleMoveCat = useCallback(async (catId: string, x: number, y: number) => {
    try {
      const updated = await updateCatPosition(catId, x, y);
      setCats((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not save cat position.');
    }
  }, []);

  const handlePetCat = useCallback((catId: string) => {
    setPetBurstMap((prev) => ({
      ...prev,
      [catId]: (prev[catId] ?? 0) + 1,
    }));
  }, []);

  const handleRemoveCat = useCallback(async (catId: string) => {
    await removeCat(catId);
    setCats((prev) => prev.filter((c) => c.id !== catId));
    setSelectedCatId(null);
    setSelectedCatScreenPosition(null);
  }, []);

  const selectedCat = cats.find((c) => c.id === selectedCatId) ?? null;

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <GardenWorld
        cats={cats}
        paused={cameraOpen || capturedCanvas !== null}
        selectedCatId={selectedCatId}
        newlyPlacedId={newlyPlacedId}
        petBurstMap={petBurstMap}
        onOpenCamera={() => setCameraOpen(true)}
        onUploadPhoto={(canvas) => {
          setLoadError(null);
          setCapturedCanvas(canvas);
        }}
        onUploadError={(msg) => setLoadError(msg)}
        onSelectCat={(cat, screenPosition) => {
          setSelectedCatId(cat.id);
          setSelectedCatScreenPosition(screenPosition);
        }}
        onMoveCat={handleMoveCat}
        viewportCenterRef={viewportCenterRef}
      />

      {loading && (
        <div
          style={{
            position: 'fixed',
            top: 96,
            right: 16,
            zIndex: 500,
            background: 'rgba(255, 250, 240, 0.94)',
            padding: '8px 14px',
            borderRadius: 999,
            fontSize: 13,
            fontWeight: 700,
            border: '1.5px solid #d9c3a3',
          }}
        >
          Loading garden...
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          style={{
            position: 'fixed',
            bottom: 84,
            left: 14,
            zIndex: 500,
            maxWidth: 'calc(100vw - 28px)',
            background: '#fef2f2',
            color: '#b91c1c',
            padding: '8px 14px',
            borderRadius: 14,
            fontSize: 13,
            fontWeight: 700,
            border: '1.5px solid #fecaca',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            boxShadow: '0 8px 20px rgba(0,0,0,0.14)',
          }}
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => setLoadError(null)}
            aria-label="Dismiss error"
            style={{
              border: 'none',
              background: 'transparent',
              color: '#991b1b',
              fontWeight: 900,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            ✕
          </button>
        </div>
      )}

      {cameraOpen && (
        <CameraCaptureModal
          onCapture={handleCapture}
          onClose={() => setCameraOpen(false)}
        />
      )}

      {capturedCanvas && (
        <CatCutoutModal
          capturedCanvas={capturedCanvas}
          onRetake={() => {
            setCapturedCanvas(null);
            setCameraOpen(true);
          }}
          onPlaceInGarden={handlePlaceInGarden}
        />
      )}

      {selectedCat && (
        <CatDetailModal
          cat={selectedCat}
          focusPoint={selectedCatScreenPosition}
          onClose={() => {
            setSelectedCatId(null);
            setSelectedCatScreenPosition(null);
          }}
          onLockName={handleLockName}
          onUpdateLocation={handleUpdateLocation}
          onPet={handlePetCat}
          onRemoveCat={handleRemoveCat}
        />
      )}
    </div>
  );
};

export default App;
