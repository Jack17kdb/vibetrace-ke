import React from 'react';
import { useAppStore } from '../context/store';

const MapIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
    <line x1="9" y1="3" x2="9" y2="18" /><line x1="15" y1="6" x2="15" y2="21" />
  </svg>
);
const ListIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/>
    <line x1="8" y1="18" x2="21" y2="18"/>
    <line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/>
    <line x1="3" y1="18" x2="3.01" y2="18"/>
  </svg>
);
const ClubIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3"/>
    <path d="M12 2v3M12 19v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M2 12h3M19 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12"/>
  </svg>
);
const BookIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
  </svg>
);
const RecordIcon = () => <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="8"/></svg>;

export const BottomNavDock = () => {
  const { activeTab, setActiveTab, showRecordModal, setShowRecordModal } = useAppStore();
  const toggle = (tab) => setActiveTab(activeTab === tab ? 'sherehe' : tab);

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 glass"
      style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
      <div style={{
        display: 'grid', gridTemplateColumns: '1fr 1fr auto 1fr 1fr',
        alignItems: 'center', padding: '10px 8px',
        paddingBottom: 'calc(10px + env(safe-area-inset-bottom,0px))',
      }}>
        <button className={'nav-btn ' + (activeTab === 'sherehe' ? 'active' : '')} onClick={() => setActiveTab('sherehe')}>
          <MapIcon /><span>Map</span>
        </button>
        <button className={'nav-btn ' + (activeTab === 'list' ? 'active' : '')} onClick={() => toggle('list')}>
          <ListIcon /><span>Near Me</span>
        </button>
        <button className="fab-record" onClick={() => setShowRecordModal(!showRecordModal)}
          aria-label="Record Vibe" style={{ justifySelf: 'center' }}>
          {showRecordModal
            ? <span style={{ fontSize: 20, color: '#fff', fontWeight: 700 }}>✕</span>
            : <RecordIcon />}
        </button>
        <button className={'nav-btn ' + (activeTab === 'clubs' ? 'active' : '')}
          style={{ color: activeTab === 'clubs' ? 'var(--violet)' : undefined }}
          onClick={() => toggle('clubs')}>
          <ClubIcon /><span>Clubs</span>
        </button>
        <button className={'nav-btn ' + (activeTab === 'lore' ? 'active' : '')} onClick={() => toggle('lore')}>
          <BookIcon /><span>Lore</span>
        </button>
      </div>
    </div>
  );
};
