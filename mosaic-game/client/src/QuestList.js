import React, { useState } from 'react';
import axios from 'axios';
import { getDistanceFromLatLonInKm } from './utils';
import { zones as staticZones } from './zones';
import CreateQuestModal from './CreateQuestModal';

function QuestList({ visitedZones, userPosition, quests, onQuestCreated }) {
  const [isOpen, setIsOpen] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingQuest, setEditingQuest] = useState(null);
  const [invitesExpanded, setInvitesExpanded] = useState(true); // Default open if requests exist

  // Use passed quests or fallback to static zones
  const allQuests = quests || staticZones;
  
  // Filter Invites vs Active
  const invites = allQuests.filter(q => q.inviteStatus === 'pending');
  // Active = Calendar, Static, Created by me, or Accepted Invites
  const activeQuests = allQuests.filter(q => q.inviteStatus !== 'pending');

  const handleRespond = async (questId, status) => {
      try {
          const SERVER_URL = process.env.REACT_APP_SERVER_URL || (window.location.port === '3000' ? `http://${window.location.hostname}:3001` : '');
          await axios.post(`${SERVER_URL}/api/quests/respond`, { questId, status }, { withCredentials: true });
          if (onQuestCreated) onQuestCreated(); // Refresh list
      } catch (e) {
          console.error(e);
      }
  };

  // Calculate distances and sort Active only
  const sortedQuests = activeQuests.map(zone => {
    let distance = null;
    if (userPosition) {
      distance = getDistanceFromLatLonInKm(
        userPosition.latitude,
        userPosition.longitude,
        zone.latitude,
        zone.longitude
      );
    }
    return { ...zone, distance };
  }).sort((a, b) => {
    // completed first, then by distance
    const aVisited = visitedZones.includes(a.id);
    const bVisited = visitedZones.includes(b.id);
    
    if (aVisited && !bVisited) return 1; // Completed goes to bottom
    if (!aVisited && bVisited) return -1;
    
    if (a.distance !== null && b.distance !== null) {
      return a.distance - b.distance;
    }
    return 0;
  });

  // Group by Category
  const categories = ['Classes', 'Sports', 'Food', 'Coffee', 'Social', 'Study', 'Other'];
  
  // Refined Grouping:
  const getCategory = (q) => {
      if (q.category) return q.category;
      if (q.source === 'calendar') return 'Classes'; // Default calendar to classes
      return 'Other';
  };
  
  const grouped = {};
  categories.forEach(c => grouped[c] = []);
  
  sortedQuests.forEach(q => {
      const cat = getCategory(q);
      if (grouped[cat]) grouped[cat].push(q);
      else grouped['Other'].push(q);
  });
  
  const [expandedCats, setExpandedCats] = useState(
      categories.reduce((acc, cat) => ({...acc, [cat]: true}), {})
  );

  const toggleCat = (cat) => {
      setExpandedCats(prev => ({...prev, [cat]: !prev[cat]}));
  };

  return (
    <div style={{
      position: 'absolute',
      // Align with top-left controls but slightly down
      top: '80px', 
      left: '20px',
      zIndex: 1000, // Ensure it's above map

      // Dynamic width/height based on state
      width: isOpen ? '300px' : '50px',
      height: isOpen ? 'auto' : '50px',
      maxHeight: isOpen ? '80vh' : '50px',
      
      backgroundColor: isOpen ? 'white' : '#6A1B9A', // Deep Purple for Magic feel
      borderRadius: isOpen ? '12px' : '50%',
      boxShadow: isOpen ? '0 10px 25px rgba(0,0,0,0.3)' : '0 4px 10px rgba(0,0,0,0.4)',
      
      padding: isOpen ? '15px' : '0',
      overflow: isOpen ? 'auto' : 'hidden',
      
      transition: 'all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)', // Bouncy transition
      display: 'flex',
      flexDirection: 'column',
      
      // Font
      fontFamily: "'Inter', sans-serif"
    }}>
        
      {/* HEADER / TOGGLE BUTTON */}
      <div 
        onClick={() => setIsOpen(!isOpen)}
        style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: isOpen ? 'space-between' : 'center',
            width: '100%',
            height: isOpen ? 'auto' : '100%',
            cursor: 'pointer',
            marginBottom: isOpen ? '10px' : '0',
            borderBottom: isOpen ? '1px solid #eee' : 'none',
            paddingBottom: isOpen ? '10px' : '0'
        }}
        onMouseOver={e => !isOpen && (e.currentTarget.style.transform = 'scale(1.1)')}
        onMouseOut={e => !isOpen && (e.currentTarget.style.transform = 'scale(1)')}
      >
         {isOpen ? (
             <>
                <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', color: '#4A148C' }}>
                    <span style={{ marginRight: '8px', fontSize: '24px' }}>📜</span> 
                    Quest Journal
                </h3>
                <button 
                    style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#999' }}
                    onClick={(e) => { e.stopPropagation(); setIsOpen(false); }}
                >
                    ✕
                </button>
             </>
         ) : (
             <div style={{ fontSize: '24px', color: 'white' }}>📜</div>
         )}
      </div>

      {isOpen && (
        <>
         {/* Pending Invites Section */}
         {/* Pending Invites Dropdown */}
         {invites.length > 0 && (
             <div style={{ marginBottom: '10px' }}>
                 <div 
                   onClick={() => setInvitesExpanded(!invitesExpanded)}
                   style={{ 
                       display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                       padding: '8px', backgroundColor: '#FFEBEE', borderRadius: '4px', marginBottom: '5px',
                       cursor: 'pointer', fontWeight: 'bold', fontSize: '14px', color: '#C62828', border: '1px solid #FFCDD2'
                   }}
                 >
                     <span>📩 Invites ({invites.length})</span>
                     <span>{invitesExpanded ? '▼' : '▶'}</span>
                 </div>
                 
                 {invitesExpanded && invites.map(quest => (
                     <div key={quest.id} style={{ marginBottom: '8px', background: 'white', padding: '8px', borderRadius: '4px', border: '1px solid #FFCDD2', marginLeft: '5px' }}>
                         <div style={{ fontWeight: 'bold', fontSize: '13px' }}>{quest.name}</div>
                         <div style={{ fontSize: '11px', color: '#666' }}>{quest.reward} Points • {quest.category}</div>
                         <div style={{ display: 'flex', gap: '5px', marginTop: '5px' }}>
                             <button onClick={() => handleRespond(quest.id, 'accepted')} style={{ flex: 1, cursor: 'pointer', background: '#4CAF50', color: 'white', border: 'none', borderRadius: '3px', fontSize: '11px', padding: '6px' }}>Accept</button>
                             <button onClick={() => handleRespond(quest.id, 'rejected')} style={{ flex: 1, cursor: 'pointer', background: '#F44336', color: 'white', border: 'none', borderRadius: '3px', fontSize: '11px', padding: '6px' }}>Reject</button>
                         </div>
                     </div>
                 ))}
             </div>
         )}

        <div style={{ marginBottom: '10px' }}>
            <button 
                onClick={() => setShowCreateModal(true)}
                style={{
                    width: '100%',
                    padding: '8px',
                    backgroundColor: '#9C27B0',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontWeight: 'bold'
                }}
            >
                + Plan New Quest
            </button>
        </div>
      
      {/* Render Categories */}
      {categories.map(cat => {
          const questsInCat = grouped[cat];
          if (questsInCat.length === 0) return null;
          
          return (
              <div key={cat} style={{ marginBottom: '10px' }}>
                  <div 
                    onClick={() => toggleCat(cat)}
                    style={{ 
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        padding: '6px', backgroundColor: '#f0f0f0', borderRadius: '4px', marginBottom: '5px',
                        cursor: 'pointer', fontWeight: 'bold', fontSize: '14px'
                    }}
                  >
                      <span>{cat === 'Classes' ? '📚' : cat === 'Sports' ? '⚽' : cat === 'Food' ? '🍔' : cat === 'Coffee' ? '☕' : '📍'} {cat}</span>
                      <span>{expandedCats[cat] ? '▼' : '▶'}</span>
                  </div>
                  
                  {expandedCats[cat] && questsInCat.map(quest => {
                    const isCompleted = visitedZones.includes(quest.id);
                    const isMyCustom = quest.source === 'custom_created'; // || quest.creator_id === ...
                    
                    return (
                      <div key={quest.id} 
                           onClick={() => {
                               if (isMyCustom) {
                                   setEditingQuest(quest);
                                   setShowCreateModal(true);
                               }
                           }}
                           style={{
                        padding: '10px',
                        marginBottom: '8px',
                        marginLeft: '5px', // Indent
                        borderRadius: '8px',
                        backgroundColor: isCompleted ? '#e8f5e9' : 'white',
                        border: isCompleted ? '1px solid #4CAF50' : '1px solid #eee',
                        opacity: isCompleted ? 0.7 : 1,
                        cursor: isMyCustom ? 'pointer' : 'default',
                        position: 'relative'
                      }}>
                        <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>
                            {isCompleted ? '✅ ' : ''}{quest.name}
                        </div>
                        
                        <div style={{ fontSize: '12px', color: '#666', marginBottom: '4px' }}>
                           {quest.distance !== null ? `${(quest.distance * 1000).toFixed(0)}m away` : ''} 
                           {quest.reward ? ` • ${quest.reward} Pts` : ''}
                           {quest.time ? ` • ${new Date(quest.time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}` : ''}
                        </div>
                        
                        {/* Debug info to see source */}
                        {quest.source === 'calendar' && <div style={{fontSize: '10px', color: '#4285F4'}}>📅 Google Calendar</div>}
                        {quest.source === 'custom_created' && <div style={{fontSize: '10px', color: '#9C27B0'}}>👤 Created by You (Click to Edit)</div>}
                        {quest.source === 'custom_invited' && <div style={{fontSize: '10px', color: '#E91E63'}}>📩 Invited</div>}
                      </div>
                    );
                  })}
              </div>
          );
      })}
      </>
      )}

      {showCreateModal && (
        <CreateQuestModal 
             onClose={() => {
                 setShowCreateModal(false);
                 setEditingQuest(null);
             }}
             onCreated={() => {
                 if (onQuestCreated) onQuestCreated();
                 // Optionally refresh lists
             }}
             userPosition={userPosition}
             editingQuest={editingQuest}
        />
      )}
    </div>
  );
}

export default QuestList;
