import React, { useEffect } from 'react';
import { useAppStore } from './context/store';
import { useLocationTracking } from './hooks';
import { InteractiveMap }    from './components/InteractiveMap';
import { GenreFilterRibbon } from './components/GenreFilterRibbon';
import { BottomNavDock }     from './components/BottomNavDock';
import { RecordOverlay }     from './components/RecordOverlay';
import { VibeSwiper }        from './components/VibeSwiper';
import { VibeList }          from './components/VibeList';
import { LoreSheet }         from './components/LoreSheet';
import { ClubsSheet }        from './components/ClubsSheet';
import { VenueSheet }        from './components/VenueSheet';
import { MapLegend }         from './components/MapLegend';
import { PWAInstallModal }   from './components/PWAInstallModal';
import './styles/global.css';

const isAdminPath = window.location.pathname.startsWith('/admin');

function App() {
  if (isAdminPath) {
    const AdminPortal = React.lazy(() => import('./pages/AdminPortal'));
    return (
      <React.Suspense fallback={
        <div className="fixed inset-0 flex items-center justify-center" style={{ background: 'var(--midnight)' }}>
          <div className="spinner" />
        </div>}>
        <AdminPortal />
      </React.Suspense>
    );
  }
  return <MainApp />;
}

function MainApp() {
  const {
    activeTab, showRecordModal, setShowRecordModal,
    selectedVenue, setSelectedVenue,
    selectedLorePin, setSelectedLorePin,
    selectedCluster, setSelectedCluster,
    error, setError, heatmapData, setUserLocation,
  } = useAppStore();

  const { location, loading: locationLoading } = useLocationTracking();

  useEffect(() => { if (location) setUserLocation(location); }, [location, setUserLocation]);
  useEffect(() => {
    if (error) { const t = setTimeout(() => setError(null), 4500); return () => clearTimeout(t); }
  }, [error, setError]);

  const sheetOpen = !selectedCluster && (
    activeTab === 'lore' || activeTab === 'clubs' ||
    activeTab === 'list' || !!selectedVenue
  );

  const total = heatmapData.reduce((s, c) => s + (c.vibeCount || 0), 0);

  if (locationLoading) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-6" style={{ background: 'var(--midnight)' }}>
        <div className="relative">
          <div className="spinner" />
          <div className="absolute inset-0 rounded-full" style={{ boxShadow: '0 0 30px rgba(0,242,254,0.3)' }} />
        </div>
        <p className="font-display text-sm tracking-widest uppercase opacity-80" style={{ color: 'var(--cyan)' }}>
          Locating you in Nairobi...
        </p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 overflow-hidden" style={{ background: 'var(--midnight)' }}>
      <InteractiveMap />
      <GenreFilterRibbon />
      <div className="fixed right-4 z-30 stat-badge flex flex-col items-end"
        style={{ top: 'calc(env(safe-area-inset-top,0px) + 92px)' }}>
        <span className="font-display text-2xl font-bold" style={{ color: 'var(--pink)', lineHeight: 1 }}>
          {total > 0 ? total.toLocaleString() : '--'}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider mt-0.5" style={{ color: 'rgba(255,255,255,0.45)' }}>
          active vibes
        </span>
      </div>
      <BottomNavDock />
      <div className={'overlay ' + (sheetOpen || showRecordModal ? 'visible' : '')}
        onClick={() => {
          setSelectedVenue(null); setSelectedLorePin(null);
          setSelectedCluster(null); setShowRecordModal(false);
        }} />
      <VibeSwiper />
      <RecordOverlay />
      <VibeList />
      <LoreSheet />
      <ClubsSheet />
      {selectedVenue && <VenueSheet venue={selectedVenue} onClose={() => setSelectedVenue(null)} />}
      <MapLegend />
      <PWAInstallModal />
      {error && (
        <div className="fixed left-4 right-4 z-[90] flex justify-center pointer-events-none"
          style={{ bottom: '8rem' }}>
          <div className="toast glass flex items-center gap-3 max-w-sm w-full"
            style={{ borderLeft: '3px solid var(--amber)' }}>
            <span className="text-xl">!</span>
            <span className="text-sm" style={{ color: 'rgba(255,255,255,0.9)' }}>{error}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
