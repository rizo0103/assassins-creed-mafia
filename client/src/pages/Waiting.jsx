import { useEffect, useState } from 'react'
import socket from '../socket'

const Waiting = ({ gameData }) => {
    const [playersList, setPlayersList] = useState(gameData?.players || [])
    const isHost = gameData?.players.find(p => p.id === socket.id)?.isHost

    const handleStart = () => {
        socket.emit('start_game', { roomId: gameData.roomId })
    }

    useEffect(() => {
        socket.on("room_joined", (data) => {
            setPlayersList(data.players)
        })
        return () => socket.off("room_joined")
    }, [])

    return (
        <div className='page'>

            <div className='game-logo'>
                <div className='logo-title'>Assassini & Templari</div>
                <div className='logo-divider'>✦</div>
                <div className='logo-subtitle'>Firenze, MCDLXXVI</div>
            </div>

            <div className='card' style={{ width: '100%', maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

                {/* Код комнаты */}
                <div style={{ textAlign: 'center' }}>
                    <div className='input-label' style={{ marginBottom: '0.4rem' }}>Код комнаты</div>
                    <div style={{
                        fontFamily: 'var(--font-heading)',
                        fontSize: '2rem',
                        fontWeight: '900',
                        letterSpacing: '0.3em',
                        color: 'var(--gold)'
                    }}>
                        {gameData?.roomId}
                    </div>
                    <div className='text-muted' style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                        Поделись кодом с друзьями
                    </div>
                </div>

                <div className='divider' />

                {/* Список игроков */}
                <div>
                    <div className='input-label' style={{ marginBottom: '0.75rem' }}>
                        Игроки — {playersList.length}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {playersList.map((player) => (
                            <div key={player.id} className='player-item animate-fade-in'>
                                <div className='player-avatar'>
                                    {player.name.charAt(0).toUpperCase()}
                                </div>
                                <span className='player-name'>{player.name}</span>
                                {player.isHost && (
                                    <span className='badge badge-assassin' style={{ marginLeft: 'auto' }}>
                                        Хост
                                    </span>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                <div className='divider' />

                {/* Кнопка старта */}
                {isHost ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <button
                            className='btn btn-primary btn-full'
                            disabled={playersList.length < 3}
                            onClick={handleStart}
                        >
                            ✦ Начать игру
                        </button>
                        {playersList.length < 3 && (
                            <p className='text-muted text-center' style={{ fontSize: '0.85rem' }}>
                                Нужно минимум 3 игрока
                            </p>
                        )}
                    </div>
                ) : (
                    <p className='text-muted text-center' style={{ fontStyle: 'italic' }}>
                        Ожидаем пока хост начнёт игру...
                    </p>
                )}

            </div>
        </div>
    )
}

export default Waiting