import { useEffect, useState, useRef } from 'react';
import RoleReveal from '../components/RoleReveal';
import socket from '../socket';

const activeRoles = ["templar", "healer", "davinci", "machiavelli", "master_templar"];

const Game = ({ gameData, nightMessages, setNightMessages, templars }) => {
    const [ready, setReady] = useState(false);
    const [phase, setPhase] = useState("night");
    const [timeLeft, setTimeLeft] = useState(0);
    const [players, setPlayers] = useState(gameData?.players || []);
    const [hasActed, setHasActed] = useState(false);
    const [target, setTarget] = useState({});
    const [message, setMessage] = useState("");
    
    const messagesEndRef = useRef(null);

    const myPlayer = players.find(p => p.id === socket.id)

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [nightMessages]);

    useEffect(() => {
        socket.on("phase_changed", ({ phase }) => {
            setPhase(phase);
            setHasActed(false);
            setTarget({});
        });

        socket.on("timer_tick", ({ timeLeft }) => {
            setTimeLeft(timeLeft);
        });

        socket.on("night_results", data => {
            // setNightMessage(message);
            setPlayers(prev => prev.map(p => {
                if (data.killed) {
                    return data.killed.includes(p.id) ? { ...p, isDead: true } : p;
                }
                return p;
            }));

            setPhase(data.phase);
            setTarget({});
        });
        
        socket.on("player_eliminated", ({ playerId }) => {
            setPlayers(prev => prev.map(p =>
                p.id === playerId ? { ...p, eliminated: true } : p
            ));
        });

        socket.on("vote_results", data => {
            if (data.playerId) {
                setPlayers(prev => prev.map(p => {
                    return p.id === data.playerId ? { ...p, isDead: true } : p;   
                }));
            }

            setNightMessages(prev => [
                ...prev,
                data.message,
            ]);
        });

        socket.on("vote_cast", data => {
            setNightMessages(prev => [...prev, data]);
        });

        socket.on("message", data => {
            setNightMessages(prev => ([
                ...prev,
                data,
            ]));
        });

        socket.on("error_message", data => {
            setNightMessages(prev => ([
                ...prev,
                data,
            ]));
        });

        socket.on("davinci_report", data => {
            setNightMessages(prev => ([
                ...prev,
                `Вы узнали роль игрока ${data.targetName} - ${data.role}`,
            ]));
        });
                
        return () => {
            socket.off("phase_changed");
            socket.off("timer_tick");
            socket.off("night_results");
            socket.off("player_eliminated");
            socket.off("vote_results");
            socket.off("vote_cast");
            socket.off("message");
            socket.off("davinci_report");
        };
    }, [setNightMessages]);

    const handleNightAction = (targetId) => {
        if (hasActed || gameData.isDead) {
            return ;
        }

        if (phase !== "night") {
            setTarget({});
            return ;
        }

        if (!activeRoles.includes(gameData.role)) {
            return ;
        }

        socket.emit("night_action", {
            "roomId": gameData.roomId,
            "role": gameData.role,
            "targetId": targetId
        });

        setHasActed(true);
    }

    const handleVote = (targetId) => {
        if (phase !== "vote" || gameData.isDead) {
            return ;
        }

        socket.emit("vote", {
            "roomId": gameData.roomId,
            "targetId": targetId,
            "voterId": myPlayer.id,
        });

        setTarget({});
    };

    const getPhase = (phase) => {
        switch (phase) {
            case "night":
                return "Notte";
            case "day":
                return "Giorno";
            case "vote":
                return "Votazione";
            case "end":
                return "Fine";
             default:
                return phase;
        }
    }

    const getPhaseDesc = (phase) => {
        switch(phase) {
            case "night":
                return "Флоренция засыпает...";
            case "day":
                return "Флоренция просыпается...";
            case "vote":
                return "Голосование за изгнание!";
            case "end":
                return "Игра окончена!";
             default:
                return "";
        }
    }

    const handleSetTarget = (currentPlayer, player) => {
        if (currentPlayer.isDead || player.isDead) {
            return ;
        }
        if (phase === "night") {
            if (!activeRoles.includes(gameData.role)) {
                return ;
            }
        } else {
            if (phase !== "vote") {
                return ;
            }
        }

        setTarget(player);
    };

    const getRole = (role) => {
        if (role === "master_templar") {
            return "master templar";
        } else {
            return role;
        }
    };

    const setMainContainerText = () => {
        if (myPlayer.isDead) {
            return "Ха лох...";
        }

        if (phase === "night") {
            if (activeRoles.includes(gameData.role)) {
                return "Выберите жителя, чтобы совершить действие...";
            }
        } else if (phase === "day") {
            return "Обсуждение открыто !";
        } else if (phase === "vote") {
            return "Выберите игрока которого подозреваете...";
        }
    };

    const handleSendMessage = (text) => {
        socket.emit("send_message", {
            text,
            sender: myPlayer.name,
            roomId: gameData.roomId,
            senderId: myPlayer.id,
        });
    }
    
    const setBadge = (player) => {
        if (gameData.role === "templar" || gameData.role === "master_templar") {
            const isTemplar = templars.find(p => p.id === player.id);

            if (isTemplar) {
                return "Тамплиер";
            } else {
                return "Убить";
            }
        }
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
                         <h2 className="phase-title">{getPhase(phase)}</h2>
                         <p className="phase-desc">{getPhaseDesc(phase)}</p>
                    </div>
                    <div className="timer urgent">{timeLeft !== 0 && timeLeft}</div>
                    <span className="text-right">
                        <span className={"badge badge-" + gameData.role}>Твоя роль: {getRole(gameData.role)}</span>
                    </span>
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
                        <div key={p.id} style={{ borderColor: p?.id === target?.id ? 'var(--gold)' : '' }} className={`player-item mb-1 ${p.isDead ? 'eliminated' : ''}`} onClick={() => handleSetTarget(myPlayer, p)}>
                            <div className="player-avatar">{p.name[0]}</div>
                            <span className="player-name" title={p.name}>{p.name}</span>
                            {myPlayer?.id === p.id 
                                ? <span className="badge badge-assassin" style={{ marginLeft: 'auto' }}>Ты</span>
                                : (phase === "night" || phase === "vote") && (gameData.role === "templar" || gameData.role === "master_templar") && <span className="badge badge-templar" style={{ marginLeft: 'auto' }}> {setBadge(p)} </span>
                            }
                        </div>
                    ))}
                </div>
            </section>
   
            {/* 2. Игровая зона (Центр) */}
            <section className="flex-col">
                <div className="card" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                    {/* ТУТ БУДЕТ ЛОГИКА: Если ночь - кнопки выбора, если день - результаты */}
                    <div className="grid-2 mt-3 w-full" style={{ placeContent: 'center', display: 'flex' }}>
                        {phase === "night" && !activeRoles.includes(gameData.role) ? (
                            <div className='flex-center flex-col gap-3'>
                                <h2 className="text-muted">Город заснул...</h2>
                                <p>У вас нет активных действий этой ночью.</p>
                            </div>
                        ) : Object.keys(target).length > 0 ? (
                                <div className="animate-scale-in flex-col flex-center gap-3">
                                    <h3 className="text-gold">Выбранная цель:</h3>
                                    <div className="player-item" style={{ border: "1px solid var(--gold)", width: "200px", justifyContent: 'center' }}>
                                        <span className="player-name">
                                            {target.name}
                                            {(target.id === myPlayer.id && gameData.role !== "healer") ? " Ты дебил(-ка) ?" : ""}
                                        </span>
                                    </div>
    
                                    {!hasActed ? (
                                        <div className="flex gap-2 w-full">
                                            <button className="btn btn-danger btn-full" onClick={() => setTarget({})}>✕ Отмена</button>
                                            <button className='btn btn-success btn-full' onClick={() => {
                                                if (phase === "vote") {
                                                    handleVote(target.id);
                                                } else {
                                                    handleNightAction(target.id);
                                                }
                                            }}>✦ Подтвердить</button>  
                                        </div>
                                    ) : (
                                        <p className="text-muted">Ждите объявления результатов...</p>
                                    )}
    
                                </div>
                            ) : (
                                <h2 className="text-muted">{phase === "end" 
                                    ? <button className='btn btn-outline' onClick={() => location.reload()}> Обновить </button> 
                                    : setMainContainerText()
                                }</h2>
                            )
                        }
                    </div>
                </div>
            </section>
   
            {/* 3. Чат (Право) */}
            <section className="flex-col gap-2" style={{ minHeight: 0 }}>
                <h3 className="input-label">Тайный чат</h3>
                <div className="chat-box" style={{ flex: 1, minHeight: 0, height: 'auto' }}>
                    <div className="chat-messages">
                        {/* Сообщения игроков */}
                        {nightMessages.length > 0 && (
                            nightMessages.map((msg, index) => (
                                <div key={index} className="chat-message">
                                    <span className="chat-message-text">{msg}</span>
                                </div>
                            ))
                        )}
                        <div ref={messagesEndRef} />
                    </div>
                    <form className="chat-input-row" onSubmit={(e) => {
                        e.preventDefault();
                        handleSendMessage(message);
                        setMessage("");
                    }}>
                        <input className="input" placeholder="Напишите шепотом..." value={message} onChange={(e) => setMessage(e.target.value)} />
                        <button className="btn btn-primary btn-sm" type='submit'>Sentire</button>
                    </form>
                </div>
            </section>
   
        </main>
   </div>    
)
}

export default Game