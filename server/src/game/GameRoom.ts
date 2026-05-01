import { Server } from "socket.io";

export interface Player {
    id: string,
    name: string,
    isHost: boolean,
    role?: string,
    isDead: boolean,
};

export interface Room {
    id: string,
    players: Player[],
    phase: "waiting" | "night" | "day" | "vote" | "end",
    
    nightActions: {
        templarTarget?: string,
        healerTarget?: string,
        davinciTarget?: string,
        machiavelliTarget?: string,
    },
    
    votes: Map < string, string >,

    timer?: NodeJS.Timeout,
    round: number,

    requescatInPace: PlayersWithNoFuture[], // players who were killed;
    suckers: PlayersWithNoFuture[], // players who can not act during 1 round;
    saved: PlayersWithNoFuture[], // players who were saved by healer;
    roleRevealed: PlayersWithNoFuture[], // players whose role was revealed by machiavelli;
};

export interface PlayersWithNoFuture {
    round: number,
    players: string[],
}

class GameRoom {
    private room: Room;
    private io: Server;

    constructor(io: Server, roomId: string, players: Player[]) {
        this.io = io;
        this.room = {
            id: roomId,
            players: players,
            phase: "waiting",
            nightActions: {},
            votes: new Map < string, string >(),
            round: 1,
            requescatInPace: [],
            suckers: [],
            saved: [],
            roleRevealed: [],
        };
    }

    public getId() { return this.room.id; }
    public getPlayers() { return this.room.players; }

    public checkWin() {
        const templars = this.room.players.filter(p => !p.isDead && (p.role === "templar" || p.role === "master_templar"));
        const assassins = this.room.players.filter(p => !p.isDead && p.role !== "templar" && p.role !== "master_templar");
        
        if (templars?.length === 0) {
            this.io.to(this.room.id).emit("end", "Победило братство !");
            this.setPhase("end");
            return ;
        }

        if (assassins?.length === 0) {
            this.io.to(this.room.id).emit("end", "Тамплиеры победили !");
            this.setPhase("end");
            return ;
        }

        if (templars?.length > assassins?.length) {
            this.io.to(this.room.id).emit("end", "Тамплиеры победили !");
            this.setPhase("end");
            return ;
        } else if (templars?.length === assassins?.length) {
            const isHealerAlive = this.room.players.filter(p => p.role === "healer");
            
            if (isHealerAlive.length === 0) {
                this.io.to(this.room.id).emit("end", "Тамплиеры победили !");
            this.setPhase("end");
                return ;
            }
        }
    }

    public removePlayer(playerId: string) {
        let message: boolean = false;

        this.room.players = this.room.players.filter(player => {
            if (player.id === playerId) {
                message = true;
            }
            return player.id !== playerId
        });

        return message;
    }

    public getRoleDistribution(playerCount: number) {
        const templars = Math.floor(playerCount / 3) - 1,
              masterTemplar = 1,
              healer = playerCount >= 5 ? 1 : 0,
              davinci = playerCount >= 7 ? 1 : 0,
              machiavelli = playerCount >= 8 ? 1 : 0,
              assassins = playerCount - templars - healer - davinci - machiavelli - masterTemplar;
    
        return { templars, healer, davinci, machiavelli, assassins, masterTemplar };
    }

    public assignRoles() {
        const { masterTemplar, templars, healer, davinci, machiavelli, assassins } = this.getRoleDistribution(this.room.players.length);
        const roles = [
            ...Array(masterTemplar).fill("master_templar"),
            ...Array(templars).fill("templar"),
            ...Array(healer).fill("healer"),
            ...Array(davinci).fill("davinci"),
            ...Array(machiavelli).fill("machiavelli"),
            ...Array(assassins).fill("assassin"),
        ];
    
        this.shuffle(roles);
        this.room.players.forEach((player, index) => {
            player.role = roles[index];
        });
    }

    public shuffle < T > (arr: T[]): T[] {
        for (let i = arr.length - 1; i >= 0; --i) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }

