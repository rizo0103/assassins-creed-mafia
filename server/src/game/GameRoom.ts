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
        [playerId: string]: string, // id игрока -> id того, за кого он голосует
    },

    timer?: NodeJS.Timeout,
    round: number,
};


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
            round: 1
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
        for (let i = arr.length - 1; i > 0; --i) {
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

    public startTimer() {
        this.room.timer = setTimeout(() => {
            this.io.to(this.room.id).emit("timer_expired");
        }, 60000); // 60 seconds
    }

    stopTimer() {
        if (this.room.timer) {
            clearTimeout(this.room.timer);
            this.room.timer = undefined;
        }
    }

    public addPlayer(player: Player) {
        this.room.players.push(player);
        this.io.to(this.room.id).emit("room_joined", { roomId: this.room.id, players: this.room.players });
    }
}

export default GameRoom;
