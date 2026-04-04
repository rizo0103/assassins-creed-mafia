import { useState } from 'react'

const Lobby = () => {
    const [playerName, setPlayerName] = useState('')
    const [roomId, setRoomId] = useState('')
    const [mode, setMode] = useState('choose')

    return (
        <div className='page'>

            <div className='game-logo'>
                <div className='logo-title'>Assassini & Templari</div>
                <div className='logo-divider'>✦</div>
                <div className='logo-subtitle'>Firenze, MCDLXXVI</div>
            </div>

            <div className='card' style={{ width: '100%', maxWidth: '400px' }}>

                {mode === 'choose' && (
                    <div className='animate-fade-in' style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <p className='text-muted text-center'>
                            Добро пожаловать. Создай комнату или войди по коду.
                        </p>
                        <div className='divider' />
                        <button className='btn btn-primary btn-full' onClick={() => setMode('create')}>
                            ✦ Создать комнату
                        </button>
                        <button className='btn btn-outline btn-full' onClick={() => setMode('join')}>
                            Войти в комнату
                        </button>
                    </div>
                )}

                {mode === 'create' && (
                    <div className='animate-fade-in' style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <h3 style={{ fontFamily: 'var(--font-heading)', color: 'var(--gold)', letterSpacing: '0.05em' }}>
                            Новая комната
                        </h3>
                        <div className='divider' />
                        <div className='input-group'>
                            <label className='input-label'>Твоё имя</label>
                            <input
                                className='input'
                                placeholder='Введи имя, fratello...'
                                value={playerName}
                                onChange={e => setPlayerName(e.target.value)}
                            />
                        </div>
                        <button className='btn btn-primary btn-full'>
                            Создать комнату
                        </button>
                        <button className='btn btn-outline btn-full' onClick={() => setMode('choose')}>
                            ← Назад
                        </button>
                    </div>
                )}

                {mode === 'join' && (
                    <div className='animate-fade-in' style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <h3 style={{ fontFamily: 'var(--font-heading)', color: 'var(--gold)', letterSpacing: '0.05em' }}>
                            Войти в комнату
                        </h3>
                        <div className='divider' />
                        <div className='input-group'>
                            <label className='input-label'>Твоё имя</label>
                            <input
                                className='input'
                                placeholder='Введи имя, fratello...'
                                value={playerName}
                                onChange={e => setPlayerName(e.target.value)}
                            />
                        </div>
                        <div className='input-group'>
                            <label className='input-label'>Код комнаты</label>
                            <input
                                className='input'
                                placeholder='Введи код...'
                                value={roomId}
                                onChange={e => setRoomId(e.target.value)}
                            />
                        </div>
                        <button className='btn btn-primary btn-full'>
                            Войти
                        </button>
                        <button className='btn btn-outline btn-full' onClick={() => setMode('choose')}>
                            ← Назад
                        </button>
                    </div>
                )}

            </div>
        </div>
    )
}

export default Lobby