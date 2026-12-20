import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, SlidersHorizontal } from 'lucide-react';
import { CameraBar } from './components/CameraBar';
import { PhotoStudio } from './components/PhotoStudio';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { CAR_MODELS, DEFAULT_CUSTOMIZATION, DEFAULT_WRAPS } from './data/presets';
import { StudioScene } from './three/StudioScene';
import type { CameraPreset, CarCustomization, CarPreset } from './types/car';

function createInitialConfig(): CarCustomization {
  return {
    ...DEFAULT_CUSTOMIZATION,
    wraps: { ...DEFAULT_WRAPS },
  };
}

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<StudioScene | null>(null);
  const initialConfigRef = useRef<CarCustomization>(createInitialConfig());

  const [viewMode, setViewMode] = useState<'photo' | '3d'>('photo');
  const [config, setConfig] = useState<CarCustomization>(() =>
    createInitialConfig()
  );
  const [activeCamera, setActiveCamera] = useState<CameraPreset>('front34');
  const [autoRotate, setAutoRotate] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const currentModel = useMemo(
    () => CAR_MODELS.find((m) => m.id === config.model) ?? CAR_MODELS[0],
    [config.model]
  );

  // Initialize Three.js StudioScene when in 3D mode and guarantee clean dispose
  useEffect(() => {
    if (viewMode !== '3d') return;
    const container = containerRef.current;
    if (!container) return;

    const studio = new StudioScene(container, config);
    sceneRef.current = studio;

    return () => {
      studio.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  // Sync customization changes to the 3D scene
  useEffect(() => {
    sceneRef.current?.applyConfig(config);
  }, [config]);

  // Sync auto-rotate toggle
  useEffect(() => {
    sceneRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  const handleSelectCamera = useCallback((preset: CameraPreset) => {
    setActiveCamera(preset);
    sceneRef.current?.setCameraPreset(preset);
  }, []);

  const handleToggleAutoRotate = useCallback(() => {
    setAutoRotate((prev) => !prev);
  }, []);

  const handleToggleLights = useCallback(() => {
    setConfig((prev) => ({ ...prev, showLightsOn: !prev.showLightsOn }));
  }, []);

  const handleScreenshot = useCallback(() => {
    const dataUrl = sceneRef.current?.captureScreenshot();
    if (!dataUrl) return;

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `garagem-3d-${config.model}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [config.model]);

  const handleReset = useCallback(() => {
    const fresh = createInitialConfig();
    setConfig(fresh);
    setActiveCamera('front34');
    setAutoRotate(false);
    sceneRef.current?.setCameraPreset('front34');
  }, []);

  const handleApplyPreset = useCallback((preset: CarPreset) => {
    setConfig((prev) => ({
      ...prev,
      ...preset.config,
      wraps: preset.config.wraps
        ? { ...prev.wraps, ...preset.config.wraps }
        : prev.wraps,
    }));
  }, []);

  if (viewMode === 'photo') {
    return (
      <div className="h-screen w-screen overflow-hidden bg-zinc-950">
        <PhotoStudio onSwitchTo3D={() => setViewMode('3d')} />
      </div>
    );
  }

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-zinc-950 text-zinc-100 select-none">
      {/* Main 3D Studio Viewport */}
      <main className="relative flex-1 h-full overflow-hidden">
        <div
          ref={containerRef}
          className="h-full w-full cursor-grab active:cursor-grabbing"
          aria-label="Visualizador 3D do veículo"
        />

        {/* Floating Top Bar */}
        <TopBar
          currentModel={currentModel}
          bodyColor={config.bodyColor}
          onScreenshot={handleScreenshot}
          onReset={handleReset}
        />

        {/* Quick Button Back to Realistic Photo Mode */}
        <button
          type="button"
          onClick={() => setViewMode('photo')}
          className="absolute top-4 right-4 z-20 flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-600/90 hover:bg-emerald-500 px-3 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-md transition cursor-pointer"
        >
          <Camera className="h-3.5 w-3.5" />
          <span>Foto Realista (Gol G5)</span>
        </button>

        {/* Floating Camera Bar */}
        <CameraBar
          activeCamera={activeCamera}
          autoRotate={autoRotate}
          lightsOn={config.showLightsOn}
          onSelectCamera={handleSelectCamera}
          onToggleAutoRotate={handleToggleAutoRotate}
          onToggleLights={handleToggleLights}
        />

        {/* Mobile Floating "Personalizar" Button */}
        {!mobileSidebarOpen && (
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="fixed right-4 bottom-20 z-20 flex items-center gap-2 rounded-2xl bg-sky-500 px-4 py-2.5 text-xs font-bold text-white shadow-2xl shadow-sky-500/35 transition-transform active:scale-95 md:hidden cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Personalizar</span>
          </button>
        )}
      </main>

      {/* Right Customization Sidebar */}
      <Sidebar
        config={config}
        isOpen={mobileSidebarOpen}
        onClose={() => setMobileSidebarOpen(false)}
        onChange={setConfig}
        onApplyPreset={handleApplyPreset}
      />
    </div>
  );
}

export default App;
