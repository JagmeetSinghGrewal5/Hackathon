import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import Dashboard from './pages/Dashboard.jsx'
import Simulator from './pages/Simulator.jsx'

function App() {
  return (
    <BrowserRouter>
      <header className="app-header" style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'14px 20px'}}>
        <div className="brand" style={{display:'flex',alignItems:'center',gap:10}}>
          <img src="/assets/police-badge.svg" alt="Police" style={{width:28,height:28}}/>
          Tourist Safety Command
        </div>
        <nav style={{display:'flex',gap:12}}>
          <Link to="/">Dashboard</Link>
          <Link to="/simulator">Simulator</Link>
        </nav>
      </header>
      <Routes>
        <Route path="/" element={<Dashboard/>} />
        <Route path="/simulator" element={<Simulator/>} />
      </Routes>
    </BrowserRouter>
  )
}

createRoot(document.getElementById('root')).render(<App />)


