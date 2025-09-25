import React, { useEffect, useRef, useState } from 'react'
import io from 'socket.io-client'
import dayjs from 'dayjs'

export default function Dashboard(){
  const mapRef = useRef(null)
  const [counts, setCounts] = useState({inside:0,total:0,open:0,resolved:0})
  const touristsById = useRef({})
  const touristMarkers = useRef(new Map())
  const alertMarkers = useRef(new Map())

  useEffect(() => {
    const L = window.L
    const map = L.map('map').setView([28.6139,77.2090], 12)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map)
    const touristsLayer = L.layerGroup().addTo(map)
    const alertsLayer = L.layerGroup().addTo(map)
    mapRef.current = { map, touristsLayer, alertsLayer }

    function upsertTourist(t){
      touristsById.current[t.id] = t
      if(t.lastLocation && t.status === 'active'){
        const { lat, lng } = t.lastLocation
        let m = touristMarkers.current.get(t.id)
        if(!m){
          m = L.marker([lat,lng], { title: t.name }).addTo(touristsLayer)
          m.bindPopup(`<b>${t.name}</b><br/>${t.phone||'-'}<br/>${dayjs(t.enteredAt).format('lll')}`)
          touristMarkers.current.set(t.id, m)
        } else {
          m.setLatLng([lat,lng])
        }
      } else {
        const m = touristMarkers.current.get(t.id)
        if(m){ touristsLayer.removeLayer(m); touristMarkers.current.delete(t.id) }
      }
      refresh()
    }

    function addAlert(a){
      if(a.location){
        const { lat, lng } = a.location
        const m = L.circleMarker([lat,lng], { radius:10, color:'#ef4444', fillColor:'#ef4444', fillOpacity:.6 }).addTo(alertsLayer)
        const t = touristsById.current[a.touristId]
        const label = t ? `${t.name} (${t.phone||'-'})` : a.touristId
        m.bindPopup(`<b>DANGER</b><br/>${label}<br/>${lat.toFixed(5)}, ${lng.toFixed(5)}<br/>${dayjs(a.createdAt).format('lll')}`)
        alertMarkers.current.set(a.id, m)
      }
      refresh()
    }

    function updateAlert(a){
      const m = alertMarkers.current.get(a.id)
      if(m && a.resolvedAt){ alertsLayer.removeLayer(m); alertMarkers.current.delete(a.id) }
      refresh()
    }

    function refresh(){
      fetch('/api/stats').then(r=>r.json()).then(j=>{
        if(j && j.ok){
          setCounts({ inside:j.stats.currentlyInside, total:j.stats.totalEntered, open:j.stats.openAlerts, resolved:j.stats.resolvedAlerts })
        }
      })
    }

    const socket = io()
    socket.on('bootstrap', d => {
      (d.tourists||[]).forEach(upsertTourist)
      (d.alerts||[]).forEach(addAlert)
      refresh()
    })
    socket.on('tourists:upsert', upsertTourist)
    socket.on('alerts:new', addAlert)
    socket.on('alerts:update', updateAlert)

    return () => socket.close()
  }, [])

  return (
    <main className="layout">
      <section className="left"><div id="map" style={{height:'calc(100vh - 58px)'}}/></section>
      <section className="right" style={{padding:16}}>
        <div className="cards" style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
          <div className="card"><h3>Currently Inside</h3><div className="stat">{counts.inside}</div></div>
          <div className="card"><h3>Total Entered</h3><div className="stat">{counts.total}</div></div>
          <div className="card"><h3>Open Alerts</h3><div className="stat">{counts.open}</div></div>
          <div className="card"><h3>Resolved Alerts</h3><div className="stat">{counts.resolved}</div></div>
        </div>
      </section>
    </main>
  )
}


