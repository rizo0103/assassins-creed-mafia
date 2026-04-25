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
    
    votes: {
        [playerId: string]: string[],
    },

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
            votes: {},
            round: 1,
            requescatInPace: [],
            suckers: [],
            saved: [],
            roleRevealed: [],
        };
    }

    public getId() { return this.room.id; }
    public getPlayers() { return this.room.players; }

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
        const templars = Math.floor(playerCount / 3),
              healer = playerCount >= 5 ? 1 : 0,
              davinci = playerCount >= 7 ? 1 : 0,
              machiavelli = playerCount >= 8 ? 1 : 0,
              assassins = playerCount - templars - healer - davinci - machiavelli;
    
        return { templars, healer, davinci, machiavelli, assassins };
    }

    public assignRoles() {
        const { templars, healer, davinci, machiavelli, assassins } = this.getRoleDistribution(this.room.players.length);
        const roles = [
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
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i));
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

    public startTimer(timeout: number = 10) {
        this.stopTimer();
        this.room.timer = setInterval(() => {
            timeout -= 1;
            this.io.to(this.room.id).emit("timer_tick", { timeLeft: timeout });

            if (timeout <= 0) {
                this.stopTimer();
            }
        }, 1000);
    }   

    stopTimer() {
        if (this.room.timer) {
            clearInterval(this.room.timer);
            this.room.timer = undefined;
            this.nextPhase();
        }
    }

    public addPlayer(player: Player) {
        this.room.players.push(player);
        this.io.to(this.room.id).emit("room_joined", { roomId: this.room.id, players: this.room.players });
    }

    public getPhase() {
        return this.room.phase;
    }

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
        this.room.votes = {};
    }

    public nextPhase() {
        this.stopTimer();

        switch (this.room.phase) {
            case "waiting":
                this.room.phase = "night";
            break;

            case "night":
                const { templarTarget, healerTarget, davinciTarget, machiavelliTarget } = this.room.nightActions;
                const templar = this.room.players.filter(p => p.role === "templar")[0];
                let killedPlayerId = null;

                // 1. check who was killed

                if (templarTarget) {
                    if (templarTarget === healerTarget || machiavelliTarget === templar.id) {
                        killedPlayerId = null;
                        this.io.to(this.room.id).emit("night_message", { message: `Игрок ${this.room.players.find(p => p.id === templarTarget)?.name} был атакован, но выжил!` });
                    } else {
                        killedPlayerId = templarTarget;
                        this.room.requescatInPace.push({ round: this.room.round, players: [templarTarget] });
                        this.io.to(this.room.id).emit("night_message", { playerId: templarTarget, message: `Игрок ${this.room.players.find(p => p.id === templarTarget)?.name} был убит!` });
                    }
                }

                // 2. check whose role was revealed
                
                if (davinciTarget) {
                    const targetPlayer = this.room.players.find(p => p.id === davinciTarget);
                    const davinciPlayer = this.room.players.find(p => p.role === "davinci");

                    if (davinciPlayer && targetPlayer) {
                        this.io.to(davinciPlayer.id).emit("davinci_report", {
                            targetId: davinciTarget,
                            role: targetPlayer.role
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
            break;

            case "day":
                this.room.phase = "vote";
            break;

            case "vote":
                // summarize votes and eliminate player with most votes;
                const voteCounts: { [playerId: string]: number } = {};

                Object.entries(this.room.votes).forEach(([targetId, voters]) => {
                    voteCounts[targetId] = voters.length;
                });

                let maxVotes = 0;
                let eliminatedPlayerId: string | null = null;

                Object.entries(voteCounts).forEach(([targetId, count]) => {
                    if (count > maxVotes) {
                        maxVotes = count;
                        eliminatedPlayerId = targetId;
                    } else if (count === maxVotes) {
                        eliminatedPlayerId = null; // tie, no one is eliminated
                    }
                });

                if (eliminatedPlayerId) {
                    this.room.requescatInPace.push({ round: this.room.round, players: [eliminatedPlayerId] });
                    this.io.to(this.room.id).emit("vote_results", { playerId: eliminatedPlayerId, message: `Игрок ${this.room.players.find(p => p.id === eliminatedPlayerId)?.name} был исключён из игры!` });
                } else {
                    this.io.to(this.room.id).emit("vote_results", { message: "Голосование завершилось ничьей, никто не исключён!" });
                }

                this.room.nightActions = {};
                this.room.votes = {};
                this.room.round += 1;
                this.room.phase = "night";
            break;

            case "end":
                this.room.phase = "waiting";
            break;
        
            default:
                this.room.phase = "waiting";
            break;
        }

        this.io.emit("phase_changed", { phase: this.room.phase });
        
        // if (this.room.phase === "vote") {
        //     this.startTimer(20);
        // } else {
        //     this.startTimer(30);
        // }
        this.startTimer(10);
    }

    public handleNightAction(actorRole: string, targetId: string) {
        
        switch (actorRole) {
            case 'templar':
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
        if (!this.room.votes[targetId]) {
            this.room.votes[targetId] = [];
        } else {    
            // prevent double voting;
            if (this.room.votes[targetId].includes(voterId)) {
                this.io.to(voterId).emit("vote_cast", "Вы уже голосовали за этого игрока!");
                return;
            }

            let hasVoted: boolean = false;
            
            Object.values(this.room.votes).forEach(target => {
                if (target.includes(voterId)) {
                    hasVoted = true;
                    this.io.to(voterId).emit("vote_cast", "Вы уже проголосовали за другого игрока!");
                    return;
                }
            });

            if (hasVoted) {
                this.io.to(voterId).emit("vote_cast", "Вы уже проголосовали за другого игрока!");
                return;
            }
        }

        this.room.votes[targetId].push(voterId);

        const voter = this.room.players.find(p => p.id === voterId);
        const target = this.room.players.find(p => p.id === targetId);
        
        this.io.to(this.room.id).emit("vote_cast", `${voter?.name} Проголосовал(-а) за ${target?.name}`);
    }
}

export default GameRoom;
