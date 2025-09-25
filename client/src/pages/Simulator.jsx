import React, { useState } from 'react'

export default function Simulator(){
  const [tid, setTid] = useState(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [lat, setLat] = useState(28.6139)
  const [lng, setLng] = useState(77.2090)
  const [msg, setMsg] = useState('')

  async function enter(){
    const r = await fetch('/api/tourists/enter', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ name, phone }) })
    const j = await r.json()
    if(j.ok){ setTid(j.tourist.id); setMsg('Entered') }
  }
  async function leave(){ if(!tid) return; await fetch(`/api/tourists/${tid}/leave`, { method:'POST' }); setMsg('Left') }
  async function loc(){ if(!tid) return; await fetch(`/api/tourists/${tid}/location`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ lat:Number(lat), lng:Number(lng) }) }); setMsg('Location sent') }
  async function danger(){ if(!tid) return; await fetch(`/api/tourists/${tid}/danger`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ lat:Number(lat), lng:Number(lng) }) }); setMsg('Danger sent') }

  return (
    <div style={{maxWidth:640, margin:'24px auto', background:'#0f172a', border:'1px solid #273244', borderRadius:12, padding:16}}>
      <h2>Tourist App Simulator</h2>
      <div className="grid" style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>
        <div><label>Name</label><input value={name} onChange={e=>setName(e.target.value)} placeholder="John"/></div>
        <div><label>Phone</label><input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+91 ..."/></div>
      </div>
      <div style={{display:'flex',gap:10,marginTop:10}}>
        <button className="btn primary" onClick={enter}>Enter Journey</button>
        <button className="btn" onClick={leave}>Leave Journey</button>
      </div>
      <div className="grid" style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10, marginTop:10}}>
        <div><label>Latitude</label><input value={lat} onChange={e=>setLat(e.target.value)} /></div>
        <div><label>Longitude</label><input value={lng} onChange={e=>setLng(e.target.value)} /></div>
      </div>
      <div style={{display:'flex',gap:10,marginTop:10}}>
        <button className="btn" onClick={loc}>Send Location</button>
        <button className="btn danger" onClick={danger}>DANGER</button>
      </div>
      <div className="small" style={{color:'#9ca3af',marginTop:10}}>Tourist ID: {tid || '-'}</div>
      <div className="log" style={{color:'#9ca3af',fontSize:12,marginTop:8}}>{msg}</div>
    </div>
  )
}


