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

        socket.on("game_started", data => {
            console.log(data);
            // setGameData(prev => ({
            //     ...prev,
            //     players: data.players,
            // }));

            setPage("game");
        });

        socket.on("room_joined", data => {
            setGameData(data);
            setPage("waiting");
        });

        return () => {
            socket.off("role_assigned");
            socket.off("game_started");
            socket.off("room_joined");
        };
    }, []);

    if (page === "lobby") return <Lobby />
    if (page === "waiting") return <Waiting gameData={gameData} />
    if (page === "game") return <Game gameData={gameData} />
}

export default App
