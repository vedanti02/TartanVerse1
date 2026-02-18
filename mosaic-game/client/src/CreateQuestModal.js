import React, { useState, useEffect } from 'react';
import axios from 'axios';

const SERVER_URL = process.env.REACT_APP_SERVER_URL || (window.location.port === '3000' ? `http://${window.location.hostname}:3001` : '');

function CreateQuestModal({ onClose, onCreated, userPosition, editingQuest }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [points, setPoints] = useState(100);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [category, setCategory] = useState('Other');
  
  // Location Search
  const [locationQuery, setLocationQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedLocation, setSelectedLocation] = useState(null); // { lat, lon, name }
  
  const [friends, setFriends] = useState([]);
  const [selectedFriends, setSelectedFriends] = useState([]);
  const [friendSearch, setFriendSearch] = useState(''); // [NEW] Search filter
  const [availability, setAvailability] = useState({}); // [NEW] { friendId: 'available' | 'busy' }
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [error, setError] = useState('');
  
  useEffect(() => {
    // If editing, pre-fill
    if (editingQuest) {
        setName(editingQuest.name);
        setDescription(editingQuest.description || ''); // Description isn't always passed in list, might be missing
        setPoints(editingQuest.reward || 100);
        setCategory(editingQuest.category || 'Other');
        if (editingQuest.time) {
            const d = new Date(editingQuest.time);
            setDate(d.toISOString().split('T')[0]);
            setTime(d.toTimeString().split(' ')[0].substring(0, 5));
        }
        // Set initial selected location for UI feedback
        setSelectedLocation({
            latitude: editingQuest.latitude,
            longitude: editingQuest.longitude,
            place_name: 'Existing Location'
        });
        
        // [NEW] Pre-fill invited friends
        if (editingQuest.invitedFriends && editingQuest.invitedFriends.length > 0) {
            setSelectedFriends(editingQuest.invitedFriends);
        }
    } else if (userPosition && !selectedLocation) {
        // Default to current location
        setSelectedLocation({
            latitude: userPosition.latitude,
            longitude: userPosition.longitude,
            place_name: 'Current Location'
        });
    }
    
    // Fetch friends for the invite list
    const fetchFriends = async () => {
        try {
            const res = await axios.get(`${SERVER_URL}/api/friends`, { withCredentials: true });
            setFriends(res.data);
        } catch (e) {
            console.error(e);
        }
    };
    fetchFriends();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingQuest, userPosition]);
  
  // Check Availability when Date/Time changes
  useEffect(() => {
      if (date && time) {
          const check = async () => {
              setCheckingAvailability(true);
              try {
                  const startTime = new Date(`${date}T${time}`).toISOString();
                  const res = await axios.post(`${SERVER_URL}/api/friends/availability`, {
                      time: startTime,
                      duration: 1 // Default 1 hour
                  }, { withCredentials: true });
                  setAvailability(res.data || {});
              } catch (e) {
                  console.error("Failed to check availability", e);
              } finally {
                  setCheckingAvailability(false);
              }
          };
          const timeoutId = setTimeout(check, 500); // Debounce
          return () => clearTimeout(timeoutId);
      }
  }, [date, time]);
  
  const toggleFriend = (id) => {
    if (selectedFriends.includes(id)) {
        setSelectedFriends(selectedFriends.filter(fid => fid !== id));
    } else {
        setSelectedFriends([...selectedFriends, id]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name) return setError("Name is required");
    
    // Combine Date & Time
    let startTime = null;
    if (date && time) {
        startTime = new Date(`${date}T${time}`).toISOString();
    }
    
    // Use selected location or fallback (though selectedLocation should always be set by now)
    const lat = selectedLocation ? selectedLocation.latitude : (userPosition ? userPosition.latitude : null);
    const lon = selectedLocation ? selectedLocation.longitude : (userPosition ? userPosition.longitude : null);
    
    if (!lat || !lon) return setError("Location required");
    
    const payload = {
        name,
        description,
        points: parseInt(points),
        time: startTime,
        latitude: lat,
        longitude: lon,
        category,
        inviteFriendIds: selectedFriends
    };
    
    try {
        if (editingQuest) {
             await axios.put(`${SERVER_URL}/api/quests/${editingQuest.id}`, payload, { withCredentials: true });
        } else {
             await axios.post(`${SERVER_URL}/api/quests/create`, payload, { withCredentials: true });
        }
        if (onCreated) onCreated();
        onClose();
    } catch (err) {
        setError(err.response?.data?.error || "Failed to save quest");
    }
  };

  const handleDelete = async () => {
      if (!window.confirm("Are you sure you want to delete this quest?")) return;
      try {
           await axios.delete(`${SERVER_URL}/api/quests/${editingQuest.id}`, { withCredentials: true });
           if (onCreated) onCreated();
           onClose();
      } catch (err) {
           setError("Failed to delete quest");
      }
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 3000
    }}>
      <div style={{
        backgroundColor: 'white', padding: '20px', borderRadius: '12px', width: '90%', maxWidth: '400px',
        maxHeight: '90vh', overflowY: 'auto'
      }}>
        <h2 style={{ marginTop: 0 }}>{editingQuest ? 'Edit Quest' : 'Create Custom Quest'}</h2>
        
        {error && <div style={{ color: 'red', marginBottom: '10px' }}>{error}</div>}
        
        <form onSubmit={handleSubmit}>
            {/* Location Search */}
            <div style={{ marginBottom: '15px', padding: '10px', background: '#f5f5f5', borderRadius: '4px', fontSize: '13px' }}>
                <div style={{fontWeight:'bold', marginBottom:'5px'}}>📍 Location</div>
                <input 
                    type="text" 
                    placeholder="Search places (e.g. Starbucks)..." 
                    value={locationQuery}
                    onChange={async (e) => {
                        const val = e.target.value;
                        setLocationQuery(val);
                        if (val.length > 2) {
                            // Search Mapbox
                            const token = process.env.REACT_APP_MAPBOX_TOKEN || 'pk.eyJ1Ijoic2hhbnRhbnU3IiwiYSI6ImNtMXZ5cTFvMzAxMHkycXE5cGUyN3p0eGcifQ.sLmq87PXV8Hk1q-wXq8Wpw'; // Fallback or from env
                            try {
                                let url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(val)}.json?access_token=${token}&limit=5`;
                                if (userPosition && userPosition.longitude && userPosition.latitude) {
                                    url += `&proximity=${userPosition.longitude},${userPosition.latitude}`;
                                }
                                
                                const res = await fetch(url).then(r => r.json());
                                setSearchResults(res.features || []);
                            } catch (e) {
                                console.error(e);
                            }
                        } else {
                            setSearchResults([]);
                        }
                    }}
                    style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #ccc'}}
                />
                
                {/* Search Results Dropdown */}
                {searchResults.length > 0 && (
                    <div style={{maxHeight:'100px', overflowY:'auto', background:'white', border:'1px solid #ccc', marginTop:'5px'}}>
                        {searchResults.map(result => (
                            <div key={result.id} 
                                 onClick={() => {
                                     setSelectedLocation({
                                         latitude: result.center[1],
                                         longitude: result.center[0],
                                         place_name: result.place_name
                                     });
                                     setSearchResults([]);
                                     setLocationQuery('');
                                 }}
                                 style={{padding:'5px', borderBottom:'1px solid #eee', cursor:'pointer', fontSize:'12px'}}>
                                {result.place_name}
                            </div>
                        ))}
                    </div>
                )}
                
                <div style={{marginTop:'5px', color:'#555'}}>
                   Selected: <strong>{selectedLocation ? selectedLocation.place_name : (userPosition ? 'Current Location' : 'None')}</strong>
                </div>
            </div>

            {/* Category Selection */}
            <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', fontWeight: 'bold' }}>Category</label>
                <select value={category} onChange={e => setCategory(e.target.value)}
                        style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}>
                    <option value="Other">Select Category...</option>
                    <option value="Classes">Classes</option>
                    <option value="Sports">Sports</option>
                    <option value="Food">Food</option>
                    <option value="Coffee">Coffee</option>
                    <option value="Social">Social</option>
                    <option value="Study">Study</option>
                    <option value="Other">Other</option>
                </select>
            </div>

            <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', fontWeight: 'bold' }}>Quest Name</label>
                <input type="text" value={name} onChange={e => setName(e.target.value)} 
                       style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} required />
            </div>
            
            <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', fontWeight: 'bold' }}>Description</label>
                <textarea value={description} onChange={e => setDescription(e.target.value)} 
                          style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
            </div>
            
            <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
                <div style={{ flex: 1 }}>
                     <label style={{ display: 'block', fontWeight: 'bold' }}>Points</label>
                     <input type="number" value={points} onChange={e => setPoints(e.target.value)}
                            style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
                </div>
            </div>
            
            <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
                <div style={{ flex: 1 }}>
                     <label style={{ display: 'block', fontWeight: 'bold' }}>Date</label>
                     <input type="date" value={date} onChange={e => setDate(e.target.value)}
                            style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
                </div>
                <div style={{ flex: 1 }}>
                     <label style={{ display: 'block', fontWeight: 'bold' }}>Time</label>
                     <input type="time" value={time} onChange={e => setTime(e.target.value)}
                            style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
                </div>
            </div>
            
            <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px' }}>
                    Invite Friends ({selectedFriends.length})
                    {checkingAvailability && <span style={{fontSize:'12px', color:'#666', fontWeight:'normal', marginLeft:'10px'}}>Checking schedules... ⏳</span>}
                </label>
                
                <input 
                    type="text" 
                    placeholder="Search friends..." 
                    value={friendSearch}
                    onChange={e => setFriendSearch(e.target.value)}
                    style={{width:'100%', padding:'6px', marginBottom:'5px', borderRadius:'4px', border:'1px solid #ddd'}}
                />
                
                <div style={{ maxHeight: '150px', overflowY: 'auto', border: '1px solid #eee', padding: '5px' }}>
                    {friends
                        .filter(f => f.display_name.toLowerCase().includes(friendSearch.toLowerCase()))
                        .sort((a, b) => {
                            // Sort Order:
                            // 1. Selected always top? Maybe not, keep list stable.
                            // 2. Available ('available') top
                            // 3. Busy ('busy') bottom
                            const statusA = availability[a.id] || 'unknown';
                            const statusB = availability[b.id] || 'unknown';
                            
                            // If user is searching, don't sort by availability, show matches naturally.
                            if (friendSearch) return 0;
                            
                            if (statusA === 'available' && statusB !== 'available') return -1;
                            if (statusA !== 'available' && statusB === 'available') return 1;
                            return 0;
                        })
                        .map(f => {
                            const status = availability[f.id];
                            let statusColor = '#999';
                            if (status === 'available') { statusColor = 'green'; }
                            if (status === 'busy') { statusColor = 'red'; }
                            
                            return (
                                <div key={f.id} onClick={() => toggleFriend(f.id)} 
                                     style={{ 
                                         padding: '5px', cursor: 'pointer', display: 'flex', alignItems: 'center',
                                         background: selectedFriends.includes(f.id) ? '#e3f2fd' : 'transparent',
                                         opacity: (status === 'busy' && !friendSearch) ? 0.6 : 1
                                     }}>
                                    <img src={f.avatar_url || 'https://via.placeholder.com/30'} style={{ width: '24px', height: '24px', borderRadius: '50%', marginRight: '8px' }} alt="" />
                                    <div style={{flex:1}}>
                                        <span>{f.display_name}</span>
                                        {status && <span style={{fontSize:'10px', color: statusColor, marginLeft:'6px'}}>{status === 'available' ? 'Available' : 'Busy'}</span>}
                                    </div>
                                    {selectedFriends.includes(f.id) && <span style={{ marginLeft: 'auto' }}>✅</span>}
                                </div>
                            );
                        })}
                    {friends.length === 0 && <div style={{ color: '#888', fontStyle: 'italic' }}>No friends yet. Add some first!</div>}
                </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                {editingQuest && (
                    <button type="button" onClick={handleDelete} style={{ marginRight: 'auto', padding: '8px 16px', borderRadius: '4px', border: 'none', background: '#F44336', color: 'white', cursor: 'pointer' }}>Delete</button>
                )}
                <button type="button" onClick={onClose} style={{ padding: '8px 16px', borderRadius: '4px', border: '1px solid #ccc', background: 'white', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ padding: '8px 16px', borderRadius: '4px', border: 'none', background: '#9C27B0', color: 'white', fontWeight: 'bold', cursor: 'pointer' }}>{editingQuest ? 'Update' : 'Create'}</button>
            </div>
        </form>
      </div>
    </div>
  );
}

export default CreateQuestModal;
