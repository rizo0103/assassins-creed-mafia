import { useEffect, useState } from 'react'
import './App.css'
import Lobby from './pages/Lobby'
import Waiting from './pages/Waiting';
import socket from './socket';
import Game from './pages/Game';

function App() {
    const [page, setPage] = useState('lobby');
    const [gameData, setGameData] = useState(null);

    useEffect(() => {
        socket.on("role_assigned", (data) => {
            setGameData(prev => ({ ...prev, role: data.role }));
        });

        socket.on("game_started", () => {
            setPage("game");
        });

        socket.on("room_joined", data => {
            if (page === "game") return ;

            setGameData(data);
            setPage("waiting");
        });

        socket.on("player_left", data => {
            setGameData(prev => ({
                ...prev,
                players: prev.players.filter(p => p.id !== data.playerId)
            }));
        });

        return () => {
            socket.off("role_assigned");
            socket.off("game_started");
            socket.off("room_joined");
            socket.off("player_left");
        };
    }, [page]);

    if (page === "lobby") return <Lobby />
    if (page === "waiting") return <Waiting gameData={gameData} />
    if (page === "game") return <Game gameData={gameData} />
}

export default App
