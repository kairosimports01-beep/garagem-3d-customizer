import { useState } from 'react';
import { PhotoStudio } from './components/PhotoStudio';
import { RealGlbStudio } from './components/RealGlbStudio';

export function App() {
  const [viewMode, setViewMode] = useState<'photo' | 'glb'>('photo');

  if (viewMode === 'photo') {
    return (
      <div className="h-screen w-screen overflow-hidden bg-zinc-950">
        <PhotoStudio onSwitchTo3D={() => setViewMode('glb')} />
      </div>
    );
  }

  return <RealGlbStudio onBackToPhoto={() => setViewMode('photo')} />;
}

export default App;
