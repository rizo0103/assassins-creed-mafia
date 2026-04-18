import { Server } from "socket.io";

export interface Player {
    id: string,
    name: string,
    isHost: boolean,
    role?: string,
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
        [playerId: string]: string,
    },

    timer?: NodeJS.Timeout,
    round: number,

    requescatInPace: PlayersWithNoFuture[], // players who were killed 
    suckers: PlayersWithNoFuture[], // players who can not act during 1 round;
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
        };
    }

    public getId() { return this.room.id; }
    public getPlayers() { return this.room.players; }

    public getRoleDistribution(playerCount: number) {
        const templars = Math.floor(playerCount / 3),
              healer = playerCount >= 4 ? 1 : 0,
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

    public startTimer(timeout: number = 30) {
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

    public nextPhase() {
        this.stopTimer();

        switch (this.room.phase) {
            case "waiting":
                this.room.phase = "night";
                break;
            case "night":
                // check who can not act during 1 round and add them to suckers list;
                const killed = this.room.nightActions.templarTarget;

                if (killed) {
                    this.room.requescatInPace.push({round: this.room.round, players: [killed]});
                }

                this.room.phase = "day";
                
                this.io.emit("night_results", {
                    "killed": killed,
                });
                
                break;
            case "day":
                    this.room.phase = "vote";
                // emit the results of night actions to all players
                break;
            case "vote":
                this.room.round += 1;
                this.room.phase = "night";
                break;
            case "end":
                this.room.phase = "waiting";
                break;
        
            default:
                break;
            }
        this.io.emit("phase_changed", { phase: this.room.phase });
        
        if (this.room.phase === "vote") {
            this.startTimer(20);
        } else {
            this.startTimer();
        }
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

        const activeRoles = new Set(this.room.players.map(p => p.role));
        const templarDone = !activeRoles.has("templar") || this.room.nightActions.templarTarget;
        const healerDone = !activeRoles.has("healer") || this.room.nightActions.healerTarget;
        const davinciDone = !activeRoles.has("davinci") || this.room.nightActions.davinciTarget;
        const machiavelliDone = !activeRoles.has("machiavelli") || this.room.nightActions.machiavelliTarget;

        if (templarDone && healerDone && davinciDone && machiavelliDone) {
            this.nextPhase();
        }
    }
}

export default GameRoom;
