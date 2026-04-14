import { useState } from 'react'
import './App.css'
import Lobby from './pages/Lobby'
import Waiting from './pages/Waiting';

function App() {
    const [page, setPage] = useState('lobby');
    const [gameData, setGameData] = useState(null);

    if (page === "lobby") return <Lobby onJoin={(data) => { setGameData(data); setPage('waiting') }} />
    if (page === 'waiting') return <Waiting gameData={gameData} />
}

export default App