        return arr;
    }

    public startGame() {
        this.assignRoles();
        this.room.phase = "night";
        
        this.room.players.forEach(player => {
            this.io.to(player.id).emit("role_assigned", { role: player.role });
        });
        
        this.io.to(this.room.id).emit("game_started");
        this.startTimer();
    }

    public startTimer(timeout: number = 30) {
        this.stopTimer();
        this.room.timer = setInterval(() => {
            timeout -= 1;
            this.io.to(this.room.id).emit("timer_tick", { timeLeft: timeout });

            if (timeout <= 0) {
                this.stopTimer();
                this.nextPhase();
            }
        }, 1000);
    }   

    public stopTimer() {
        if (this.room.timer) {
            clearInterval(this.room.timer);
            this.room.timer = undefined;
        }
    }

    public addPlayer(player: Player) {
        this.room.players.push(player);
        this.io.to(this.room.id).emit("room_joined", { roomId: this.room.id, players: this.room.players });
    }

    public getPhase() { return this.room.phase; }

    public destroy() {
        if (this.room.timer) {
            clearInterval(this.room.timer);
            this.room.timer = undefined;
        }

        this.room.players.forEach(player => {
            const socket = this.io.sockets.sockets.get(player.id);
            socket?.leave(this.room.id);
        });

        this.room.players = [];
        this.room.nightActions = {};
        this.room.votes.clear();
    }

    private setPhase(phase: "waiting" | "night" | "day" | "vote" | "end") {
        this.room.phase = phase;
    }

    public nextPhase() {
        this.stopTimer();

        switch (this.room.phase) {
            case "waiting":
                this.room.phase = "night";
            break;

            case "night":
                const { templarTarget, healerTarget, davinciTarget, machiavelliTarget } = this.room.nightActions;
                const templar = this.room.players.filter(p => p.role === "master_templar")[0];
                let killedPlayerId : string = "";

                // 1. check who was killed

                if (templarTarget) {
                    if (templarTarget === healerTarget || machiavelliTarget === templar.id) {
                        killedPlayerId = "";
                        this.io.to(this.room.id).emit("night_message", { message: `Тамплиерам не удалось убить члена братства !` });
                    } else {
                        if (machiavelliTarget) {
                            const machiavelliTargetPlayer = this.room.players.filter(player => player.id === machiavelliTarget)[0];

                            if (machiavelliTargetPlayer?.role === "master_templar") {
                                return ;
                            }
                        }
                        killedPlayerId = templarTarget;
                        this.room.requescatInPace.push({ round: this.room.round, players: [templarTarget] });
                        this.room.players[this.room.players.findIndex(p => p.id === killedPlayerId)].isDead = true;
                        this.io.to(this.room.id).emit("night_message", { playerId: templarTarget, message: `Игрок ${this.room.players.find(p => p.id === templarTarget)?.name} был убит! Он был ${this.room.players.find(p => p.id === templarTarget)?.role}` });
                    }
                }

                // 2. check whose role was revealed
                
                if (davinciTarget) {
                    const targetPlayer = this.room.players.find(p => p.id === davinciTarget);
                    const davinciPlayer = this.room.players.find(p => p.role === "davinci");

                    if (davinciPlayer && targetPlayer) {
                        this.io.to(davinciPlayer.id).emit("davinci_report", {
                            targetId: davinciTarget,
                            role: targetPlayer.role,
                            targetName: targetPlayer.name,
                        });
                    }
                }

                // 3. check who was muted by machiavelli
                
                if (machiavelliTarget) {
                    this.room.suckers.push({ round: this.room.round, players: [machiavelliTarget] });
                    this.io.to(machiavelliTarget).emit("night_message", { message: "Вы были замучены Махиавелли!" });
                }

                // 4. check who was saved

                if (healerTarget) {
                    this.room.saved.push({ round: this.room.round, players: [healerTarget] });
                    this.io.to(healerTarget).emit("night_message", { message: "Доктор приходил к вам в гости!" });
                }

                this.room.phase = "day";
                this.io.to(this.room.id).emit("night_results", {
                    killed: killedPlayerId,
                    phase: this.room.phase,
                });

                this.checkWin();
            break;

            case "day":
                this.room.phase = "vote";
            break;

            case "vote":
                // summarize votes and eliminate player with most votes;
                const results: Record < string, number > = {};
                
                this.room.votes.forEach((targetId) => {
                    results[targetId] = (results[targetId] || 0) + 1;
                });
                
                let maxVotes = 0;
                let candidates: string[] = [];
                
                for (const [targetId, count] of Object.entries(results)) {
                    if (count > maxVotes) {
                        maxVotes = count;
                        candidates = [targetId];
                    } else if (count === maxVotes) {
                        candidates.push(targetId);
                    }
                }
                
                if (candidates.length === 1) {
                    const eliminatedPlayerId = candidates[0];
                    if (eliminatedPlayerId) {
                        this.room.requescatInPace.push({ round: this.room.round, players: [eliminatedPlayerId] });
                        this.room.players[this.room.players.findIndex(item => item.id === eliminatedPlayerId)].isDead = true;
                        this.io.to(this.room.id).emit("vote_results", { playerId: eliminatedPlayerId, message: `Игрок ${this.room.players.find(p => p.id === eliminatedPlayerId)?.name} был исключён из игры! Он был ${this.room.players.find(p => p.id === eliminatedPlayerId)?.role}` });
                    }
                } else {
                    this.io.to(this.room.id).emit("vote_results", { message: "Голосование завершилось ничьей, никто не исключён!" });
                }

                this.room.nightActions = {};
                this.room.votes.clear();
                this.room.round += 1;
                this.room.phase = "night";
                this.checkWin();
            break;

            case "end":
                this.stopTimer();
            break;
        
            default:
                this.room.phase = "waiting";
            break;
        }

        this.io.emit("phase_changed", { phase: this.room.phase });
        
        if (this.room.phase === "vote") {
            this.startTimer(30);
        } else if (this.room.phase !== "end") {
            this.startTimer(20);
        } else {
            this.stopTimer();
        }

        this.handleTemplarSuccession();
    }

    public handleNightAction(actorRole: string, targetId: string) {
        switch (actorRole) {
            case 'master_templar':
                this.room.nightActions.templarTarget = targetId;
                break;
            case 'healer':
                this.room.nightActions.healerTarget = targetId;
                break;
            case 'davinci':
                this.room.nightActions.davinciTarget = targetId;
                break;
            case 'machiavelli':
                this.room.nightActions.machiavelliTarget = targetId;
                break;
            default:
                break;
        }
    }

    public handleVote(targetId: string, voterId: string) {
        if (this.room.phase !== "vote") {
            this.io.to(voterId).emit("vote_cast", "Сейчас нельзя голосовать");
            return ;
        }

        const voter = this.room.players.find(p => p.id === voterId);
        const target = this.room.players.find(p => p.id === targetId);

        if (!voter || voter.isDead) {
            this.io.to(voterId).emit("vote_cast", "Вы не можете голосовать !");
            return ;
        }

        if (!target || target.isDead) {
            this.io.to(voterId).emit("vote_cast", "Нельзя голосовать за этого игрока !");
            return ;
        }

        const isMuted = this.room.suckers.some(entry => 
            entry.round === this.room.round && entry.players.includes(voterId)
        );

        if (isMuted) {
            this.io.to(voterId).emit("vote_cast", "Вы не можете голосовать в этом раунде !");
            return ;
        }

        if (this.room.votes.has(voterId)) {
            this.io.to(voterId).emit("vote_cast", "Вы уже проголосовали!");
            return ;
        }

        this.room.votes.set(voterId, targetId);
        this.io.to(this.room.id).emit("vote_cast", `${voter?.name} проголосовал(-а) за ${target?.name}`);
    }

    public handleTemplarSuccession() {
        const master = this.room.players.filter(p => p.role === "master_templar" && !p.isDead)[0];

        if (!master || master.isDead) {
            const candidate = this.room.players.find(p => p.role === "templar" && !p.isDead);

            if (candidate) {
                candidate.role = "master_templar";

                this.io.to(candidate.id).emit("role_assigned", { role: "master_templar" });
                this.io.to(candidate.id).emit("night_message", "Орден избрал вас новым магистром !");
            }
        }
    }
}

export default GameRoom;
