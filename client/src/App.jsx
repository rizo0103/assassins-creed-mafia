import { useEffect, useState } from 'react'
import './App.css'
import Lobby from './pages/Lobby'
import Waiting from './pages/Waiting';
import socket from './socket';
import Game from './pages/Game';

function App() {
    const [page, setPage] = useState('lobby');
    const [nightMessages, setNightMessages] = useState("");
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

        socket.on("night_message", ({ message }) => {
            setNightMessages(prev => ([
                ...prev,
                message,
            ]));
        });

        socket.on("vote_results", data => {
            setNightMessages(prev => ([
                ...prev,
                data.message,
            ]));

            if (data.playerId) {
                setGameData(prev => prev.players.map(player => player.id === data.playerId ? {...player, isDead: true} : player));
            }
        });

        return () => {
            socket.off("role_assigned");
            socket.off("game_started");
            socket.off("room_joined");
            socket.off("player_left");
            socket.off("night_message");
            socket.off("vote_results");
        };
    }, [page]);

    if (page === "lobby") return <Lobby />
    if (page === "waiting") return <Waiting gameData={gameData} />
    if (page === "game") return <Game gameData={gameData} nightMessages={nightMessages} />
}

export default App
