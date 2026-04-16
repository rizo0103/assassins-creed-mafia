import { useEffect, useState } from 'react';
import RoleReveal from '../components/RoleReveal';
import socket from '../socket';

const activeRoles = ["templar", "healer", "davinci", "machiavelli"]

const Game = ({ gameData }) => {
    const [ready, setReady] = useState(false)
    const [phase, setPhase] = useState("night")
    const [timeLeft, setTimeLeft] = useState(60)
    const [players, setPlayers] = useState(gameData?.players || [])
    const [hasActed, setHasActed] = useState(false)
    const [nightMessage, setNightMessage] = useState(null)

    const canAct = activeRoles.includes(gameData?.role) && phase === "night" && !hasActed
    const myPlayer = players.find(p => p.id === socket.id)
    const isAlive = myPlayer && !myPlayer.eliminated

    useEffect(() => {
        socket.on("phase_changed", ({ phase, timeLeft }) => {
            setPhase(phase)
            setTimeLeft(timeLeft)
            setHasActed(false)
            setNightMessage(null)
        })

        socket.on("timer_tick", ({ timeLeft }) => {
            setTimeLeft(timeLeft)
        })

        socket.on("night_results", ({ message }) => {
            setNightMessage(message)
        })

        socket.on("player_eliminated", ({ playerId }) => {
            setPlayers(prev => prev.map(p =>
                p.id === playerId ? { ...p, eliminated: true } : p
            ))
        })

        return () => {
            socket.off("phase_changed")
            socket.off("timer_tick")
            socket.off("night_results")
            socket.off("player_eliminated")
        }
    }, [])

    const handleNightAction = (targetId) => {
        socket.emit("night_action", {
            roomId: gameData.roomId,
            role: gameData.role,
            targetId
        })
        setHasActed(true)
    }

    if (!ready) {
        return <RoleReveal role={gameData?.role} onReady={() => setReady(true)} />
    }

    return (
    <div className="page-top" style={{ maxWidth: '1400px', margin: '0 auto', width: '100%' }}>
         
         {/* ВЕРХНЯЯ ПАНЕЛЬ: Фаза и Таймер */}
         <header className="w-full mb-3">
             <div className={`phase-banner ${phase}`}>
                 <div className="flex-between">
                     <div>
                         <h2 className="phase-title">{phase === 'night' ? 'Notte' : 'Giorno'}</h2>
                         <p className="phase-desc">Флоренция засыпает...</p>
                    </div>
                    <div className="timer urgent">00:45</div>
                    <div className="text-right">
                        <span className="badge badge-assassin">Твоя роль: {gameData.role}</span>
                    </div>
                </div>
            </div>
        </header>
   
        {/* ОСНОВНОЙ КОНТЕНТ: 3 колонки */}
        <main style={{ display: 'grid', gridTemplateColumns: '250px 1fr 300px', gap: '1.5rem', width: '100%', height: 'calc(100vh - 200px)' }}>
            
            {/* 1. Список игроков (Лево) */}
            <section className="flex-col gap-2">
                <h3 className="input-label">Жители города</h3>
                <div className="card card-sm" style={{ overflowY: 'auto', flex: 1 }}>
                    {players.map(p => (
                        <div key={p.id} className={`player-item mb-1 ${p.isDead ? 'eliminated' : ''}`}>
                            <div className="player-avatar">{p.name[0]}</div>
                            <span className="player-name">{p.name}</span>
                        </div>
                    ))}
                </div>
            </section>
   
            {/* 2. Игровая зона (Центр) */}
            <section className="flex-col">
                <div className="card" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                    {/* ТУТ БУДЕТ ЛОГИКА: Если ночь - кнопки выбора, если день - результаты */}
                    <h2 className="text-gold">Выберите цель для клинка</h2>
                    <div className="grid-2 mt-3 w-full">
                        {/* Кнопки выбора целей для Тамплиеров/Лекарей */}
                    </div>
                </div>
            </section>
   
            {/* 3. Чат (Право) */}
            <section className="flex-col gap-2">
                <h3 className="input-label">Тайный чат</h3>
                <div className="chat-box" style={{ height: '100%' }}>
                    <div className="chat-messages">
                        <div className="chat-message system">
                            <span className="chat-message-text">Макиавелли вошел в чат...</span>
                        </div>
                        {/* Сообщения игроков */}
                    </div>
                    <div className="chat-input-row">
                        <input className="input" placeholder="Напишите шепотом..." />
                        <button className="btn btn-primary btn-sm">Sentire</button>
                    </div>
                </div>
            </section>
   
        </main>
   </div>    
)
}

export default Game