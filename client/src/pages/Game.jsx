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
        <div className='page-top' style={{ gap: '1rem', width: '100%', maxWidth: '600px', margin: '0 auto', padding: '2rem 1rem' }}>

            {/* Фаза + таймер */}
            <div className={`phase-banner ${phase === 'night' ? 'night' : 'day'} animate-fade-in`}>
                <div className='phase-title'>
                    {phase === 'night' ? '🌙 Ночь' : phase === 'day' ? '☀️ День' : '🗳️ Голосование'}
                </div>
                <div className='phase-desc'>
                    {phase === 'night' && 'Флоренция погружается во тьму...'}
                    {phase === 'day' && 'Город пробуждается. Найдите тамплиера.'}
                    {phase === 'vote' && 'Братство выносит приговор.'}
                </div>
                <div className={`timer ${timeLeft <= 10 ? 'urgent' : ''}`} style={{ marginTop: '0.5rem' }}>
                    {timeLeft}с
                </div>
            </div>

            {/* Ночное сообщение */}
            {nightMessage && (
                <div className='alert alert-info animate-fade-in'>
                    {nightMessage}
                </div>
            )}

            {/* Список игроков */}
            <div className='card'>
                <div className='input-label' style={{ marginBottom: '0.75rem' }}>
                    Братство — {players.filter(p => !p.eliminated).length} живых
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {players.map(player => (
                        <div
                            key={player.id}
                            className={`player-item ${player.eliminated ? 'eliminated' : ''} ${canAct && player.id !== socket.id && !player.eliminated ? 'clickable' : ''}`}
                            style={{ cursor: canAct && player.id !== socket.id && !player.eliminated ? 'pointer' : 'default' }}
                            onClick={() => {
                                if (canAct && player.id !== socket.id && !player.eliminated) {
                                    handleNightAction(player.id)
                                }
                            }}
                        >
                            <div className='player-avatar'>
                                {player.name.charAt(0).toUpperCase()}
                            </div>
                            <span className='player-name'>{player.name}</span>
                            {player.id === socket.id && (
                                <span className='badge badge-assassin' style={{ marginLeft: 'auto' }}>Ты</span>
                            )}
                            {player.eliminated && (
                                <span className='text-muted' style={{ marginLeft: 'auto', fontSize: '0.8rem' }}>устранён</span>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Ночные действия */}
            {phase === 'night' && (
                <div className='card animate-fade-in'>
                    {!isAlive ? (
                        <p className='text-muted text-center'>Ты устранён. Наблюдай за игрой.</p>
                    ) : canAct ? (
                        <p className='text-muted text-center' style={{ fontStyle: 'italic' }}>
                            Выбери цель — кликни на игрока выше
                        </p>
                    ) : hasActed ? (
                        <p className='text-muted text-center'>✦ Действие совершено. Ожидай рассвета...</p>
                    ) : (
                        <p className='text-muted text-center'>Ты ассасин. Жди пока братья выполнят свою работу...</p>
                    )}
                </div>
            )}

        </div>
    )
}

export default Game